import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { fail, ok } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get('slug');

  if (!slug) {
    return fail('Slug obrigatório', 400);
  }

  const clinic = await prisma.clinic.findUnique({ where: { slug } });
  if (!clinic) {
    return fail('Clínica não encontrada', 404);
  }

  const services = await prisma.service.findMany({
    where: { clinicId: clinic.id, deletedAt: null },
    include: { professionals: true },
    orderBy: { name: 'asc' },
  });
  const professionals = await prisma.professional.findMany({
    where: { clinicId: clinic.id, deletedAt: null },
    orderBy: { name: 'asc' },
  });

  const reminderSettings = await prisma.reminderSettings.findUnique({
    where: { clinicId: clinic.id },
  });

  return ok({
    clinic: { id: clinic.id, name: clinic.name, slug: clinic.slug, timezone: clinic.timezone },
    services: services.map((service) => ({
      id: service.id,
      name: service.name,
      durationMinutes: service.durationMinutes,
      professionalIds: service.professionals.map((link) => link.professionalId),
    })),
    professionals: professionals.map((professional) => ({
      id: professional.id,
      name: professional.name,
    })),
    reminderSettings: {
      enabledWhatsapp: reminderSettings?.enabledWhatsapp ?? false,
      requireOptIn: reminderSettings?.requireOptIn ?? false,
    },
  });
}
