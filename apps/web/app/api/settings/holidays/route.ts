import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { holidaySchema } from '@quick-schedule/shared';
import { parse } from 'date-fns';
import { requireAdminSession, requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';

export async function GET() {
  try {
    const clinicId = await requireClinicId();
    const holidays = await prisma.holiday.findMany({
      where: { clinicId },
      orderBy: { date: 'asc' },
    });

    return ok({
      holidays: holidays.map((holiday) => ({
        id: holiday.id,
        date: holiday.date.toISOString().slice(0, 10),
        name: holiday.name,
      })),
    });
  } catch (error) {
    return fail('Não autorizado', 401);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAdminSession();
    const clinicId = session.user.clinicId;
    const body = await request.json();
    const parsed = holidaySchema.safeParse(body);
    if (!parsed.success) {
      return fail('Dados inválidos', 400, parsed.error.flatten());
    }

    const date = parse(parsed.data.date, 'yyyy-MM-dd', new Date());
    const holiday = await prisma.holiday.create({
      data: {
        clinicId,
        date,
        name: parsed.data.name,
      },
    });

    return ok(holiday);
  } catch (error) {
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return fail('Acesso negado', 403);
    }
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return fail('Não autorizado', 401);
    }
    return fail('Erro ao criar feriado', 500);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await requireAdminSession();
    const clinicId = session.user.clinicId;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return fail('ID obrigatório', 400);
    }

    await prisma.holiday.deleteMany({
      where: { id, clinicId },
    });

    return ok({});
  } catch (error) {
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return fail('Acesso negado', 403);
    }
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return fail('Não autorizado', 401);
    }
    return fail('Erro ao remover feriado', 500);
  }
}
