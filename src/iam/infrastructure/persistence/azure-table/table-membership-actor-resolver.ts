import { Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import type { ActorResolver } from '../../../../common/application/ports/actor-resolver.port.js';
import { Actor, PERMISSION_CODES } from '../../../../common/domain/access.js';
import { TableManager } from '../../../../common/infrastructure/persistence/azure-table/table-manager.js';
import { MembershipStatus } from '../../../domain/enums/membership-status.enum.js';
import { UserStatus } from '../../../domain/enums/user-status.enum.js';
import { OWNER_ROLE_CODE } from '../../../domain/owner-role.js';
import { MembershipRestaurantOrmEntity } from '../typeorm/entities/membership-restaurant.orm-entity.js';
import { OrganizationMembershipOrmEntity } from '../typeorm/entities/organization-membership.orm-entity.js';
import { PermissionOrmEntity } from '../typeorm/entities/permission.orm-entity.js';
import { RolePermissionOrmEntity } from '../typeorm/entities/role-permission.orm-entity.js';
import { RoleOrmEntity } from '../typeorm/entities/role.orm-entity.js';
import { UserOrmEntity } from '../typeorm/entities/user.orm-entity.js';

/**
 * MembershipActorResolver on Azure Table: the same grants (active
 * memberships, their active role's active permissions and restaurant scope)
 * read table by table instead of one SQL join.
 */
@Injectable()
export class TableMembershipActorResolver implements ActorResolver {
  constructor(private readonly manager: TableManager) {}

  async resolve(userId: string): Promise<Actor> {
    const user = await this.manager
      .getRepository(UserOrmEntity)
      .findOne({ where: { id: userId } });
    const memberships = await this.manager
      .getRepository(OrganizationMembershipOrmEntity)
      .find({ where: { userId, status: MembershipStatus.ACTIVE } });
    const grants = [];
    for (const membership of memberships) {
      const role = await this.manager
        .getRepository(RoleOrmEntity)
        .findOne({ where: { id: membership.roleId, isActive: true } });
      if (!role) {
        continue;
      }
      const permissionIds = (
        await this.manager
          .getRepository(RolePermissionOrmEntity)
          .find({ where: { roleId: role.id } })
      ).map((link) => link.permissionId);
      const permissions =
        permissionIds.length === 0
          ? []
          : await this.manager.getRepository(PermissionOrmEntity).find({
              where: { id: In(permissionIds), isActive: true },
            });
      const restaurantIds = (
        await this.manager
          .getRepository(MembershipRestaurantOrmEntity)
          .find({ where: { membershipId: membership.id } })
      ).map((scope) => scope.restaurantId);
      grants.push({
        organizationId: membership.organizationId,
        allRestaurants: membership.allRestaurants,
        restaurantIds,
        permissions: new Set<string>(
          role.code === OWNER_ROLE_CODE
            ? PERMISSION_CODES
            : permissions.map((permission) => permission.code),
        ),
      });
    }
    return new Actor(
      userId,
      user?.isPlatformAdmin ?? false,
      grants,
      user?.status === UserStatus.ACTIVE,
    );
  }
}
