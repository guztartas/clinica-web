import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@quick-schedule/db';
import { userCreateSchema } from '@quick-schedule/shared';
import { requireAdminSession } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';

const PASSWORD_SALT_ROUNDS = 10;

export async function GET() {
  try {
    const session = await requireAdminSession();
    const clinicId = session.user.clinicId;
    const users = await prisma.user.findMany({
      where: { clinicId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    return ok({ users });
  } catch (error) {
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return fail('Acesso negado', 403);
    }
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return fail('Não autorizado', 401);
    }
    return fail('Não autorizado', 401);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAdminSession();
    const clinicId = session.user.clinicId;
    const body = await request.json();
    const parsed = userCreateSchema.safeParse(body);
    if (!parsed.success) {
      return fail('Dados inválidos', 400, parsed.error.flatten());
    }

    const email = parsed.data.email.toLowerCase().trim();
    const name = parsed.data.name.trim();

    const existing = await prisma.user.findUnique({
      where: { email },
    });
    if (existing) {
      return fail('Email já cadastrado', 409);
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, PASSWORD_SALT_ROUNDS);
    const user = await prisma.user.create({
      data: {
        clinicId,
        name,
        email,
        passwordHash,
        role: parsed.data.role,
      },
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
    return fail('Erro ao criar usuário', 500);
  }
}
