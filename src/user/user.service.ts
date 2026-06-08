import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SystemRole, UserStatus } from '../generated/prisma/client';

// definição do tipo SafeUser para expor apenas campos seguros do usuário
type SafeUser = {
  id: string;
  email: string;
  status: UserStatus;
  systemRole: SystemRole;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  // seleção segura de campos do usuário
  private readonly safeSelect = {
    id: true,
    email: true,
    status: true,
    systemRole: true,
    createdAt: true,
    updatedAt: true,
  } as const;

  // serviço para buscar usuário por ID, lançando exceção se não encontrado
  async findByIdOrThrow(userId: string): Promise<SafeUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: this.safeSelect,
    });

    if (!user) throw new NotFoundException('User not found');
    return user as SafeUser;
  }

  // serviço para buscar usuário por email
  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
  }

  // serviço para criar um novo usuário
  async createUser(input: {
    email: string;
    passwordHash: string;
    status?: UserStatus;
    systemRole?: SystemRole;
  }): Promise<SafeUser> {
    const email = input.email.toLowerCase();

    try {
      const user = await this.prisma.user.create({
        data: {
          email,
          passwordHash: input.passwordHash,
          status: input.status ?? UserStatus.PENDING_EMAIL,
          systemRole: input.systemRole ?? SystemRole.USER,
        },
        select: this.safeSelect,
      });

      return user as SafeUser;
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw new ConflictException('Email already in use');
      }
      throw err;
    }
  }

  // serviço para obter os dados do próprio usuário
  async getMe(userId: string): Promise<SafeUser> {
    return this.findByIdOrThrow(userId);
  }

  // serviço para definir o papel do sistema do usuário
  async setSystemRole(userId: string, systemRole: SystemRole): Promise<SafeUser> {
    try {
      const user = await this.prisma.user.update({
        where: { id: userId },
        data: { systemRole },
        select: this.safeSelect,
      });
      return user as SafeUser;
    } catch (err: any) {
      if (err?.code === 'P2025') throw new NotFoundException('User not found');
      throw err;
    }
  }

  // serviço para atualizar o status do usuário
  async updateStatus(userId: string, status: UserStatus): Promise<SafeUser> {
    try {
      const user = await this.prisma.user.update({
        where: { id: userId },
        data: { status },
        select: this.safeSelect,
      });
      return user as SafeUser;
    } catch (err: any) {
      if (err?.code === 'P2025') throw new NotFoundException('User not found');
      throw err;
    }
  }
}
