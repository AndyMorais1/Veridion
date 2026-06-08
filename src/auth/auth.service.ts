// src/auth/auth.service.ts
import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TokenService } from './token.service';
import { PasswordService } from './password.service';
import { SessionsService } from './sessions.service';
import { JwtService } from '@nestjs/jwt';
type RegisterResult = {
  id: string;
  email: string;
  status: string;
  systemRole: string;

  // Em produção você NÃO retornaria isso.
  // Para dev/Swagger facilita testar o verify-email sem email provider.
  verificationToken?: string;
  verificationExpiresAt?: Date;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokenService: TokenService,
    private readonly passwordService: PasswordService,
    private readonly sessionsService: SessionsService,
    private readonly jwtService: JwtService,
  ) {}

  // Registra um novo usuário e cria token de verificação de email.
  async register(email: string, password: string): Promise<RegisterResult> {
    const normalizedEmail = (email ?? '').trim().toLowerCase();
    if (!normalizedEmail) throw new BadRequestException('Email is required');
    if (!password || password.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters');
    }

    const existing = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });
    if (existing) throw new ConflictException('Email already in use');

    const passwordHash = await this.passwordService.hash(password);

    const user = await this.prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        status: 'PENDING_EMAIL',
        systemRole: 'USER',
      },
      select: {
        id: true,
        email: true,
        status: true,
        systemRole: true,
      },
    });

    const { token, expiresAt } =
      await this.tokenService.createEmailVerificationToken(user.id);

    // "Envio" por enquanto: log (você pode trocar por MailService depois)
    // Atenção: não logue isso em produção.
    // eslint-disable-next-line no-console
    console.log(
      `[Veridion] Verify email token for ${user.email}: ${token} (exp: ${expiresAt.toISOString()})`,
    );

    return {
      ...user,
      verificationToken: token,
      verificationExpiresAt: expiresAt,
    };
  }

  // Verifica o token de verificação de email e ativa o usuário.
  async verifyEmail(token: string): Promise<{ ok: true }> {
    const raw = (token ?? '').trim();
    if (!raw) throw new BadRequestException('Token is required');

    const { userId } =
      await this.tokenService.consumeEmailVerificationToken(raw);

    // Ativa o usuário
    await this.prisma.user.update({
      where: { id: userId },
      data: { status: 'ACTIVE' },
    });

    return { ok: true };
  }

  async login(
    email: string,
    password: string,
    meta?: { ip?: string; userAgent?: string },
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const normalizedEmail = (email ?? '').trim().toLowerCase();
    if (!normalizedEmail) throw new BadRequestException('Email is required');
    if (!password) throw new BadRequestException('Password is required');

    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        status: true,
        systemRole: true,
      },
    });

    // Não vazar se existe ou não: mensagem genérica
    if (!user) throw new UnauthorizedException('Invalid credentials');

    // Bloqueia login se não estiver ACTIVE
    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid credentials');
    }

    const ok = await this.passwordService.verify(user.passwordHash, password);
    if (!ok) throw new UnauthorizedException('Invalid credentials');

    // Refresh token (aleatório) + persistir hash em Session
    const refreshToken = this.tokenService.generateRandomToken(32);

    const refreshTtlDays = Number(process.env.REFRESH_TTL_DAYS ?? '30');
    const expiresAt = new Date(
      Date.now() + refreshTtlDays * 24 * 60 * 60 * 1000,
    );

    await this.sessionsService.createSession({
      userId: user.id,
      refreshToken,
      expiresAt,
      ip: meta?.ip,
      userAgent: meta?.userAgent,
    });

    // Access token (JWT)
    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      systemRole: user.systemRole,
    });

    return { accessToken, refreshToken };
  }

  async refresh(
    refreshToken: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const raw = (refreshToken ?? '').trim();
    if (!raw) throw new UnauthorizedException('Invalid refresh token');

    const session =
      await this.sessionsService.findValidSessionByRefreshToken(raw);
    if (!session) throw new UnauthorizedException('Invalid refresh token');

    const user = await this.prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, systemRole: true, status: true },
    });
    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const newRefreshToken = this.tokenService.generateRandomToken(32);
    const refreshTtlDays = Number(process.env.REFRESH_TTL_DAYS ?? '30');
    const newExpiresAt = new Date(
      Date.now() + refreshTtlDays * 24 * 60 * 60 * 1000,
    );

    const rotated = await this.sessionsService.rotateRefreshToken({
      sessionId: session.id,
      currentRefreshToken: raw,
      newRefreshToken,
      newExpiresAt,
    });

    if (!rotated) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      systemRole: user.systemRole,
    });

    return { accessToken, refreshToken: newRefreshToken };
  }

  async logout(refreshToken: string): Promise<{ ok: true }> {
    const raw = (refreshToken ?? '').trim();
    if (!raw) throw new BadRequestException('Refresh token is required');

    await this.sessionsService.revokeByRefreshToken(raw);

    return { ok: true };
  }

  async logoutAll(userId: string): Promise<{ revokedCount: number }> {
    const revokedCount = await this.sessionsService.revokeAll(userId);
    return { revokedCount };
  }

  async forgotPassword(email: string, meta?: { ip?: string; userAgent?: string }): Promise<{ token: string; expiresAt: Date }> {
    const normalizedEmail = (email ?? '').trim().toLowerCase();
    if (!normalizedEmail) throw new BadRequestException('Email is required');

    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, status: true },
    });

    // Não vazar se o email existe ou não
    if (!user || user.status !== 'ACTIVE') {
      throw new BadRequestException('If the email is registered, a reset token has been sent');
    }

    const { token, expiresAt } =
      await this.tokenService.createPasswordResetToken(user.id);
    
    console.log(
      `[Veridion] Password reset token for ${normalizedEmail}: ${token} (exp: ${expiresAt.toISOString()})`,
    );

    return { token, expiresAt };

  }
  async resetPassword(token: string, newPassword: string, meta?: { ip?: string; userAgent?: string }): Promise<{ ok: true }> {
    const raw = (token ?? '').trim();
    if (!raw) throw new BadRequestException('Token is required');
    if (!newPassword || newPassword.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters');
    }

    const { userId } =
      await this.tokenService.consumePasswordResetToken(raw);

    const passwordHash = await this.passwordService.hash(newPassword);

    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    await this.sessionsService.revokeAll(userId);

    return { ok: true };
  }
}
