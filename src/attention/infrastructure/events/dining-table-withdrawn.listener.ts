import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { EVENT_BUS } from '../../../common/application/ports/event-bus.port.js';
import type { EventBus } from '../../../common/application/ports/event-bus.port.js';
import { DiningTableWithdrawn } from '../../../organizations/public-api.js';
import { AttentionQueriesService } from '../../application/attentions/attention-queries.service.js';
import { TableHasActiveAttentionError } from '../../domain/exceptions/attention.errors.js';

/** An occupied table can't be deactivated or put under maintenance. */
@Injectable()
export class DiningTableWithdrawnListener implements OnModuleInit {
  constructor(
    @Inject(EVENT_BUS) private readonly eventBus: EventBus,
    private readonly attentions: AttentionQueriesService,
  ) {}

  onModuleInit(): void {
    this.eventBus.subscribe(DiningTableWithdrawn, async (event) => {
      if (await this.attentions.findActiveByTable(event.diningTableId)) {
        throw new TableHasActiveAttentionError();
      }
    });
  }
}
