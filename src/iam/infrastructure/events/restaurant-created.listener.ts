import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { EVENT_BUS } from '../../../common/application/ports/event-bus.port.js';
import type { EventBus } from '../../../common/application/ports/event-bus.port.js';
import { RestaurantCreated } from '../../../organizations/public-api.js';
import { MembershipsService } from '../../application/memberships/memberships.service.js';

/**
 * Whoever creates a restaurant from the portal can work at it, even when
 * their membership is limited to some restaurants. Same transaction.
 */
@Injectable()
export class RestaurantCreatedListener implements OnModuleInit {
  constructor(
    @Inject(EVENT_BUS) private readonly eventBus: EventBus,
    private readonly memberships: MembershipsService,
  ) {}

  onModuleInit(): void {
    this.eventBus.subscribe(RestaurantCreated, async (event, tx) => {
      if (event.createdByUserId) {
        await this.memberships.grantRestaurant(
          event.organizationId,
          event.createdByUserId,
          event.restaurantId,
          tx,
        );
      }
    });
  }
}
