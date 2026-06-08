import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SystemController } from './system.controller';
import { SystemAdminGuard } from '../common/guards/system-admin.guard';

@Module({
  imports: [AuthModule],
  controllers: [SystemController],
  providers: [SystemAdminGuard],
})
export class SystemModule {}
