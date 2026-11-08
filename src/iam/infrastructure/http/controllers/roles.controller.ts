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
import { RolePermissionsService } from '../../../application/role-permissions/role-permissions.service.js';
import { RolesService } from '../../../application/roles/roles.service.js';
import { PermissionResponseDto } from '../dto/permissions/permission-response.dto.js';
import { AssignPermissionDto } from '../dto/roles/assign-permission.dto.js';
import { CreateRoleDto } from '../dto/roles/create-role.dto.js';
import { RoleWithAccessResponseDto } from '../dto/roles/role-response.dto.js';
import { UpdateRoleDto } from '../dto/roles/update-role.dto.js';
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

@ApiTags('iam/roles')
@Controller('roles')
export class RolesController {
  constructor(
    private readonly rolesService: RolesService,
    private readonly rolePermissionsService: RolePermissionsService,
  ) {}

  @Authorize('staff.manage', Scope.organization('body'))
  @Post()
  @ApiOperation({
    summary: 'Crear un rol de una organización',
    description:
      'Con permissions (códigos) se crean también sus permisos, en la misma transacción',
  })
  @ApiCreatedResponse({ type: RoleWithAccessResponseDto })
  async create(@Body() dto: CreateRoleDto): Promise<RoleWithAccessResponseDto> {
    const role = await this.rolesService.create(dto);
    return RoleWithAccessResponseDto.fromAccess(
      await this.rolesService.findOneWithAccess(role.id),
    );
  }

  @Authorize('staff.read', Scope.organization('query'))
  @Get()
  @ApiOperation({
    summary: 'Listar roles',
    description:
      'Cada uno con sus permisos efectivos y memberCount (usuarios con ese rol)',
  })
  @ApiQuery({ name: 'organizationId', required: false })
  @ApiPaginatedResponse(RoleWithAccessResponseDto)
  async findAll(
    @Pagination() page: PageRequest,
    @Query('organizationId', new ParseUUIDPipe({ optional: true }))
    organizationId?: string,
  ): Promise<PageResponse<RoleWithAccessResponseDto>> {
    const roles = await this.rolesService.findPageWithAccess(
      { organizationId },
      page,
    );
    return toPageResponse(roles, (role) =>
      RoleWithAccessResponseDto.fromAccess(role),
    );
  }

  @Authorize('staff.read', Scope.resource('role'))
  @Get(':id')
  @ApiOperation({ summary: 'Obtener un rol por id' })
  @ApiOkResponse({ type: RoleWithAccessResponseDto })
  @ApiNotFoundResponse({ description: 'Rol no encontrado' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RoleWithAccessResponseDto> {
    return RoleWithAccessResponseDto.fromAccess(
      await this.rolesService.findOneWithAccess(id),
    );
  }

  @Authorize('staff.manage', Scope.resource('role'))
  @Patch(':id')
  @ApiOperation({
    summary: 'Actualizar un rol',
    description:
      'permissions, si viene, reemplaza los permisos del rol (OWNER no se edita: 422). Desactivarlo con usuarios asignados → 422 ROLE_IN_USE',
  })
  @ApiOkResponse({ type: RoleWithAccessResponseDto })
  @ApiNotFoundResponse({ description: 'Rol no encontrado' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoleDto,
  ): Promise<RoleWithAccessResponseDto> {
    await this.rolesService.update(id, dto);
    return RoleWithAccessResponseDto.fromAccess(
      await this.rolesService.findOneWithAccess(id),
    );
  }

  @Authorize('staff.manage', Scope.resource('role'))
  @Delete(':id')
  @ApiOperation({
    summary: 'Desactivar un rol (baja lógica)',
    description:
      'No se borra: queda inactivo para conservar el historial. Con usuarios asignados → 422 ROLE_IN_USE',
  })
  @ApiOkResponse({
    type: IdResponseDto,
    description: 'Id del registro desactivado',
  })
  @ApiNotFoundResponse({ description: 'Rol no encontrado' })
  async deactivate(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ id: string }> {
    await this.rolesService.deactivate(id);
    return { id };
  }

  @Authorize('staff.read', Scope.resource('role'))
  @Get(':id/permissions')
  @ApiOperation({ summary: 'Permisos asignados al rol' })
  @ApiOkResponse({ type: [PermissionResponseDto] })
  async listPermissions(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PermissionResponseDto[]> {
    const permissions = await this.rolePermissionsService.listPermissions(id);
    return permissions.map((permission) =>
      PermissionResponseDto.fromDomain(permission),
    );
  }

  @Authorize('staff.manage', Scope.resource('role'))
  @Post(':id/permissions')
  @ApiOperation({ summary: 'Asignar un permiso al rol' })
  @ApiCreatedResponse({
    description: 'Permiso asignado',
    schema: idsSchema('roleId', 'permissionId'),
  })
  async assignPermission(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignPermissionDto,
  ): Promise<{ roleId: string; permissionId: string }> {
    const grant = await this.rolePermissionsService.assign(
      id,
      dto.permissionId,
    );
    return { roleId: grant.roleId, permissionId: grant.permissionId };
  }

  @Authorize('staff.manage', Scope.resource('role'))
  @Delete(':id/permissions/:permissionId')
  @ApiOperation({ summary: 'Revocar un permiso del rol' })
  @ApiOkResponse({
    description: 'Asignación eliminada',
    schema: idsSchema('roleId', 'permissionId'),
  })
  async revokePermission(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('permissionId', ParseUUIDPipe) permissionId: string,
  ): Promise<{ roleId: string; permissionId: string }> {
    await this.rolePermissionsService.revoke(id, permissionId);
    return { roleId: id, permissionId };
  }
}
