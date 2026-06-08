// system-role.guard.ts
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SystemRole } from 'src/generated/prisma/enums';
import { SYSTEM_ROLE_KEY } from '../decorators/system-role.decorator';

@Injectable()
export class SystemRoleGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<SystemRole[]>(
      SYSTEM_ROLE_KEY,
      [context.getHandler(), context.getClass()],
    );

    // se não exigiu role, libera
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const req = context.switchToHttp().getRequest();
    const user = req.user as { systemRole?: SystemRole } | undefined;

    if (!user) throw new ForbiddenException('Missing user context');
    if (!user.systemRole) throw new ForbiddenException('Missing systemRole');

    const ok = requiredRoles.includes(user.systemRole);
    if (!ok) throw new ForbiddenException('Insufficient system role');

    return true;
  }
}
