import { ValidationDomainError } from '../../../common/domain/domain-error.js';
import { BusinessDate } from '../../../common/domain/value-objects/business-date.js';

export interface CustomerProfileProps {
  userId: string;
  dietaryPreferences: string | null;
  /** Free text: what the diner can't eat. Shown to the restaurant. */
  allergies: string | null;
  /** 'YYYY-MM-DD'. */
  birthDate: string | null;
  /** Accepts promotional messages. */
  marketingOptIn: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CustomerPreferences {
  dietaryPreferences?: string | null;
  allergies?: string | null;
  birthDate?: string | null;
  marketingOptIn?: boolean;
}

/** Diner-only information of a user (one per user, keyed by user id). */
export class CustomerProfile {
  private constructor(private props: CustomerProfileProps) {}

  static create(
    params: { userId: string } & CustomerPreferences,
  ): CustomerProfile {
    const now = new Date();
    const profile = new CustomerProfile({
      userId: params.userId,
      dietaryPreferences: null,
      allergies: null,
      birthDate: null,
      marketingOptIn: false,
      createdAt: now,
      updatedAt: now,
    });
    profile.update(params);
    return profile;
  }

  static fromPersistence(props: CustomerProfileProps): CustomerProfile {
    return new CustomerProfile(props);
  }

  /** Only the given fields change; the birthday can't be in the future. */
  update(params: CustomerPreferences, today: Date = new Date()): void {
    if (params.birthDate) {
      const birthDate = BusinessDate.create(params.birthDate);
      if (birthDate.value > today.toISOString().slice(0, 10)) {
        throw new ValidationDomainError(
          'La fecha de nacimiento no puede ser futura',
        );
      }
    }
    const next = { ...this.props, updatedAt: new Date() };
    if (params.dietaryPreferences !== undefined) {
      next.dietaryPreferences = params.dietaryPreferences;
    }
    if (params.allergies !== undefined) {
      next.allergies = params.allergies;
    }
    if (params.birthDate !== undefined) {
      next.birthDate = params.birthDate;
    }
    if (params.marketingOptIn !== undefined) {
      next.marketingOptIn = params.marketingOptIn;
    }
    this.props = next;
  }

  get userId(): string {
    return this.props.userId;
  }
  get dietaryPreferences(): string | null {
    return this.props.dietaryPreferences;
  }
  get allergies(): string | null {
    return this.props.allergies;
  }
  get birthDate(): string | null {
    return this.props.birthDate;
  }
  get marketingOptIn(): boolean {
    return this.props.marketingOptIn;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
