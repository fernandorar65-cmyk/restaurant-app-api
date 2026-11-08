import { Controller, Get, Inject, Param } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AttentionQueriesService } from '../../../application/attentions/attention-queries.service.js';
import { TABLE_QR_LOOKUP } from '../../../application/ports/table-qr-lookup.port.js';
import type { TableQrLookupPort } from '../../../application/ports/table-qr-lookup.port.js';
import { InvalidTableQrTokenError, RestaurantReferenceNotFoundError } from '../../../domain/exceptions/attention.errors.js';
import {
  AttentionResponseDto,
  TableQrResolveResponseDto,
} from '../dto/attention-responses.dto.js';
import { Public } from '../../../../common/infrastructure/http/public.decorator.js';

@ApiTags('customer/tables')
@Public()
@Controller('api/v1/tables')
export class TableQrController {
  constructor(
    @Inject(TABLE_QR_LOOKUP) private readonly tableQrLookup: TableQrLookupPort,
    private readonly attentions: AttentionQueriesService,
  ) {}

  @Get('qr/:token')
  @ApiOperation({
    summary: 'Resuelve el QR: local, mesa y atención activa (si hay)',
    description:
      'QR desconocido o revocado → 404 QR_INVALID. Sede inactiva → 404. Mesa inactiva o en mantenimiento → 422. La mesa se ocupa recién con el primer pedido para consumir en el local (POST /api/v1/attentions)',
  })
  @ApiOkResponse({ type: TableQrResolveResponseDto })
  async resolve(@Param('token') token: string): Promise<TableQrResolveResponseDto> {
    const resolved = await this.tableQrLookup.resolveByToken(token);
    if (!resolved) {
      throw new InvalidTableQrTokenError();
    }
    if (!resolved.restaurantIsActive) {
      throw new RestaurantReferenceNotFoundError(resolved.restaurantId);
    }
    const active = await this.attentions.findActiveByTable(resolved.tableId);
    return {
      restaurant: {
        id: resolved.restaurantId,
        slug: resolved.restaurantSlug,
        name: resolved.restaurantName,
      },
      table: {
        id: resolved.tableId,
        code: resolved.tableCode,
        name: resolved.tableName,
        capacity: resolved.tableCapacity,
        floorId: resolved.floorId,
      },
      activeAttention: active ? AttentionResponseDto.fromDomain(active) : null,
    };
  }
}
