import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CustomerProfile } from '../../../../domain/entities/customer-profile.entity.js';
import { User } from '../../../../domain/entities/user.entity.js';
import { UserResponseDto } from '../users/user-response.dto.js';

export class CustomerMeResponseDto extends UserResponseDto {
  @ApiPropertyOptional({ type: String, nullable: true })
  dietaryPreferences: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Maní, mariscos' })
  allergies: string | null;

  @ApiPropertyOptional({ type: String, format: 'date', nullable: true, example: '1994-05-21' })
  birthDate: string | null;

  @ApiProperty()
  marketingOptIn: boolean;

  static fromProfile(user: User, profile: CustomerProfile): CustomerMeResponseDto {
    const dto = Object.assign(
      new CustomerMeResponseDto(),
      UserResponseDto.fromDomain(user),
    );
    dto.dietaryPreferences = profile.dietaryPreferences;
    dto.allergies = profile.allergies;
    dto.birthDate = profile.birthDate;
    dto.marketingOptIn = profile.marketingOptIn;
    return dto;
  }
}
