import { ApiPropertyOptional, PartialType, PickType } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { MembershipStatus } from '../../../../domain/enums/membership-status.enum.js';
import { CreateMembershipDto } from './create-membership.dto.js';

export class UpdateMembershipDto extends PartialType(
  PickType(CreateMembershipDto, [
    'roleId',
    'allRestaurants',
    'restaurantIds',
  ] as const),
) {
  @ApiPropertyOptional({ enum: MembershipStatus })
  @IsOptional()
  @IsEnum(MembershipStatus)
  status?: MembershipStatus;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description:
      'Empleado de la organización vinculado al usuario (null lo desvincula). Un empleado por usuario: si tenía otro, se desvincula. Se guarda junto con el acceso',
  })
  @IsOptional()
  @IsUUID()
  employeeId?: string | null;
}
