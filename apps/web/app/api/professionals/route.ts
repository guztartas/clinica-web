import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { professionalSchema } from '@quick-schedule/shared';
import { requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';

export async function GET() {
  try {
    const clinicId = await requireClinicId();
    const professionals = await prisma.professional.findMany({
      where: { clinicId, deletedAt: null },
      include: { services: true },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = professionals.map((professional) => ({
      id: professional.id,
      name: professional.name,
      email: professional.email,
      phone: professional.phone,
      serviceIds: professional.services.map((link) => link.serviceId),
    }));

    return ok({ professionals: formatted });
  } catch (error) {
    return fail('Não autorizado', 401);
  }
}

export async function POST(request: NextRequest) {
  try {
    const clinicId = await requireClinicId();
    const body = await request.json();
    const parsed = professionalSchema.safeParse(body);
    if (!parsed.success) {
      return fail('Dados inválidos', 400, parsed.error.flatten());
    }

    const serviceIds = parsed.data.serviceIds ?? [];
    const validServices = await prisma.service.findMany({
      where: { clinicId, deletedAt: null, id: { in: serviceIds } },
      select: { id: true },
    });

    const professional = await prisma.professional.create({
      data: {
        clinicId,
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone,
        ...(validServices.length
          ? {
              services: {
                createMany: {
                  data: validServices.map((service) => ({ serviceId: service.id })),
                },
              },
            }
          : {}),
      },
    });

    return ok(professional);
  } catch (error) {
    return fail('Erro ao criar profissional', 500);
  }
}
