import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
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
import { MenusService } from '../../../application/menus/menus.service.js';
import { CreateMenuDto } from '../dto/menus/create-menu.dto.js';
import {
  AddMenuProductDto,
  MenuProductDetailResponseDto,
  MenuProductResponseDto,
  ReorderMenuProductsDto,
  UpdateMenuProductDto,
} from '../dto/menus/menu-product.dto.js';
import { MenuResponseDto } from '../dto/menus/menu-response.dto.js';
import { UpdateMenuDto } from '../dto/menus/update-menu.dto.js';
import type { PageRequest } from '../../../../common/domain/pagination.js';
import {
  ApiPaginatedResponse,
  Pagination,
  toPageResponse,
  type PageResponse,
} from '../../../../common/infrastructure/http/pagination.js';
import {
  Authorize,
  Scope,
} from '../../../../common/infrastructure/http/access/authorize.decorator.js';
import {
  IdResponseDto,
  idsSchema,
} from '../../../../common/infrastructure/http/id-response.dto.js';

@ApiTags('catalog/menus')
@Controller('menus')
export class MenusController {
  constructor(private readonly menusService: MenusService) {}

  @Authorize('catalog.manage', Scope.restaurant('body'))
  @Post()
  @ApiOperation({ summary: 'Crear un menú' })
  @ApiCreatedResponse({ type: MenuResponseDto })
  async create(@Body() dto: CreateMenuDto): Promise<MenuResponseDto> {
    const menu = await this.menusService.create(dto);
    return MenuResponseDto.fromDomain(menu);
  }

  @Authorize(null, Scope.restaurant('query'))
  @Get()
  @ApiOperation({ summary: 'Listar menús' })
  @ApiQuery({ name: 'restaurantId', required: false })
  @ApiPaginatedResponse(MenuResponseDto)
  async findAll(
    @Pagination() page: PageRequest,
    @Query('restaurantId', new ParseUUIDPipe({ optional: true }))
    restaurantId?: string,
  ): Promise<PageResponse<MenuResponseDto>> {
    const menus = await this.menusService.findPage({ restaurantId }, page);
    return toPageResponse(menus, (menu) => MenuResponseDto.fromDomain(menu));
  }

  @Authorize(null, Scope.resource('menu'))
  @Get(':id')
  @ApiOperation({ summary: 'Obtener un menú por id' })
  @ApiOkResponse({ type: MenuResponseDto })
  @ApiNotFoundResponse({ description: 'Menú no encontrado' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MenuResponseDto> {
    const menu = await this.menusService.findOne(id);
    return MenuResponseDto.fromDomain(menu);
  }

  @Authorize('catalog.manage', Scope.resource('menu'))
  @Patch(':id')
  @ApiOperation({
    summary: 'Actualizar un menú (incluye estado y vigencia)',
    description:
      'Una sede tiene un solo menú activo: pasar uno a ACTIVE deja INACTIVE al que estaba activo, en la misma transacción',
  })
  @ApiOkResponse({ type: MenuResponseDto })
  @ApiNotFoundResponse({ description: 'Menú no encontrado' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMenuDto,
  ): Promise<MenuResponseDto> {
    const menu = await this.menusService.update(id, dto);
    return MenuResponseDto.fromDomain(menu);
  }

  @Authorize('catalog.manage', Scope.resource('menu'))
  @Delete(':id')
  @ApiOperation({
    summary: 'Desactivar un menú (baja lógica)',
    description: 'No se borra: queda inactivo para conservar el historial',
  })
  @ApiOkResponse({
    type: IdResponseDto,
    description: 'Id del registro desactivado',
  })
  @ApiNotFoundResponse({ description: 'Menú no encontrado' })
  async deactivate(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ id: string }> {
    await this.menusService.deactivate(id);
    return { id };
  }

  @Authorize(null, Scope.resource('menu'))
  @Get(':id/products')
  @ApiOperation({
    summary: 'Productos del menú con sus datos',
    description:
      'Cada entrada (sección, orden, precio mostrado, visibilidad) trae su producto completo, incluidos los inactivos y agotados',
  })
  @ApiOkResponse({ type: [MenuProductDetailResponseDto] })
  async listProducts(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MenuProductDetailResponseDto[]> {
    const entries = await this.menusService.listProducts(id);
    return entries.map(({ menuProduct, product }) =>
      MenuProductDetailResponseDto.fromEntry(menuProduct, product),
    );
  }

  @Authorize('catalog.manage', Scope.resource('menu'))
  @Post(':id/products')
  @ApiOperation({
    summary: 'Agregar un producto del mismo restaurante al menú',
  })
  @ApiCreatedResponse({ type: MenuProductResponseDto })
  async addProduct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddMenuProductDto,
  ): Promise<MenuProductResponseDto> {
    const { productId, ...options } = dto;
    const menuProduct = await this.menusService.addProduct(
      id,
      productId,
      options,
    );
    return MenuProductResponseDto.fromDomain(menuProduct);
  }

  @Authorize('catalog.manage', Scope.resource('menu'))
  @Put(':id/products/order')
  @ApiOperation({
    summary:
      'Reordenar los productos de una sección del menú en una sola petición',
    description:
      'productIds debe traer todos los productos de esa sección (o, sin menuSectionId, todos los que no tienen sección) una sola vez; si no, 400 y no cambia nada',
  })
  @ApiOkResponse({ type: [MenuProductResponseDto] })
  async reorderProducts(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReorderMenuProductsDto,
  ): Promise<MenuProductResponseDto[]> {
    const entries = await this.menusService.reorderProducts(
      id,
      dto.menuSectionId ?? null,
      dto.productIds,
    );
    return entries.map((entry) => MenuProductResponseDto.fromDomain(entry));
  }

  @Authorize('catalog.manage', Scope.resource('menu'))
  @Patch(':id/products/:productId')
  @ApiOperation({
    summary: 'Cambiar sección, precio mostrado, orden o visibilidad',
  })
  @ApiOkResponse({ type: MenuProductResponseDto })
  async updateProduct(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('productId', ParseUUIDPipe) productId: string,
    @Body() dto: UpdateMenuProductDto,
  ): Promise<MenuProductResponseDto> {
    const menuProduct = await this.menusService.updateProduct(
      id,
      productId,
      dto,
    );
    return MenuProductResponseDto.fromDomain(menuProduct);
  }

  @Authorize('catalog.manage', Scope.resource('menu'))
  @Delete(':id/products/:productId')
  @ApiOperation({ summary: 'Quitar un producto del menú' })
  @ApiOkResponse({
    description: 'Producto quitado del menú',
    schema: idsSchema('menuId', 'productId'),
  })
  async removeProduct(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('productId', ParseUUIDPipe) productId: string,
  ): Promise<{ menuId: string; productId: string }> {
    await this.menusService.removeProduct(id, productId);
    return { menuId: id, productId };
  }
}
