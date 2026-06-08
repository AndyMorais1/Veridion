import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserService } from './user.service';
import { SystemRole } from 'src/generated/prisma/enums';
import { RequireSystemRole } from 'src/common/decorators/system-role.decorator';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';

@ApiTags('Users')
@ApiBearerAuth('access-token')
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  // Endpoint para obter os dados do próprio usuário
  @Get('me')
  @UseGuards(JwtAuthGuard)
  @RequireSystemRole(SystemRole.USER)
  async me(@Req() req: any) {
    return this.userService.getMe(req.user.id);
  }
}
