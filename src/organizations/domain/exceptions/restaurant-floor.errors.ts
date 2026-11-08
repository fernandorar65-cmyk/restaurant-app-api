import {
  BusinessRuleDomainError,
  ConflictDomainError,
  NotFoundDomainError,
  ValidationDomainError,
} from '../../../common/domain/domain-error.js';

export class RestaurantFloorNotFoundError extends NotFoundDomainError {
  constructor(id: string) {
    super(`No existe el piso con id "${id}"`);
  }
}

export class DuplicateRestaurantFloorNameError extends ConflictDomainError {
  constructor(name: string) {
    super(`La sede ya tiene un piso llamado "${name}"`);
  }
}

export class FloorHasTablesError extends BusinessRuleDomainError {
  constructor(tables: number) {
    super(
      `El piso tiene ${tables} mesa(s) operativa(s): indica a qué piso moverlas (moveTablesTo)`,
    );
  }
}

export class InvalidFloorMoveError extends ValidationDomainError {
  constructor(reason: string) {
    super(`No se pueden mover las mesas: ${reason}`);
  }
}
