import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TokenService } from './token.service';

type SessionSafe = {
  id: string;
  userId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
};

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokenService: TokenService,
  ) {}

  async createSession(params: {
    userId: string;
    refreshToken: string;
    expiresAt: Date;
    userAgent?: string;
    ip?: string;
  }): Promise<SessionSafe> {
    const refreshTokenHash = this.tokenService.hashToken(params.refreshToken);

    const session = await this.prisma.session.create({
      data: {
        userId: params.userId,
        userAgent: params.userAgent,
        ip: params.ip,
        refreshTokenHash,
        expiresAt: params.expiresAt,
      },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        revokedAt: true,
        createdAt: true,
      },
    });

    return session;
  }

  async findValidSessionByRefreshToken(refreshToken: string): Promise<SessionSafe | null> {
    const refreshTokenHash = this.tokenService.hashToken(refreshToken);

    return this.prisma.session.findFirst({
      where: {
        refreshTokenHash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        revokedAt: true,
        createdAt: true,
      },
    });
  }

  async rotateRefreshToken(params: {
  sessionId: string;
  currentRefreshToken: string;
  newRefreshToken: string;
  newExpiresAt?: Date;
}): Promise<boolean> {
  const currentHash = this.tokenService.hashToken(params.currentRefreshToken);
  const newHash = this.tokenService.hashToken(params.newRefreshToken);

  const res = await this.prisma.session.updateMany({
    where: {
      id: params.sessionId,
      refreshTokenHash: currentHash,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    data: {
      refreshTokenHash: newHash,
      ...(params.newExpiresAt ? { expiresAt: params.newExpiresAt } : {}),
    },
  });

  return res.count === 1;
}

  async revokeByRefreshToken(refreshToken: string): Promise<boolean> {
    const refreshTokenHash = this.tokenService.hashToken(refreshToken);

    const res = await this.prisma.session.updateMany({
      where: { refreshTokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return res.count > 0;
  }

  async revokeAll(userId: string): Promise<number> {
    const res = await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return res.count;
  }

  async listActiveSessions(userId: string): Promise<SessionSafe[]> {
    return this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        revokedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
