import type { TransactionContext } from '../../../common/domain/transaction-context.js';
import { Inject, Injectable } from '@nestjs/common';
import { TRANSACTION_RUNNER } from '../../../common/application/ports/transaction-runner.port.js';
import type { TransactionRunner } from '../../../common/application/ports/transaction-runner.port.js';
import type { Role } from '../../domain/entities/role.entity.js';
import type { User } from '../../domain/entities/user.entity.js';
import { STAFF_DIRECTORY } from '../ports/staff-directory.port.js';
import type { StaffDirectoryPort } from '../ports/staff-directory.port.js';

import { randomUUID } from 'node:crypto';
import { OrganizationMembership } from '../../domain/entities/organization-membership.entity.js';
import { MembershipStatus } from '../../domain/enums/membership-status.enum.js';
import {
  OrganizationReferenceNotFoundError,
  RestaurantReferenceNotFoundError,
} from '../../domain/exceptions/external-reference.errors.js';
import {
  DuplicateMembershipError,
  MembershipNotFoundError,
  RestaurantFromAnotherOrganizationError,
  RoleFromAnotherOrganizationError,
} from '../../domain/exceptions/membership.errors.js';
import { ORGANIZATION_MEMBERSHIP_REPOSITORY } from '../../domain/repositories/organization-membership.repository.js';
import type { OrganizationMembershipRepository } from '../../domain/repositories/organization-membership.repository.js';
import { TENANT_LOOKUP } from '../../../common/application/ports/tenant-lookup.port.js';
import type { TenantLookup } from '../../../common/application/ports/tenant-lookup.port.js';
import { RolesService } from '../roles/roles.service.js';
import { UsersService } from '../users/users.service.js';
import type { Page, PageRequest } from '../../../common/domain/pagination.js';

export interface CreateMembershipInput {
  organizationId: string;
  userId: string;
  roleId: string;
  allRestaurants?: boolean;
  restaurantIds?: string[];
}

export interface UpdateMembershipInput {
  roleId?: string;
  allRestaurants?: boolean;
  restaurantIds?: string[];
  status?: MembershipStatus;
  /** Employee of the organization linked to the user (null: none). */
  employeeId?: string | null;
}

/** A user of the organization as the staff screen lists it. */
export interface MembershipWithPeople {
  membership: OrganizationMembership;
  user: User;
  role: Role;
  /** Employee record linked to the user in this organization, if any. */
  employeeId: string | null;
}

@Injectable()
export class MembershipsService {
  constructor(
    @Inject(ORGANIZATION_MEMBERSHIP_REPOSITORY)
    private readonly membershipRepository: OrganizationMembershipRepository,
    @Inject(TENANT_LOOKUP)
    private readonly organizationLookup: TenantLookup,
    private readonly usersService: UsersService,
    private readonly rolesService: RolesService,
    @Inject(STAFF_DIRECTORY) private readonly directory: StaffDirectoryPort,
    @Inject(TRANSACTION_RUNNER)
    private readonly transactionRunner: TransactionRunner,
  ) {}

  async create(input: CreateMembershipInput): Promise<OrganizationMembership> {
    if (!(await this.organizationLookup.organizationExists(input.organizationId))) {
      throw new OrganizationReferenceNotFoundError(input.organizationId);
    }
    await this.usersService.findOne(input.userId);
    const existing = await this.membershipRepository.findByUser(
      input.organizationId,
      input.userId,
    );
    if (existing) {
      throw new DuplicateMembershipError();
    }
    const membership = OrganizationMembership.create({
      id: randomUUID(),
      ...input,
    });
    await this.assertConsistent(membership);
    return this.membershipRepository.save(membership);
  }

  findPage(
    filter: { organizationId?: string; userId?: string },
    page: PageRequest,
  ): Promise<Page<OrganizationMembership>> {
    return this.membershipRepository.findPage(filter, page);
  }

