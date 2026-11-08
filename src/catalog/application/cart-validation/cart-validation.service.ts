import { Inject, Injectable } from '@nestjs/common';
import { BusinessRuleDomainError } from '../../../common/domain/domain-error.js';
import { Money } from '../../../common/domain/value-objects/money.js';
import { RestaurantReferenceNotFoundError } from '../../domain/exceptions/catalog.errors.js';
import type { ProductOrderIssue } from '../../domain/entities/product.entity.js';
import type { ServiceMode } from '../../domain/service-mode.js';
import { TENANT_LOOKUP } from '../../../common/application/ports/tenant-lookup.port.js';
import type {
  TenantLookup,
  TenantRestaurant,
} from '../../../common/application/ports/tenant-lookup.port.js';
import { SERVICE_TYPE_LOOKUP } from '../ports/service-type-lookup.port.js';
import type { ServiceTypeLookupPort } from '../ports/service-type-lookup.port.js';
import { ProductsService } from '../products/products.service.js';

export interface CartValidationItemInput {
  productId: string;
  quantity: number;
  /** Price the browser showed; only used to warn about changes. */
  unitPrice?: number;
}

export interface CartValidationInput {
  fulfillmentMode: ServiceMode;
  items: CartValidationItemInput[];
}

export type CartValidationIssueCode =
  | 'PRODUCT_NOT_FOUND'
  | 'PRODUCT_NOT_IN_RESTAURANT'
  | ProductOrderIssue
  | 'PRICE_CHANGED';

export interface CartValidationIssue {
  productId: string;
  code: CartValidationIssueCode;
  /** Current server price, for PRICE_CHANGED. */
  price?: number;
}

export interface CartValidationLine {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

/** Problems with the order as a whole, not with a specific product. */
export type CartServiceIssue = 'MODE_DISABLED' | 'BELOW_MINIMUM';

export interface CartValidationResult {
  valid: boolean;
  issues: CartValidationIssue[];
  serviceIssues: CartServiceIssue[];
  items: CartValidationLine[];
  subtotal: number;
  minimumOrderAmount: number;
  deliveryFee: number;
  total: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class RestaurantNotAcceptingOrdersError extends BusinessRuleDomainError {
  constructor(restaurant: string) {
    super(`El restaurante "${restaurant}" no está recibiendo pedidos`);
  }
}

/**
 * Re-checks the cart against the current catalog. Names and prices always
 * come from the server; a price sent by the browser only produces a
 * PRICE_CHANGED warning, it never replaces the real one. The restaurant's
 * service type for the mode (offered, minimum, delivery fee) also applies.
 */
@Injectable()
export class CartValidationService {
  constructor(
    @Inject(TENANT_LOOKUP)
    private readonly restaurantLookup: TenantLookup,
    @Inject(SERVICE_TYPE_LOOKUP)
    private readonly serviceTypeLookup: ServiceTypeLookupPort,
    private readonly productsService: ProductsService,
  ) {}

  /** `restaurant` is the restaurant's id or its slug. */
  async validate(
    restaurant: string,
    input: CartValidationInput,
  ): Promise<CartValidationResult> {
    const found = await (UUID.test(restaurant)
      ? this.restaurantLookup.findRestaurant(restaurant)
      : this.restaurantLookup.findRestaurantBySlug(restaurant));
    if (!found) {
      throw new RestaurantReferenceNotFoundError(restaurant);
    }
    if (!found.isActive) {
      throw new RestaurantNotAcceptingOrdersError(restaurant);
    }
    return this.check(found, input);
  }

  private async check(
    restaurant: TenantRestaurant,
    input: CartValidationInput,
  ): Promise<CartValidationResult> {
    const products = await this.productsService.findByIds(
      input.items.map((item) => item.productId),
    );
    const issues: CartValidationIssue[] = [];
    const lines: CartValidationLine[] = [];

    for (const item of input.items) {
      const product = products.find(
        (candidate) => candidate.id === item.productId,
      );
      if (!product) {
        issues.push({ productId: item.productId, code: 'PRODUCT_NOT_FOUND' });
        continue;
      }
      if (product.restaurantId !== restaurant.id) {
        issues.push({
          productId: item.productId,
          code: 'PRODUCT_NOT_IN_RESTAURANT',
        });
        continue;
      }
      const orderIssue = product.orderIssue(input.fulfillmentMode);
      if (orderIssue) {
        issues.push({ productId: item.productId, code: orderIssue });
        continue;
      }
      if (item.unitPrice !== undefined && item.unitPrice !== product.price) {
        issues.push({
          productId: item.productId,
          code: 'PRICE_CHANGED',
          price: product.price,
        });
      }
      lines.push({
        productId: product.id,
        name: product.name,
        quantity: item.quantity,
        unitPrice: product.price,
        subtotal: Money.of(product.price).times(item.quantity).amount,
      });
    }

    const subtotal = Money.sum(
      lines.map((line) => Money.of(line.subtotal)),
    ).amount;
    const serviceType = await this.serviceTypeLookup.findActive(
      restaurant.id,
      input.fulfillmentMode,
    );
    const serviceIssues: CartServiceIssue[] = [];
    if (!serviceType) {
      serviceIssues.push('MODE_DISABLED');
    }
    const minimumOrderAmount = serviceType?.minimumOrderAmount ?? 0;
    if (subtotal < minimumOrderAmount) {
      serviceIssues.push('BELOW_MINIMUM');
    }
    // Dine-in has no pickup/delivery record, so no fee applies.
    const deliveryFee =
      input.fulfillmentMode === 'DINE_IN' ? 0 : (serviceType?.deliveryFee ?? 0);
    return {
      valid: issues.length === 0 && serviceIssues.length === 0,
      issues,
      serviceIssues,
      items: lines,
      subtotal,
      minimumOrderAmount,
      deliveryFee,
      total: Money.of(subtotal).plus(Money.of(deliveryFee)).amount,
    };
  }
}
