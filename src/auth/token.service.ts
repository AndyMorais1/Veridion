// src/auth/token.service.ts
import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { createHash, randomBytes, timingSafeEqual } from 'crypto';

@Injectable()
export class TokenService {
  constructor(private readonly prisma: PrismaService) {}

 // Gera um token aleatório em hex (padrão 32 bytes = 64 chars hex).
  generateRandomToken(bytes = 32): string {
    return randomBytes(bytes).toString('hex');
  }

  // Hash SHA-256 do token (para armazenar no DB).
  hashToken(token: string): string {
    return createHash('sha256').update(token, 'utf8').digest('hex');
  }

  // Cria um token de verificação de email, armazenando o hash no DB.
  async createEmailVerificationToken(userId: string): Promise<{ token: string; expiresAt: Date }> {
    const ttlMin = Number(process.env.EMAIL_VERIFY_TTL_MIN ?? '30');
    const expiresAt = new Date(Date.now() + ttlMin * 60 * 1000);

    const token = this.generateRandomToken(32);
    const tokenHash = this.hashToken(token);

    // (Opcional, mas recomendado) invalidar tokens antigos ainda não usados do mesmo usuário
    await this.prisma.emailVerificationToken.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: new Date() },
    });

    await this.prisma.emailVerificationToken.create({
      data: {
        userId,
        tokenHash,
        expiresAt,
      },
    });

    return { token, expiresAt };
  }

  // Consome um token de verificação de email, retornando o userId associado.
  async consumeEmailVerificationToken(token: string): Promise<{ userId: string }> {
    if (!token || typeof token !== 'string') {
      throw new BadRequestException('Invalid token');
    }

    const tokenHash = this.hashToken(token);

    // Busca candidatos (raríssimo ter colisão, mas deixamos robusto)
    const candidates = await this.prisma.emailVerificationToken.findMany({
      where: {
        tokenHash,
        usedAt: null,
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        userId: true,
        tokenHash: true,
        expiresAt: true,
        usedAt: true,
      },
    });

    if (candidates.length === 0) {
      throw new BadRequestException('Token invalid or already used');
    }

    // Comparação em tempo constante (paranoia saudável)
    const tokenHashBuf = Buffer.from(tokenHash, 'utf8');

    const match = candidates.find((c) => {
      const cBuf = Buffer.from(c.tokenHash, 'utf8');
      if (cBuf.length !== tokenHashBuf.length) return false;
      return timingSafeEqual(cBuf, tokenHashBuf);
    });

    if (!match) {
      throw new BadRequestException('Token invalid or already used');
    }

    if (match.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Token expired');
    }

    // Consumir (marcar como usado)
    await this.prisma.emailVerificationToken.update({
      where: { id: match.id },
      data: { usedAt: new Date() },
    });

    return { userId: match.userId };
  }

  createPasswordResetToken(userId: string): Promise<{ token: string; expiresAt: Date }> {

    const ttlMin = Number(process.env.PASSWORD_RESET_TTL_MIN ?? '30');
    const expiresAt = new Date(Date.now() + ttlMin * 60 * 1000);

    const token = this.generateRandomToken(32);
    const tokenHash = this.hashToken(token);

    // (Opcional, mas recomendado) invalidar tokens antigos ainda não usados do mesmo usuário
    return this.prisma.passwordResetToken.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: new Date() },
    }).then(() => {
      return this.prisma.passwordResetToken.create({
        data: {
          userId,
          tokenHash,
          expiresAt,
        },
      });
    }).then(() => {
      return { token, expiresAt };
    });
    
  }

  async consumePasswordResetToken(token: string): Promise<{ userId: string }> {
    if (!token || typeof token !== 'string') {
      throw new BadRequestException('Invalid token');
    }

    const tokenHash = this.hashToken(token);

    // Busca candidatos (raríssimo ter colisão, mas deixamos robusto)
    const candidates = await this.prisma.passwordResetToken.findMany({
      where: {
        tokenHash,
        usedAt: null,
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        userId: true,
        tokenHash: true,
        expiresAt: true,
        usedAt: true,
      },
    });

    if (candidates.length === 0) {
      throw new BadRequestException('Token invalid or already used');
    }

    // Comparação em tempo constante (paranoia saudável)
    const tokenHashBuf = Buffer.from(tokenHash, 'utf8');

    const match = candidates.find((c) => {
      const cBuf = Buffer.from(c.tokenHash, 'utf8');
      if (cBuf.length !== tokenHashBuf.length) return false;
      return timingSafeEqual(cBuf, tokenHashBuf);
    });

    if (!match) {
      throw new BadRequestException('Token invalid or already used');
    }

    if (match.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Token expired');
    }

    // Consumir (marcar como usado)
    await this.prisma.passwordResetToken.update({
      where: { id: match.id },
      data: { usedAt: new Date() },
    });

    return { userId: match.userId };
  }
}
