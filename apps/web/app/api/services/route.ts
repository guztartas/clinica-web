import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { serviceSchema } from '@quick-schedule/shared';
import { requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';

export async function GET() {
  try {
    const clinicId = await requireClinicId();
    const services = await prisma.service.findMany({
      where: { clinicId, deletedAt: null },
      include: { professionals: true },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = services.map((service) => ({
      id: service.id,
      name: service.name,
      durationMinutes: service.durationMinutes,
      priceCents: service.priceCents,
      professionalIds: service.professionals.map((link) => link.professionalId),
    }));

    return ok({ services: formatted });
  } catch (error) {
    return fail('Não autorizado', 401);
  }
}

export async function POST(request: NextRequest) {
  try {
    const clinicId = await requireClinicId();
    const body = await request.json();
    const parsed = serviceSchema.safeParse(body);
    if (!parsed.success) {
      return fail('Dados inválidos', 400, parsed.error.flatten());
    }

    const professionalIds = parsed.data.professionalIds ?? [];
    const validProfessionals = await prisma.professional.findMany({
      where: { clinicId, deletedAt: null, id: { in: professionalIds } },
      select: { id: true },
    });

    const service = await prisma.service.create({
      data: {
        clinicId,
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

    return ok(service);
  } catch (error) {
    return fail('Erro ao criar serviço', 500);
  }
}
