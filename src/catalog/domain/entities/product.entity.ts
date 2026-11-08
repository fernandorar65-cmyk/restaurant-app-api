import { Money } from '../../../common/domain/value-objects/money.js';
import { ValidationDomainError } from '../../../common/domain/domain-error.js';
import { requireText } from '../../../common/domain/value-objects/required-text.js';
import { ProductStatus } from '../enums/product-status.enum.js';
import type { ServiceMode } from '../service-mode.js';

export interface ProductProps {
  id: string;
  restaurantId: string;
  code: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  price: number;
  preparationMinutes: number | null;
  /** Free labels for search and filters ("picante", "vegano"...). */
  tags: string[];
  /** Serving size, e.g. "300 g" or "Para 2". */
  portion: string | null;
  /** How it is served, e.g. "En plato hondo con arroz". */
  presentation: string | null;
  isAvailable: boolean;
  isTakeawayAllowed: boolean;
  isDeliveryAllowed: boolean;
  status: ProductStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProductDetails {
  code?: string;
  name?: string;
  description?: string | null;
  imageUrl?: string | null;
  price?: number;
  preparationMinutes?: number | null;
  tags?: string[];
  portion?: string | null;
  presentation?: string | null;
  isAvailable?: boolean;
  isTakeawayAllowed?: boolean;
  isDeliveryAllowed?: boolean;
}

export type ProductOrderIssue =
  'PRODUCT_INACTIVE' | 'PRODUCT_UNAVAILABLE' | 'MODE_NOT_ALLOWED';

/**
 * A dish or drink offered by a restaurant. Its categories live in the
 * product_categories link (a product can be in several). "status" is the catalog lifecycle
 * (INACTIVE = retired); "isAvailable" is the day-to-day switch (sold out).
 */
export class Product {
  private constructor(private props: ProductProps) {}

  static create(
    params: ProductDetails & {
      id: string;
      restaurantId: string;
      code: string;
      name: string;
      price: number;
    },
  ): Product {
    const now = new Date();
    const product = new Product({
      id: params.id,
      restaurantId: params.restaurantId,
      code: '',
      name: '',
      description: null,
      imageUrl: null,
      price: 0,
      preparationMinutes: null,
      tags: [],
      portion: null,
      presentation: null,
      isAvailable: true,
      isTakeawayAllowed: true,
      isDeliveryAllowed: true,
      status: ProductStatus.ACTIVE,
      createdAt: now,
      updatedAt: now,
    });
    product.applyDetails(params);
    return product;
  }

  static fromPersistence(props: ProductProps): Product {
    return new Product(props);
  }

  update(params: ProductDetails & { status?: ProductStatus }): void {
    this.applyDetails(params);
    if (params.status !== undefined) {
      this.props.status = params.status;
    }
    this.props.updatedAt = new Date();
  }

  /** Why the product can't be ordered for the given mode, or null if it can. */
  orderIssue(mode: ServiceMode): ProductOrderIssue | null {
    if (this.props.status !== ProductStatus.ACTIVE) {
      return 'PRODUCT_INACTIVE';
    }
    if (!this.props.isAvailable) {
      return 'PRODUCT_UNAVAILABLE';
    }
    if (mode === 'PICKUP' && !this.props.isTakeawayAllowed) {
      return 'MODE_NOT_ALLOWED';
    }
    if (mode === 'DELIVERY' && !this.props.isDeliveryAllowed) {
      return 'MODE_NOT_ALLOWED';
    }
    return null;
  }

  private applyDetails(params: ProductDetails): void {
    if (params.code !== undefined) {
      this.props.code = requireText(params.code, 'El código del producto', {
        max: 50,
      });
    }
    if (params.name !== undefined) {
      this.props.name = requireText(params.name, 'El nombre del producto', {
        min: 2,
        max: 150,
      });
    }
    if (params.description !== undefined) {
      this.props.description = params.description;
    }
    if (params.imageUrl !== undefined) {
      this.props.imageUrl = params.imageUrl;
    }
    if (params.price !== undefined) {
      if (!Number.isFinite(params.price)) {
        throw new ValidationDomainError(
          'El precio del producto no es un monto válido',
        );
      }
      if (params.price < 0) {
        throw new ValidationDomainError(
          'El precio del producto no puede ser negativo',
        );
      }
      this.props.price = Money.of(params.price).amount;
    }
    if (params.preparationMinutes !== undefined) {
      if (params.preparationMinutes !== null && params.preparationMinutes < 0) {
        throw new ValidationDomainError(
          'El tiempo de preparación no puede ser negativo',
        );
      }
      this.props.preparationMinutes = params.preparationMinutes;
    }
    if (params.tags !== undefined) {
      this.props.tags = normalizeTags(params.tags);
    }
    if (params.portion !== undefined) {
      this.props.portion = optionalText(params.portion, 'La porción', 100);
    }
    if (params.presentation !== undefined) {
      this.props.presentation = optionalText(
        params.presentation,
        'La presentación',
        200,
      );
    }
    if (params.isAvailable !== undefined) {
      this.props.isAvailable = params.isAvailable;
    }
    if (params.isTakeawayAllowed !== undefined) {
      this.props.isTakeawayAllowed = params.isTakeawayAllowed;
    }
    if (params.isDeliveryAllowed !== undefined) {
      this.props.isDeliveryAllowed = params.isDeliveryAllowed;
    }
  }

  get id(): string {
    return this.props.id;
  }
  get restaurantId(): string {
    return this.props.restaurantId;
  }
  get code(): string {
    return this.props.code;
  }
  get name(): string {
    return this.props.name;
  }
  get description(): string | null {
    return this.props.description;
  }
  get imageUrl(): string | null {
    return this.props.imageUrl;
  }
  get price(): number {
    return this.props.price;
  }
  get preparationMinutes(): number | null {
    return this.props.preparationMinutes;
  }
  get tags(): string[] {
    return [...this.props.tags];
  }
  get portion(): string | null {
    return this.props.portion;
  }
  get presentation(): string | null {
    return this.props.presentation;
  }
  get isAvailable(): boolean {
    return this.props.isAvailable;
  }
  get isTakeawayAllowed(): boolean {
    return this.props.isTakeawayAllowed;
  }
  get isDeliveryAllowed(): boolean {
    return this.props.isDeliveryAllowed;
  }
  get status(): ProductStatus {
    return this.props.status;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}

const MAX_TAGS = 20;
const MAX_TAG_LENGTH = 40;

/** Trimmed, without blanks or repeats (ignoring case), keeping the first spelling. */
function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const tag = raw.trim();
    if (!tag || seen.has(tag.toLowerCase())) {
      continue;
    }
    if (tag.length > MAX_TAG_LENGTH) {
      throw new ValidationDomainError(
        `Cada etiqueta puede tener hasta ${MAX_TAG_LENGTH} caracteres`,
      );
    }
    seen.add(tag.toLowerCase());
    result.push(tag);
  }
  if (result.length > MAX_TAGS) {
    throw new ValidationDomainError(
      `Un producto puede tener hasta ${MAX_TAGS} etiquetas`,
    );
  }
  return result;
}

/** Blank text is stored as null. */
function optionalText(
  value: string | null,
  label: string,
  max: number,
): string | null {
  const text = value?.trim() ?? '';
  if (!text) {
    return null;
  }
  if (text.length > max) {
    throw new ValidationDomainError(
      `${label} puede tener hasta ${max} caracteres`,
    );
  }
  return text;
}
