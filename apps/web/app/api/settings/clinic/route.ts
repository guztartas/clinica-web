import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { clinicSettingsSchema } from '@quick-schedule/shared';
import { requireAdminSession, requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';

export async function GET() {
  try {
    const clinicId = await requireClinicId();
    const clinic = await prisma.clinic.findUnique({ where: { id: clinicId } });
    if (!clinic) {
      return fail('Clínica não encontrada', 404);
    }
    return ok({ clinic: { name: clinic.name, timezone: clinic.timezone } });
  } catch (error) {
    return fail('Não autorizado', 401);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireAdminSession();
    const clinicId = session.user.clinicId;
    const body = await request.json();
    const parsed = clinicSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return fail('Dados inválidos', 400, parsed.error.flatten());
    }

    await prisma.clinic.update({
      where: { id: clinicId },
      data: {
        name: parsed.data.name,
        timezone: parsed.data.timezone,
      },
    });

    return ok({});
  } catch (error) {
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return fail('Acesso negado', 403);
    }
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return fail('Não autorizado', 401);
    }
    return fail('Erro ao atualizar clínica', 500);
  }
}
