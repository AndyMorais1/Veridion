import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SYSTEM_ADMIN_KEY } from '../decorators/system-admin.decorator';
import { SystemRole } from 'src/generated/prisma/enums';

@Injectable()
export class SystemAdminGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<boolean>(SYSTEM_ADMIN_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!required) return true;

    const req = context.switchToHttp().getRequest();
    const user = req.user;

    if (!user) throw new ForbiddenException('Missing user context');
    if (user.systemRole !== SystemRole.SUPER_ADMIN) throw new ForbiddenException('Super admin required');

    return true;
  }
}