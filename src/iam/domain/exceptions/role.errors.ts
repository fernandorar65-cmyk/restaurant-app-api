import {
  BusinessRuleDomainError,
  ConflictDomainError,
  NotFoundDomainError,
  ValidationDomainError,
} from '../../../common/domain/domain-error.js';

export class RoleNotFoundError extends NotFoundDomainError {
  constructor(id: string) {
    super(`No existe el rol con id "${id}"`);
  }
}

export class DuplicateRoleCodeError extends ConflictDomainError {
  constructor(code: string) {
    super(`La organización ya tiene un rol con el código "${code}"`);
  }
}

export class RoleInUseError extends BusinessRuleDomainError {
  constructor(members: number) {
    super(
      `El rol está asignado a ${members} usuario(s): cámbiales el rol antes de desactivarlo`,
    );
  }
}

export class OwnerPermissionsAreFixedError extends BusinessRuleDomainError {
  constructor() {
    super('El rol OWNER tiene siempre todos los permisos: no se editan');
  }
}

export class UnknownPermissionsError extends ValidationDomainError {
  constructor(codes: string[]) {
    super(`Permisos inexistentes o inactivos: ${codes.join(', ')}`);
  }
}
