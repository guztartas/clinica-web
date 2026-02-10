import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { professionalSchema } from '@quick-schedule/shared';
import { requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const clinicId = await requireClinicId();
    const body = await request.json();
    const parsed = professionalSchema.safeParse(body);
    if (!parsed.success) {
      return fail('Dados inválidos', 400, parsed.error.flatten());
    }

    const professional = await prisma.professional.findFirst({
      where: { id: (await params).id, clinicId, deletedAt: null },
    });

    if (!professional) {
      return fail('Profissional não encontrado', 404);
    }

    await prisma.professional.update({
      where: { id: professional.id },
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone,
      },
    });

    if (parsed.data.serviceIds) {
      const validServices = await prisma.service.findMany({
        where: { clinicId, deletedAt: null, id: { in: parsed.data.serviceIds } },
        select: { id: true },
      });

      await prisma.professionalService.deleteMany({
        where: { professionalId: professional.id },
      });

      if (validServices.length) {
        await prisma.professionalService.createMany({
          data: validServices.map((service) => ({
            professionalId: professional.id,
            serviceId: service.id,
          })),
        });
      }
    }

    const updated = await prisma.professional.findUnique({
      where: { id: professional.id },
      include: { services: true },
    });

    return ok({
      id: updated?.id ?? professional.id,
      name: updated?.name ?? professional.name,
      email: updated?.email ?? professional.email,
      phone: updated?.phone ?? professional.phone,
      serviceIds: updated?.services.map((link) => link.serviceId) ?? [],
    });
  } catch {
    return fail('Erro ao atualizar profissional', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const clinicId = await requireClinicId();
    const result = await prisma.professional.updateMany({
      where: { id: (await params).id, clinicId, deletedAt: null },
      data: { deletedAt: new Date() },
    });

    if (result.count === 0) {
      return fail('Profissional não encontrado', 404);
    }

    return ok({});
  } catch {
    return fail('Erro ao remover profissional', 500);
  }
}
