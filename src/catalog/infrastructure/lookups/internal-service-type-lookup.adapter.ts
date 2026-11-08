import { Injectable } from '@nestjs/common';
import { ServiceTypesService } from '../../../attention/public-api.js';
import type {
  ServiceOffer,
  ServiceTypeLookupPort,
  ServiceTypeSnapshot,
} from '../../application/ports/service-type-lookup.port.js';
import type { ServiceMode } from '../../domain/service-mode.js';

/** In-process adapter over attention's service types. */
@Injectable()
export class InternalServiceTypeLookupAdapter implements ServiceTypeLookupPort {
  constructor(private readonly serviceTypes: ServiceTypesService) {}

  async findActive(
    restaurantId: string,
    mode: ServiceMode,
  ): Promise<ServiceTypeSnapshot | null> {
    const serviceTypes = await this.serviceTypes.list(restaurantId);
    const serviceType = serviceTypes.find(
      (candidate) => candidate.isActive && candidate.fulfillmentMode === mode,
    );
    return serviceType
      ? {
          minimumOrderAmount: serviceType.minimumOrderAmount,
          deliveryFee: serviceType.deliveryFee,
        }
      : null;
  }

  async listActive(restaurantId: string): Promise<ServiceOffer[]> {
    const serviceTypes = await this.serviceTypes.list(restaurantId);
    return serviceTypes
      .filter((serviceType) => serviceType.isActive)
      .map((serviceType) => ({
        code: serviceType.code,
        name: serviceType.name,
        fulfillmentMode: serviceType.fulfillmentMode,
        minimumOrderAmount: serviceType.minimumOrderAmount,
        deliveryFee: serviceType.deliveryFee,
      }));
  }
}
