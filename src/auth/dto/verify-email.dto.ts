import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class VerifyEmailDto {
  @ApiProperty({
    example: 'c2f1a9b8e4d34c1a9f2c7e5b1a8f9c2d',
    description: 'Token de verificação de email',
  })
  @IsString()
  token: string;
}
