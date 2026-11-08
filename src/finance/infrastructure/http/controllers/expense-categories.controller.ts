import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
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
  ApiPaginatedResponse,
  Pagination,
  toPageResponse,
  type PageResponse,
} from '../../../../common/infrastructure/http/pagination.js';
import { ExpenseCategoriesService } from '../../../application/expense-categories/expense-categories.service.js';
import {
  CreateExpenseCategoryDto,
  DeactivatedExpenseCategoryDto,
  ExpenseCategoryWithCountDto,
  ExpenseCategoryResponseDto,
  UpdateExpenseCategoryDto,
} from '../dto/finance.dto.js';
import {
  Authorize,
  Scope,
} from '../../../../common/infrastructure/http/access/authorize.decorator.js';

@ApiTags('finance/expense-categories')
@Controller('expense-categories')
export class ExpenseCategoriesController {
  constructor(private readonly categoriesService: ExpenseCategoriesService) {}

  @Authorize('finance.manage', Scope.organization('body'))
  @Post()
  @ApiOperation({ summary: 'Crear una categoría de gasto' })
  @ApiCreatedResponse({ type: ExpenseCategoryResponseDto })
  async create(
    @Body() dto: CreateExpenseCategoryDto,
  ): Promise<ExpenseCategoryResponseDto> {
    return ExpenseCategoryResponseDto.fromDomain(
      await this.categoriesService.create(dto),
    );
  }

  @Authorize('finance.read', Scope.organization('query'))
  @Get()
  @ApiOperation({
    summary: 'Listar categorías de gasto',
    description: 'Cada una con expenseCount: sus gastos vigentes (no anulados)',
  })
  @ApiQuery({ name: 'organizationId', required: false })
  @ApiPaginatedResponse(ExpenseCategoryWithCountDto)
  async findAll(
    @Pagination() page: PageRequest,
    @Query('organizationId', new ParseUUIDPipe({ optional: true }))
    organizationId?: string,
  ): Promise<PageResponse<ExpenseCategoryWithCountDto>> {
    const categories = await this.categoriesService.findPage(
      { organizationId },
      page,
    );
    return toPageResponse(categories, ({ category, expenseCount }) =>
      ExpenseCategoryWithCountDto.fromCategory(category, expenseCount),
    );
  }

  @Authorize('finance.read', Scope.resource('expense-category'))
  @Get(':id')
  @ApiOperation({ summary: 'Obtener una categoría de gasto' })
  @ApiOkResponse({ type: ExpenseCategoryResponseDto })
  @ApiNotFoundResponse({ description: 'Categoría no encontrada' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ExpenseCategoryResponseDto> {
    return ExpenseCategoryResponseDto.fromDomain(
      await this.categoriesService.findOne(id),
    );
  }

  @Authorize('finance.manage', Scope.resource('expense-category'))
  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar una categoría de gasto' })
  @ApiOkResponse({ type: ExpenseCategoryResponseDto })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateExpenseCategoryDto,
  ): Promise<ExpenseCategoryResponseDto> {
    return ExpenseCategoryResponseDto.fromDomain(
      await this.categoriesService.update(id, dto),
    );
  }

  @Authorize('finance.manage', Scope.resource('expense-category'))
  @Delete(':id')
  @ApiOperation({
    summary: 'Desactivar una categoría de gasto (baja lógica)',
    description:
      'No se borra. Sin moveTo, los gastos pasados siguen apuntando a ella. Con moveTo, todos sus gastos (también los anulados) pasan a esa otra categoría activa de la misma organización, en la misma transacción',
  })
  @ApiQuery({
    name: 'moveTo',
    required: false,
    description: 'Categoría que recibe los gastos',
  })
  @ApiOkResponse({ type: DeactivatedExpenseCategoryDto })
  async deactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('moveTo', new ParseUUIDPipe({ optional: true })) moveTo?: string,
  ): Promise<{ id: string; movedExpenses?: number }> {
    if (moveTo) {
      return {
        id,
        ...(await this.categoriesService.deactivateMovingExpenses(id, moveTo)),
      };
    }
    await this.categoriesService.deactivate(id);
    return { id };
  }
}
