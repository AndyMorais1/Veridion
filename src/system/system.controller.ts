import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SystemAdmin } from '../common/decorators/system-admin.decorator';
import { SystemAdminGuard } from '../common/guards/system-admin.guard';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RequireSystemRole } from 'src/common/decorators/system-role.decorator';
import { SystemRole } from 'src/generated/prisma/browser';

@ApiTags('System')
@Controller('system')
@UseGuards(JwtAuthGuard, SystemAdminGuard)
export class SystemController {
  @Get('me')
  @SystemAdmin()
  @RequireSystemRole(SystemRole.SUPER_ADMIN)
  me(@Req() req: any) {
    return { ok: true, user: req.user };
  }
}
