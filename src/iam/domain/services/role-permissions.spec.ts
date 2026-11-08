import { UnknownPermissionsError } from '../exceptions/role.errors.js';
import { planPermissionChanges } from './role-permissions.js';

const activePermissions = [
  { id: 'p-read', code: 'catalog.read' },
  { id: 'p-manage', code: 'catalog.manage' },
  { id: 'p-pay', code: 'payments.manage' },
];

describe('planPermissionChanges', () => {
  it('grants what is missing and revokes what is no longer wanted', () => {
    expect(
      planPermissionChanges({
        grantedIds: ['p-read', 'p-pay'],
        wantedCodes: ['catalog.read', 'Catalog.Manage ', 'catalog.manage'],
        activePermissions,
      }),
    ).toEqual({ grant: ['p-manage'], revoke: ['p-pay'] });
  });

  it('can empty a role', () => {
    expect(
      planPermissionChanges({
        grantedIds: ['p-read'],
        wantedCodes: [],
        activePermissions,
      }),
    ).toEqual({ grant: [], revoke: ['p-read'] });
  });

  it('rejects codes that are not active permissions', () => {
    expect(() =>
      planPermissionChanges({
        grantedIds: [],
        wantedCodes: ['catalog.read', 'kitchen.cook'],
        activePermissions,
      }),
    ).toThrow(UnknownPermissionsError);
  });
});
