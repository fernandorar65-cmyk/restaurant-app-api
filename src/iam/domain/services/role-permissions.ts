import { UnknownPermissionsError } from '../exceptions/role.errors.js';

/**
 * What to grant and revoke so a role ends up with exactly `wantedCodes`.
 * Every code must be an active permission of the catalog.
 */
export function planPermissionChanges(params: {
  grantedIds: string[];
  wantedCodes: string[];
  activePermissions: { id: string; code: string }[];
}): { grant: string[]; revoke: string[] } {
  const byCode = new Map(
    params.activePermissions.map((permission) => [
      permission.code,
      permission.id,
    ]),
  );
  const wanted = [
    ...new Set(params.wantedCodes.map((code) => code.trim().toLowerCase())),
  ];
  const unknown = wanted.filter((code) => !byCode.has(code));
  if (unknown.length > 0) {
    throw new UnknownPermissionsError(unknown);
  }
  const wantedIds = new Set(wanted.map((code) => byCode.get(code)!));
  const granted = new Set(params.grantedIds);
  return {
    grant: [...wantedIds].filter((id) => !granted.has(id)),
    revoke: params.grantedIds.filter((id) => !wantedIds.has(id)),
  };
}
