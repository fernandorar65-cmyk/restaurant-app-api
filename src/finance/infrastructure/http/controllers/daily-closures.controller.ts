import type { Response } from 'express';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Put,
  Res,
  HttpStatus,
  ParseBoolPipe,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { PageRequest } from '../../../../common/domain/pagination.js';
import {
  CurrentUser,
  type RequestUser,
} from '../../../../common/infrastructure/http/current-user.decorator.js';
import {
  ApiPaginatedResponse,
  Pagination,
  toPageResponse,
  type PageResponse,
} from '../../../../common/infrastructure/http/pagination.js';
import { ParseBusinessDatePipe } from '../../../../common/infrastructure/http/parse-business-date.pipe.js';
import { DailyClosuresService } from '../../../application/daily-closures/daily-closures.service.js';
import {
  CloseDayDto,
  CloseOrReplaceDayDto,
  ClosurePreviewResponseDto,
  DailyClosureResponseDto,
} from '../dto/finance.dto.js';
import {
  Authorize,
  Scope,
} from '../../../../common/infrastructure/http/access/authorize.decorator.js';

@ApiTags('finance/daily-closures')
@Controller('daily-closures')
export class DailyClosuresController {
  constructor(private readonly closuresService: DailyClosuresService) {}

  @Authorize('finance.read', Scope.restaurant('query'))
  @Get('preview')
  @ApiOperation({
    summary: 'Cifras que tendría el cierre del día, sin guardarlo',
    description:
      'Calculadas para la fecha comercial en la zona horaria de la sede',
  })
  @ApiQuery({ name: 'restaurantId', required: true })
  @ApiQuery({ name: 'businessDate', required: true, example: '2026-10-25' })
  @ApiOkResponse({ type: ClosurePreviewResponseDto })
  async preview(
    @Query('restaurantId', ParseUUIDPipe) restaurantId: string,
    @Query('businessDate', new ParseBusinessDatePipe()) businessDate: string,
  ): Promise<ClosurePreviewResponseDto> {
    return ClosurePreviewResponseDto.fromPreview(
      await this.closuresService.preview(restaurantId, businessDate),
    );
  }

  @Authorize('finance.manage', Scope.restaurant('body'))
  @Post()
  @ApiOperation({
    summary: 'Cerrar el día de una sede',
    description:
      'Guarda una foto de las cifras. Si la fecha ya está cerrada → 409 (para volver a cerrarla usa PUT). No se permiten fechas futuras',
  })
  @ApiCreatedResponse({ type: DailyClosureResponseDto })
  async close(
    @Body() dto: CloseDayDto,
    @CurrentUser() user: RequestUser,
  ): Promise<DailyClosureResponseDto> {
    return DailyClosureResponseDto.fromDomain(
      await this.closuresService.close(dto, user.id),
    );
  }

  @Authorize('finance.manage', Scope.restaurant('body'))
  @Put()
  @ApiOperation({
    summary: 'Cerrar el día o volver a cerrarlo',
    description:
      'Sin cierre previo de la fecha, igual que POST (201). Con cierre previo recalcula las cifras y lo reemplaza (200): el anterior queda en el historial como reemplazado y reason es obligatorio',
  })
  @ApiOkResponse({ type: DailyClosureResponseDto })
  async closeOrReplace(
    @Body() dto: CloseOrReplaceDayDto,
    @CurrentUser() user: RequestUser,
    @Res({ passthrough: true }) response: Response,
  ): Promise<DailyClosureResponseDto> {
    const { closure, replaced } = await this.closuresService.closeOrReplace(
      dto,
      user.id,
    );
    response.status(replaced ? HttpStatus.OK : HttpStatus.CREATED);
    return DailyClosureResponseDto.fromDomain(closure);
  }

  @Authorize('finance.read', Scope.restaurant('query'))
  @Get()
  @ApiOperation({
    summary: 'Listar cierres diarios',
    description:
      'El vigente de cada fecha, del más reciente al más antiguo. includeSuperseded=true agrega los reemplazados (historial)',
  })
  @ApiQuery({ name: 'restaurantId', required: false })
  @ApiQuery({ name: 'from', required: false, example: '2026-10-01' })
  @ApiQuery({ name: 'to', required: false, example: '2026-10-31' })
  @ApiQuery({ name: 'includeSuperseded', required: false, type: Boolean })
  @ApiPaginatedResponse(DailyClosureResponseDto)
  async findAll(
    @Pagination() page: PageRequest,
    @Query('restaurantId', new ParseUUIDPipe({ optional: true }))
    restaurantId?: string,
    @Query('from', new ParseBusinessDatePipe({ optional: true })) from?: string,
    @Query('to', new ParseBusinessDatePipe({ optional: true })) to?: string,
    @Query('includeSuperseded', new ParseBoolPipe({ optional: true }))
    includeSuperseded?: boolean,
  ): Promise<PageResponse<DailyClosureResponseDto>> {
    const closures = await this.closuresService.findPage(
      { restaurantId, from, to, includeSuperseded },
      page,
    );
    return toPageResponse(closures, (closure) =>
      DailyClosureResponseDto.fromDomain(closure),
    );
  }

  @Authorize('finance.read', Scope.resource('daily-closure'))
  @Get(':id')
  @ApiOperation({
    summary: 'Obtener un cierre con su desglose por método de pago',
  })
  @ApiOkResponse({ type: DailyClosureResponseDto })
  @ApiNotFoundResponse({ description: 'Cierre no encontrado' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DailyClosureResponseDto> {
    return DailyClosureResponseDto.fromDomain(
      await this.closuresService.findOne(id),
    );
  }
}
