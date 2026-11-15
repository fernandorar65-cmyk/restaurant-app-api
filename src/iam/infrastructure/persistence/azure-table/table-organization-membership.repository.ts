import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { groupBy } from '../../../../common/infrastructure/persistence/azure-table/table-aggregates.js';
import { TableManager } from '../../../../common/infrastructure/persistence/azure-table/table-manager.js';
import { MembershipStatus } from '../../../domain/enums/membership-status.enum.js';
import { MembershipRestaurantOrmEntity } from '../typeorm/entities/membership-restaurant.orm-entity.js';
import { OrganizationMembershipOrmEntity } from '../typeorm/entities/organization-membership.orm-entity.js';
import { TypeOrmOrganizationMembershipRepository } from '../typeorm/repositories/typeorm-organization-membership.repository.js';

/** TypeOrmOrganizationMembershipRepository on Azure Table: the GROUP BY count in memory. */
@Injectable()
export class TableOrganizationMembershipRepository extends TypeOrmOrganizationMembershipRepository {
  constructor(
    @InjectRepository(OrganizationMembershipOrmEntity)
    repository: Repository<OrganizationMembershipOrmEntity>,
    @InjectRepository(MembershipRestaurantOrmEntity)
    scopeRepository: Repository<MembershipRestaurantOrmEntity>,
    private readonly manager: TableManager,
  ) {
    super(repository, scopeRepository);
  }

  /** Active memberships per role; roles without any are absent, as with GROUP BY. */
  override async countByRoles(roleIds: string[]): Promise<Map<string, number>> {
    if (roleIds.length === 0) {
      return new Map();
    }
    const rows = await this.manager
      .getRepository(OrganizationMembershipOrmEntity)
      .find({
        where: { roleId: In(roleIds), status: MembershipStatus.ACTIVE },
      });
    return new Map(
      [...groupBy(rows, (row) => row.roleId).entries()].map(
        ([roleId, group]) => [roleId, group.length],
      ),
    );
  }
}
