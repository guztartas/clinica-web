import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { reminderSettingsSchema } from '@quick-schedule/shared';
import { requireAdminSession, requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';

const defaultTemplates = {
  templateH24:
    'Oi {{patientName}}! Lembrete: sua consulta na {{clinicName}} é em {{dateLocal}} às {{timeLocal}} com {{professionalName}}. Gerencie: {{manageUrl}}',
  templateH6:
    'Até logo {{patientName}}! Sua consulta na {{clinicName}} com {{professionalName}} acontece hoje às {{timeLocal}}. Gerencie: {{manageUrl}}',
};

export async function GET() {
  try {
    const clinicId = await requireClinicId();
    const settings = await prisma.reminderSettings.upsert({
      where: { clinicId },
      update: {},
      create: {
        clinicId,
        enabledWhatsapp: true,
        enabledEmail: false,
        requireOptIn: true,
        ...defaultTemplates,
      },
    });

    return ok({
      settings: {
        enabledWhatsapp: settings.enabledWhatsapp,
        enabledEmail: settings.enabledEmail,
        requireOptIn: settings.requireOptIn,
        templateH24: settings.templateH24,
        templateH6: settings.templateH6,
      },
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
    const parsed = reminderSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return fail('Dados inválidos', 400, parsed.error.flatten());
    }

    await prisma.reminderSettings.upsert({
      where: { clinicId },
      update: {
        enabledWhatsapp: parsed.data.enabledWhatsapp,
        enabledEmail: parsed.data.enabledEmail,
        requireOptIn: parsed.data.requireOptIn,
        templateH24: parsed.data.templateH24,
        templateH6: parsed.data.templateH6,
      },
      create: {
        clinicId,
        enabledWhatsapp: parsed.data.enabledWhatsapp,
        enabledEmail: parsed.data.enabledEmail,
        requireOptIn: parsed.data.requireOptIn,
        templateH24: parsed.data.templateH24,
        templateH6: parsed.data.templateH6,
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
    return fail('Erro ao atualizar lembretes', 500);
  }
}
