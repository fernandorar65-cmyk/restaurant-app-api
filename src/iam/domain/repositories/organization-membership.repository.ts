import type { TransactionContext } from '../../../common/domain/transaction-context.js';
import { OrganizationMembership } from '../entities/organization-membership.entity.js';
import type { Page, PageRequest } from '../../../common/domain/pagination.js';

export const ORGANIZATION_MEMBERSHIP_REPOSITORY = Symbol(
  'ORGANIZATION_MEMBERSHIP_REPOSITORY',
);

export interface OrganizationMembershipRepository {
  findById(id: string): Promise<OrganizationMembership | null>;
  findByUser(
    organizationId: string,
    userId: string,
  ): Promise<OrganizationMembership | null>;
  findPage(
    filter: {
    organizationId?: string;
    userId?: string;
  },
    page: PageRequest,
  ): Promise<Page<OrganizationMembership>>;
  /** Persists the membership together with its restaurant scope. */
  save(
    membership: OrganizationMembership,
    tx?: TransactionContext,
  ): Promise<OrganizationMembership>;
  delete(id: string): Promise<boolean>;
  /** ACTIVE memberships per role; roles nobody has are absent. */
  countByRoles(roleIds: string[]): Promise<Map<string, number>>;
}
