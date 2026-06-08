// system-role.decorator.ts
import { SetMetadata } from '@nestjs/common';
import { SystemRole } from 'src/generated/prisma/enums';

export const SYSTEM_ROLE_KEY = 'system_role_required';

export const RequireSystemRole = (...roles: SystemRole[]) =>
  SetMetadata(SYSTEM_ROLE_KEY, roles);
