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
import { MembershipsService } from '../../../application/memberships/memberships.service.js';
import { CreateMembershipDto } from '../dto/memberships/create-membership.dto.js';
import {
  MembershipResponseDto,
  MembershipWithPeopleResponseDto,
} from '../dto/memberships/membership-response.dto.js';
import { UpdateMembershipDto } from '../dto/memberships/update-membership.dto.js';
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
import { IdResponseDto } from '../../../../common/infrastructure/http/id-response.dto.js';

@ApiTags('iam/memberships')
@Controller('memberships')
export class MembershipsController {
  constructor(private readonly membershipsService: MembershipsService) {}

  @Authorize('staff.manage', Scope.organization('body'))
  @Post()
  @ApiOperation({
    summary: 'Vincular un usuario a una organización con un rol y sedes',
  })
  @ApiCreatedResponse({ type: MembershipResponseDto })
  async create(
    @Body() dto: CreateMembershipDto,
  ): Promise<MembershipResponseDto> {
    const membership = await this.membershipsService.create(dto);
    return MembershipResponseDto.fromDomain(membership);
  }

  @Authorize('staff.read', Scope.organization('query'))
  @Get()
  @ApiOperation({
    summary: 'Usuarios de la organización (membresías)',
    description:
      'Cada membresía con su usuario (nombre, email, estado de la cuenta), su rol, sus sedes y el empleado vinculado',
  })
  @ApiQuery({ name: 'organizationId', required: false })
  @ApiQuery({ name: 'userId', required: false })
  @ApiPaginatedResponse(MembershipWithPeopleResponseDto)
  async findAll(
    @Pagination() page: PageRequest,
    @Query('organizationId', new ParseUUIDPipe({ optional: true }))
    organizationId?: string,
    @Query('userId', new ParseUUIDPipe({ optional: true })) userId?: string,
  ): Promise<PageResponse<MembershipWithPeopleResponseDto>> {
    const memberships = await this.membershipsService.findPageWithPeople(
      { organizationId, userId },
      page,
    );
    return toPageResponse(memberships, (entry) =>
      MembershipWithPeopleResponseDto.fromPeople(entry),
    );
  }

  @Authorize('staff.read', Scope.resource('membership'))
  @Get(':id')
  @ApiOperation({ summary: 'Obtener una membresía por id' })
  @ApiOkResponse({ type: MembershipWithPeopleResponseDto })
  @ApiNotFoundResponse({ description: 'Membresía no encontrada' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MembershipWithPeopleResponseDto> {
    return MembershipWithPeopleResponseDto.fromPeople(
      await this.membershipsService.findOneWithPeople(id),
    );
  }

  @Authorize('staff.manage', Scope.resource('membership'))
  @Patch(':id')
  @ApiOperation({
    summary:
      'Cambiar el acceso de un usuario: rol, sedes, estado y empleado vinculado',
    description:
      'Todo en una transacción. status SUSPENDED / INACTIVE le quita el acceso a esta organización (la cuenta sigue existiendo); employeeId vincula o desvincula su empleado',
  })
  @ApiOkResponse({ type: MembershipWithPeopleResponseDto })
  @ApiNotFoundResponse({ description: 'Membresía no encontrada' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMembershipDto,
  ): Promise<MembershipWithPeopleResponseDto> {
    await this.membershipsService.update(id, dto);
    return MembershipWithPeopleResponseDto.fromPeople(
      await this.membershipsService.findOneWithPeople(id),
    );
  }

  @Authorize('staff.manage', Scope.resource('membership'))
  @Delete(':id')
  @ApiOperation({
    summary: 'Desactivar una membresía (baja lógica)',
    description: 'No se borra: queda inactivo para conservar el historial',
  })
  @ApiOkResponse({
    type: IdResponseDto,
    description: 'Id del registro desactivado',
  })
  @ApiNotFoundResponse({ description: 'Membresía no encontrada' })
  async deactivate(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ id: string }> {
    await this.membershipsService.deactivate(id);
    return { id };
  }
}
