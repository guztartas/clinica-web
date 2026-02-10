import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@quick-schedule/db';
import { userUpdateSchema } from '@quick-schedule/shared';
import type { Role } from '@quick-schedule/shared';
import { requireAdminSession } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';

const PASSWORD_SALT_ROUNDS = 10;
const MIN_ADMIN_COUNT = 1;

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAdminSession();
    const clinicId = session.user.clinicId;
    const body = await request.json();
    const parsed = userUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return fail('Dados inválidos', 400, parsed.error.flatten());
    }

    const target = await prisma.user.findFirst({
      where: { id: (await params).id, clinicId },
    });
    if (!target) {
      return fail('Usuário não encontrado', 404);
    }

    const email = parsed.data.email.toLowerCase().trim();
    const name = parsed.data.name.trim();

    const existing = await prisma.user.findUnique({
      where: { email },
    });
    if (existing && existing.id !== (await params).id) {
      return fail('Email já cadastrado', 409);
    }

    if (target.role === 'ADMIN' && parsed.data.role !== 'ADMIN') {
      const adminCount = await prisma.user.count({
        where: { clinicId, role: 'ADMIN' },
      });
      if (adminCount <= MIN_ADMIN_COUNT) {
        return fail('Mantenha ao menos um administrador', 400);
      }
    }

    const data: {
      name: string;
      email: string;
      role: Role;
      passwordHash?: string;
    } = {
      name,
      email,
      role: parsed.data.role,
    };

    if (parsed.data.password) {
      data.passwordHash = await bcrypt.hash(parsed.data.password, PASSWORD_SALT_ROUNDS);
    }

    const user = await prisma.user.update({
      where: { id: (await params).id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    return ok({ user });
  } catch (error) {
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return fail('Acesso negado', 403);
    }
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return fail('Não autorizado', 401);
    }
    return fail('Erro ao atualizar usuário', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAdminSession();
    const clinicId = session.user.clinicId;
    if (session.user.id === (await params).id) {
      return fail('Você não pode remover sua própria conta', 400);
    }

    const target = await prisma.user.findFirst({
      where: { id: (await params).id, clinicId },
    });
    if (!target) {
      return fail('Usuário não encontrado', 404);
    }

    if (target.role === 'ADMIN') {
      const adminCount = await prisma.user.count({
        where: { clinicId, role: 'ADMIN' },
      });
      if (adminCount <= MIN_ADMIN_COUNT) {
        return fail('Mantenha ao menos um administrador', 400);
      }
    }

    await prisma.user.delete({
      where: { id: (await params).id },
    });

    return ok({});
  } catch (error) {
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return fail('Acesso negado', 403);
    }
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return fail('Não autorizado', 401);
    }
    return fail('Erro ao remover usuário', 500);
  }
}
