import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Role } from '../../domain/entities/role.entity.js';
import { OrganizationReferenceNotFoundError } from '../../domain/exceptions/external-reference.errors.js';
import {
  DuplicateRoleCodeError,
  OwnerPermissionsAreFixedError,
  RoleInUseError,
  RoleNotFoundError,
} from '../../domain/exceptions/role.errors.js';
import { TRANSACTION_RUNNER } from '../../../common/application/ports/transaction-runner.port.js';
import type { TransactionRunner } from '../../../common/application/ports/transaction-runner.port.js';
import { PERMISSION_CODES } from '../../../common/domain/access.js';
import type { TransactionContext } from '../../../common/domain/transaction-context.js';
import { RolePermission } from '../../domain/entities/role-permission.entity.js';
import { OWNER_ROLE_CODE } from '../../domain/owner-role.js';
import { ORGANIZATION_MEMBERSHIP_REPOSITORY } from '../../domain/repositories/organization-membership.repository.js';
import type { OrganizationMembershipRepository } from '../../domain/repositories/organization-membership.repository.js';
import { PERMISSION_REPOSITORY } from '../../domain/repositories/permission.repository.js';
import type { PermissionRepository } from '../../domain/repositories/permission.repository.js';
import { ROLE_PERMISSION_REPOSITORY } from '../../domain/repositories/role-permission.repository.js';
import type { RolePermissionRepository } from '../../domain/repositories/role-permission.repository.js';
import { planPermissionChanges } from '../../domain/services/role-permissions.js';
import { ROLE_REPOSITORY } from '../../domain/repositories/role.repository.js';
import type { RoleRepository } from '../../domain/repositories/role.repository.js';
import { TENANT_LOOKUP } from '../../../common/application/ports/tenant-lookup.port.js';
import type { TenantLookup } from '../../../common/application/ports/tenant-lookup.port.js';
import type { Page, PageRequest } from '../../../common/domain/pagination.js';

export interface CreateRoleInput {
  organizationId: string;
  code: string;
  name: string;
  description?: string | null;
}

export interface UpdateRoleInput {
  name?: string;
  description?: string | null;
  isActive?: boolean;
}

/** Permission codes the role should have; omitted = leave them as they are. */
export interface RolePermissionsInput {
  permissions?: string[];
}

/** A role as the staff screen lists it. */
export interface RoleWithAccess {
  role: Role;
  /** Effective permission codes (an OWNER always holds them all). */
  permissions: string[];
  /** Active memberships with this role. */
  memberCount: number;
}

@Injectable()
export class RolesService {
  constructor(
    @Inject(ROLE_REPOSITORY) private readonly roleRepository: RoleRepository,
    @Inject(TENANT_LOOKUP)
    private readonly organizationLookup: TenantLookup,
    @Inject(ROLE_PERMISSION_REPOSITORY)
    private readonly rolePermissionRepository: RolePermissionRepository,
    @Inject(PERMISSION_REPOSITORY)
    private readonly permissionRepository: PermissionRepository,
    @Inject(ORGANIZATION_MEMBERSHIP_REPOSITORY)
    private readonly membershipRepository: OrganizationMembershipRepository,
    @Inject(TRANSACTION_RUNNER)
    private readonly transactionRunner: TransactionRunner,
  ) {}

  /** The role and, when given, its permissions, in one transaction. */
  async create(input: CreateRoleInput & RolePermissionsInput): Promise<Role> {
    const { permissions, ...details } = input;
    if (!(await this.organizationLookup.organizationExists(details.organizationId))) {
      throw new OrganizationReferenceNotFoundError(details.organizationId);
    }
    const role = Role.create({ id: randomUUID(), ...details });
    const existing = await this.roleRepository.findByCode(
      role.organizationId,
      role.code,
    );
    if (existing) {
      throw new DuplicateRoleCodeError(role.code);
    }
    const changes = permissions && (await this.planPermissions(role, permissions));
    return this.transactionRunner.run(async (tx) => {
      const saved = await this.roleRepository.save(role, tx);
      await this.applyPermissions(saved.id, changes, tx);
      return saved;
    });
  }

