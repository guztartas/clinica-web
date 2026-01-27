import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import {
  CANCEL_CUTOFF_HOURS,
  CANCEL_CUTOFF_MS,
  formatDateLocal,
  formatTimeLocal,
  publicManageQuerySchema,
} from '@quick-schedule/shared';
import { getPublicLinkSecret, verifyManageToken } from '@quick-schedule/shared/public-link';
import { formatInTimeZone } from 'date-fns-tz';
import { fail, ok } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const parsed = publicManageQuerySchema.safeParse({
    token: searchParams.get('token') ?? '',
  });

  if (!parsed.success) {
    return fail('Parâmetros inválidos', 400, parsed.error.flatten());
  }

  const secret = getPublicLinkSecret();
  const payload = verifyManageToken(parsed.data.token, secret);
  if (!payload) {
    return fail('Token inválido', 401);
  }

  const appointment = await prisma.appointment.findFirst({
    where: { id: payload.appointmentId, deletedAt: null },
    include: { clinic: true, service: true, professional: true, patient: true },
  });

  if (!appointment || appointment.clinic.slug !== payload.clinicSlug) {
    return fail('Agendamento não encontrado', 404);
  }

  const now = new Date();
  const canCancel =
    appointment.status === 'CONFIRMED' &&
    appointment.startAtUtc.getTime() - now.getTime() >= CANCEL_CUTOFF_MS;
  const canReschedule =
    appointment.status === 'CONFIRMED' && appointment.startAtUtc.getTime() > now.getTime();
  const dateLocalIso = formatInTimeZone(
    appointment.startAtUtc,
    appointment.clinic.timezone,
    'yyyy-MM-dd',
  );

  return ok({
    clinic: {
      name: appointment.clinic.name,
      slug: appointment.clinic.slug,
      timezone: appointment.clinic.timezone,
    },
    appointment: {
      id: appointment.id,
      status: appointment.status,
      serviceId: appointment.serviceId,
      professionalId: appointment.professionalId,
      serviceName: appointment.service.name,
      professionalName: appointment.professional.name,
      patientName: appointment.patient.name,
      startAtUtc: appointment.startAtUtc.toISOString(),
      dateLocal: formatDateLocal(appointment.startAtUtc, appointment.clinic.timezone),
      timeLocal: formatTimeLocal(appointment.startAtUtc, appointment.clinic.timezone),
      dateLocalIso,
    },
    rules: {
      canCancel,
      canReschedule,
      cancelCutoffHours: CANCEL_CUTOFF_HOURS,
    },
  });
}
