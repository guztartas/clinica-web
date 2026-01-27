import 'dotenv/config';
import { Worker } from 'bullmq';
import { prisma } from '@quick-schedule/db';
import {
  REMINDER_QUEUE_NAME,
  renderReminderTemplate,
  formatDateLocal,
  formatTimeLocal,
} from '@quick-schedule/shared';
import { buildManageUrl, createManageToken, getPublicLinkSecret } from '@quick-schedule/shared/public-link';
import { getWhatsAppProvider } from './providers';

const redisUrl = process.env.REDIS_URL;

if (!redisUrl) {
  throw new Error('REDIS_URL is not set');
}

const provider = getWhatsAppProvider();

const worker = new Worker(
  REMINDER_QUEUE_NAME,
  async (job) => {
    const reminderLogId = job.data?.reminderLogId as string | undefined;
    if (!reminderLogId) {
      return;
    }

    const reminderLog = await prisma.reminderLog.findUnique({
      where: { id: reminderLogId },
      include: {
        appointment: {
          include: {
            clinic: true,
            patient: true,
            service: true,
            professional: true,
          },
        },
      },
    });

    if (!reminderLog || reminderLog.status !== 'PENDING') {
      return;
    }

    const appointment = reminderLog.appointment;
    if (!appointment || appointment.deletedAt) {
      await prisma.reminderLog.update({
        where: { id: reminderLogId },
        data: { status: 'SKIPPED', error: 'Appointment missing or deleted' },
      });
      return;
    }

    if (appointment.status !== 'CONFIRMED') {
      await prisma.reminderLog.update({
        where: { id: reminderLogId },
        data: { status: 'SKIPPED', error: 'Appointment not confirmed' },
      });
      return;
    }

    const settings = await prisma.reminderSettings.findUnique({
      where: { clinicId: appointment.clinicId },
    });

    if (!settings || !settings.enabledWhatsapp) {
      await prisma.reminderLog.update({
        where: { id: reminderLogId },
        data: { status: 'SKIPPED', error: 'WhatsApp reminders disabled' },
      });
      return;
    }

    const consent = await prisma.patientConsent.findUnique({
      where: { patientId: appointment.patientId },
    });

    if (settings.requireOptIn && !consent?.whatsappOptIn) {
      await prisma.reminderLog.update({
        where: { id: reminderLogId },
        data: { status: 'SKIPPED', error: 'Patient opt-in required' },
      });
      return;
    }

    const timezone = appointment.clinic.timezone;
    const dateLocal = formatDateLocal(appointment.startAtUtc, timezone);
    const timeLocal = formatTimeLocal(appointment.startAtUtc, timezone);

    const template = reminderLog.type === 'H24' ? settings.templateH24 : settings.templateH6;
    const baseUrl = process.env.APP_BASE_URL || process.env.NEXTAUTH_URL || '';
    const secret = getPublicLinkSecret();
    const token = createManageToken(
      {
        appointmentId: appointment.id,
        clinicSlug: appointment.clinic.slug,
        iat: Date.now(),
      },
      secret,
    );
    const manageUrl = baseUrl ? buildManageUrl(baseUrl, appointment.clinic.slug, token) : '';

    const message = renderReminderTemplate(template, {
      patientName: appointment.patient.name,
      serviceName: appointment.service.name,
      professionalName: appointment.professional.name,
      dateLocal,
      timeLocal,
      clinicName: appointment.clinic.name,
      manageUrl,
    });

    try {
      const isH24 = reminderLog.type === 'H24';
      const templateName = isH24
        ? process.env.WHATSAPP_TEMPLATE_NAME_H24
        : process.env.WHATSAPP_TEMPLATE_NAME_H6;
      const templateParams = isH24
        ? process.env.WHATSAPP_TEMPLATE_PARAMS_H24
        : process.env.WHATSAPP_TEMPLATE_PARAMS_H6;
      const templateLanguage = process.env.WHATSAPP_TEMPLATE_LANGUAGE || 'pt_BR';

      const vars = {
        patientName: appointment.patient.name,
        serviceName: appointment.service.name,
        professionalName: appointment.professional.name,
        dateLocal,
        timeLocal,
        clinicName: appointment.clinic.name,
        manageUrl,
      };

      let result: { id?: string } | undefined;

      if (templateName) {
        const order = templateParams
          ? templateParams
              .split(',')
              .map((item) => item.trim())
              .filter(Boolean)
          : isH24
            ? ['patientName', 'clinicName', 'dateLocal', 'timeLocal', 'professionalName', 'manageUrl']
            : ['patientName', 'clinicName', 'professionalName', 'timeLocal', 'manageUrl'];
        const parameters = order.map((key) => (vars as Record<string, string>)[key] ?? '');
        result = await provider.sendTemplate(
          appointment.patient.phone,
          templateName,
          templateLanguage,
          parameters,
        );
      } else {
        result = await provider.sendMessage(appointment.patient.phone, message);
      }
      await prisma.reminderLog.update({
        where: { id: reminderLogId },
        data: {
          status: 'SENT',
          sentAtUtc: new Date(),
          providerMessageId: result.id,
        },
      });
    } catch (error) {
      await prisma.reminderLog.update({
        where: { id: reminderLogId },
        data: {
          status: 'FAILED',
          error: error instanceof Error ? error.message : 'Unknown error',
        },
      });
    }
  },
  {
    connection: { url: redisUrl },
    concurrency: 5,
  },
);

worker.on('completed', (job) => {
  console.log(`Reminder job ${job.id} completed`);
});

worker.on('failed', (job, err) => {
  console.error(`Reminder job ${job?.id} failed`, err);
});

const shutdown = async () => {
  await worker.close();
  await prisma.$disconnect();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
