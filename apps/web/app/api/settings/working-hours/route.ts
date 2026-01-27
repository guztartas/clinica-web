import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { workingHoursSchema } from '@quick-schedule/shared';
import { requireAdminSession, requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';

export async function GET() {
  try {
    const clinicId = await requireClinicId();
    const hours = await prisma.workingHours.findMany({
      where: { clinicId, professionalId: null },
      orderBy: { weekday: 'asc' },
    });

    return ok({
      hours: hours.map((hour) => ({
        weekday: hour.weekday,
        startTime: hour.startTime,
        endTime: hour.endTime,
      })),
    });
  } catch (error) {
    return fail('Não autorizado', 401);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireAdminSession();
    const clinicId = session.user.clinicId;
    const body = await request.json();
    const parsed = workingHoursSchema.safeParse(body);
    if (!parsed.success) {
      return fail('Dados inválidos', 400, parsed.error.flatten());
    }

    await prisma.workingHours.deleteMany({
      where: { clinicId, professionalId: null },
    });

    if (parsed.data.hours.length > 0) {
      await prisma.workingHours.createMany({
        data: parsed.data.hours.map((hour) => ({
          clinicId,
          weekday: hour.weekday,
          startTime: hour.startTime,
          endTime: hour.endTime,
        })),
      });
    }

    return ok({});
  } catch (error) {
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return fail('Acesso negado', 403);
    }
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return fail('Não autorizado', 401);
    }
    return fail('Erro ao atualizar horários', 500);
  }
}
