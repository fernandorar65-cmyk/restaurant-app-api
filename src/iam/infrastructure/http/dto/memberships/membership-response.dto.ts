import type { MembershipWithPeople } from '../../../../application/memberships/memberships.service.js';
import { UserStatus } from '../../../../domain/enums/user-status.enum.js';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrganizationMembership } from '../../../../domain/entities/organization-membership.entity.js';
import { MembershipStatus } from '../../../../domain/enums/membership-status.enum.js';

export class MembershipResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  organizationId: string;

  @ApiProperty()
  userId: string;

  @ApiProperty()
  roleId: string;

  @ApiProperty()
  allRestaurants: boolean;

  @ApiProperty({ type: [String] })
  restaurantIds: string[];

  @ApiProperty({ enum: MembershipStatus })
  status: MembershipStatus;

  @ApiProperty()
  joinedAt: Date;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  static fromDomain(membership: OrganizationMembership): MembershipResponseDto {
    const dto = new MembershipResponseDto();
    dto.id = membership.id;
    dto.organizationId = membership.organizationId;
    dto.userId = membership.userId;
    dto.roleId = membership.roleId;
    dto.allRestaurants = membership.allRestaurants;
    dto.restaurantIds = membership.restaurantIds;
    dto.status = membership.status;
    dto.joinedAt = membership.joinedAt;
    dto.createdAt = membership.createdAt;
    dto.updatedAt = membership.updatedAt;
    return dto;
  }
}

class MemberUserDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  firstName: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  lastName: string | null;

  @ApiProperty({
    enum: UserStatus,
    description: 'Estado de la cuenta (global)',
  })
  status: UserStatus;
}

class MemberRoleDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ example: 'CASHIER' })
  code: string;

  @ApiProperty({ example: 'Cajero' })
  name: string;
}

export class MembershipWithPeopleResponseDto extends MembershipResponseDto {
  @ApiProperty({ type: MemberUserDto })
  user: MemberUserDto;

  @ApiProperty({ type: MemberRoleDto })
  role: MemberRoleDto;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Empleado de la organización vinculado al usuario',
  })
  employeeId: string | null;

  static fromPeople(
    entry: MembershipWithPeople,
  ): MembershipWithPeopleResponseDto {
    return Object.assign(
      new MembershipWithPeopleResponseDto(),
      MembershipResponseDto.fromDomain(entry.membership),
      {
        user: {
          id: entry.user.id,
          email: entry.user.email,
          firstName: entry.user.firstName,
          lastName: entry.user.lastName,
          status: entry.user.status,
        },
        role: {
          id: entry.role.id,
          code: entry.role.code,
          name: entry.role.name,
        },
        employeeId: entry.employeeId,
      },
    );
  }
}