  /** Roles with their effective permissions and how many users have them. */
  async findPageWithAccess(
    filter: { organizationId?: string },
    page: PageRequest,
  ): Promise<Page<RoleWithAccess>> {
    const roles = await this.roleRepository.findPage(filter, page);
    return { ...roles, items: await this.withAccess(roles.items) };
  }

  async findOneWithAccess(id: string): Promise<RoleWithAccess> {
    const [withAccess] = await this.withAccess([await this.findOne(id)]);
    return withAccess;
  }

  findPage(
    filter: { organizationId?: string },
    page: PageRequest,
  ): Promise<Page<Role>> {
    return this.roleRepository.findPage(filter, page);
  }

  async findOne(id: string): Promise<Role> {
    const role = await this.roleRepository.findById(id);
    if (!role) {
      throw new RoleNotFoundError(id);
    }
    return role;
  }

  /** `permissions`, when given, become exactly the role's permissions. */
  async update(
    id: string,
    input: UpdateRoleInput & RolePermissionsInput,
  ): Promise<Role> {
    const { permissions, ...details } = input;
    const role = await this.findOne(id);
    if (details.isActive === false) {
      await this.assertUnused(role);
    }
    const changes = permissions && (await this.planPermissions(role, permissions));
    role.update(details);
    return this.transactionRunner.run(async (tx) => {
      const saved = await this.roleRepository.save(role, tx);
      await this.applyPermissions(saved.id, changes, tx);
      return saved;
    });
  }

  /**
   * Logical delete: operational history must be kept, so the record is
   * deactivated instead of removed. A role somebody still has can't go.
   */
  async deactivate(id: string): Promise<void> {
    const role = await this.findOne(id);
    await this.assertUnused(role);
    role.update({ isActive: false });
    await this.roleRepository.save(role);
  }

  private async assertUnused(role: Role): Promise<void> {
    const members =
      (await this.membershipRepository.countByRoles([role.id])).get(role.id) ?? 0;
    if (members > 0) {
      throw new RoleInUseError(members);
    }
  }

  private async planPermissions(
    role: Role,
    wantedCodes: string[],
  ): Promise<{ grant: string[]; revoke: string[] }> {
    if (role.code === OWNER_ROLE_CODE) {
      throw new OwnerPermissionsAreFixedError();
    }
    const granted = await this.rolePermissionRepository.findByRole(role.id);
    return planPermissionChanges({
      grantedIds: granted.map((grant) => grant.permissionId),
      wantedCodes,
      activePermissions: await this.permissionRepository.findActive(),
    });
  }

  private async applyPermissions(
    roleId: string,
    changes: { grant: string[]; revoke: string[] } | undefined,
    tx: TransactionContext,
  ): Promise<void> {
    for (const permissionId of changes?.revoke ?? []) {
      await this.rolePermissionRepository.delete(roleId, permissionId, tx);
    }
    for (const permissionId of changes?.grant ?? []) {
      await this.rolePermissionRepository.save(
        RolePermission.create({ roleId, permissionId }),
        tx,
      );
    }
  }

  private async withAccess(roles: Role[]): Promise<RoleWithAccess[]> {
    const [memberCounts, active] = await Promise.all([
      this.membershipRepository.countByRoles(roles.map((role) => role.id)),
      this.permissionRepository.findActive(),
    ]);
    const codeById = new Map(active.map((permission) => [permission.id, permission.code]));
    return Promise.all(
      roles.map(async (role) => ({
        role,
        permissions:
          role.code === OWNER_ROLE_CODE
            ? [...PERMISSION_CODES]
            : (await this.rolePermissionRepository.findByRole(role.id))
                .map((grant) => codeById.get(grant.permissionId))
                .filter((code): code is string => Boolean(code))
                .sort(),
        memberCount: memberCounts.get(role.id) ?? 0,
      })),
    );
  }
}