  /**
   * Gives the user access to a restaurant of the organization (e.g. the one
   * they just created). Nothing changes when they already reach it or have
   * no membership there.
   */
  async grantRestaurant(
    organizationId: string,
    userId: string,
    restaurantId: string,
    tx?: TransactionContext,
  ): Promise<void> {
    const membership = await this.membershipRepository.findByUser(
      organizationId,
      userId,
    );
    if (
      !membership ||
      membership.allRestaurants ||
      membership.restaurantIds.includes(restaurantId)
    ) {
      return;
    }
    membership.changeScope(false, [...membership.restaurantIds, restaurantId]);
    await this.membershipRepository.save(membership, tx);
  }

  /** Memberships with their user, role and linked employee (the "users" screen). */
  async findPageWithPeople(
    filter: { organizationId?: string; userId?: string },
    page: PageRequest,
  ): Promise<Page<MembershipWithPeople>> {
    const memberships = await this.membershipRepository.findPage(filter, page);
    return { ...memberships, items: await this.withPeople(memberships.items) };
  }

  async findOneWithPeople(id: string): Promise<MembershipWithPeople> {
    const [withPeople] = await this.withPeople([await this.findOne(id)]);
    return withPeople;
  }

  private async withPeople(
    memberships: OrganizationMembership[],
  ): Promise<MembershipWithPeople[]> {
    const employeeIds = new Map<string, string>();
    for (const organizationId of new Set(memberships.map((m) => m.organizationId))) {
      const ofOrganization = await this.directory.employeeIdsOf(
        organizationId,
        memberships
          .filter((membership) => membership.organizationId === organizationId)
          .map((membership) => membership.userId),
      );
      for (const [userId, employeeId] of ofOrganization) {
        employeeIds.set(`${organizationId}:${userId}`, employeeId);
      }
    }
    return Promise.all(
      memberships.map(async (membership) => ({
        membership,
        user: await this.usersService.findOne(membership.userId),
        role: await this.rolesService.findOne(membership.roleId),
        employeeId:
          employeeIds.get(`${membership.organizationId}:${membership.userId}`) ?? null,
      })),
    );
  }

  async findOne(id: string): Promise<OrganizationMembership> {
    const membership = await this.membershipRepository.findById(id);
    if (!membership) {
      throw new MembershipNotFoundError(id);
    }
    return membership;
  }

  async update(
    id: string,
    input: UpdateMembershipInput,
  ): Promise<OrganizationMembership> {
    const membership = await this.findOne(id);
    if (input.roleId !== undefined) {
      membership.changeRole(input.roleId);
    }
    if (input.allRestaurants !== undefined || input.restaurantIds !== undefined) {
      membership.changeScope(
        input.allRestaurants ?? membership.allRestaurants,
        input.restaurantIds ?? membership.restaurantIds,
      );
    }
    if (input.status !== undefined) {
      membership.changeStatus(input.status);
    }
    await this.assertConsistent(membership);
    // Access and employee link change together, or neither does.
    return this.transactionRunner.run(async (tx) => {
      const saved = await this.membershipRepository.save(membership, tx);
      if (input.employeeId !== undefined) {
        await this.directory.linkEmployee(
          membership.organizationId,
          membership.userId,
          input.employeeId,
          tx,
        );
      }
      return saved;
    });
  }

  /**
   * Logical delete: operational history must be kept, so the record is
   * deactivated instead of removed.
   */
  async deactivate(id: string): Promise<void> {
    const membership = await this.findOne(id);
    membership.changeStatus(MembershipStatus.INACTIVE);
    await this.membershipRepository.save(membership);
  }

  /** Role and restaurants must belong to the membership's organization. */
  private async assertConsistent(
    membership: OrganizationMembership,
  ): Promise<void> {
    const role = await this.rolesService.findOne(membership.roleId);
    if (role.organizationId !== membership.organizationId) {
      throw new RoleFromAnotherOrganizationError();
    }
    for (const restaurantId of membership.restaurantIds) {
      const organizationId =
        (await this.organizationLookup.findRestaurant(restaurantId))?.organizationId ?? null;
      if (!organizationId) {
        throw new RestaurantReferenceNotFoundError(restaurantId);
      }
      if (organizationId !== membership.organizationId) {
        throw new RestaurantFromAnotherOrganizationError(restaurantId);
      }
    }
  }
}
