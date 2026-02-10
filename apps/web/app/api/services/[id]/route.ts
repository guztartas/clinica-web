import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { serviceSchema } from '@quick-schedule/shared';
import { requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const clinicId = await requireClinicId();
    const body = await request.json();
    const parsed = serviceSchema.safeParse(body);
    if (!parsed.success) {
      return fail('Dados inválidos', 400, parsed.error.flatten());
    }

    const service = await prisma.service.findFirst({
      where: { id: (await params).id, clinicId, deletedAt: null },
    });

    if (!service) {
      return fail('Serviço não encontrado', 404);
    }

    const professionalIds = parsed.data.professionalIds ?? [];
    const validProfessionals = await prisma.professional.findMany({
      where: { clinicId, deletedAt: null, id: { in: professionalIds } },
      select: { id: true },
    });

    await prisma.professionalService.deleteMany({ where: { serviceId: service.id } });

    await prisma.service.update({
      where: { id: service.id },
      data: {
        name: parsed.data.name,
        durationMinutes: parsed.data.durationMinutes,
        priceCents: parsed.data.priceCents,
        ...(validProfessionals.length
          ? {
              professionals: {
                createMany: {
                  data: validProfessionals.map((professional) => ({
                    professionalId: professional.id,
                  })),
                },
              },
            }
          : {}),
      },
    });

    return ok({});
  } catch {
    return fail('Erro ao atualizar serviço', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const clinicId = await requireClinicId();
    const result = await prisma.service.updateMany({
      where: { id: (await params).id, clinicId, deletedAt: null },
      data: { deletedAt: new Date() },
    });

    if (result.count === 0) {
      return fail('Serviço não encontrado', 404);
    }

    return ok({});
  } catch {
    return fail('Erro ao remover serviço', 500);
  }
}
