import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class ResetPasswordDto {
  @ApiProperty({
    example: 'StrongPassword123!',
    description: 'Nova senha do usuário (mínimo 8 caracteres)',
    minLength: 8,
  })
  @IsString()
  @MinLength(8)
  newPassword: string;

    @ApiProperty({
    example: 'reset-token-abc123',
    description: 'Token de redefinição de senha enviado por email',
  })
  @IsString()
  token: string;
}
