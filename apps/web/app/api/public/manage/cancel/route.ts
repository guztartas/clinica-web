import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import {
  CANCEL_CUTOFF_HOURS,
  CANCEL_CUTOFF_MS,
  publicCancelSchema,
} from '@quick-schedule/shared';
import { getPublicLinkSecret, verifyManageToken } from '@quick-schedule/shared/public-link';
import { fail, ok } from '@/lib/api-response';
import { cancelAppointmentReminders } from '@/lib/reminders';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const parsed = publicCancelSchema.safeParse(body);
  if (!parsed.success) {
    return fail('Dados inválidos', 400, parsed.error.flatten());
  }

  const secret = getPublicLinkSecret();
  const payload = verifyManageToken(parsed.data.token, secret);
  if (!payload) {
    return fail('Token inválido', 401);
  }

  const appointment = await prisma.appointment.findFirst({
    where: { id: payload.appointmentId, deletedAt: null },
    include: { clinic: true },
  });

  if (!appointment || appointment.clinic.slug !== payload.clinicSlug) {
    return fail('Agendamento não encontrado', 404);
  }

  if (appointment.status !== 'CONFIRMED') {
    return fail('Agendamento não está confirmado', 400);
  }

  const now = Date.now();
  if (appointment.startAtUtc.getTime() - now < CANCEL_CUTOFF_MS) {
    return fail(`Cancelamento permitido até ${CANCEL_CUTOFF_HOURS} horas antes do horário.`, 400);
  }

  await prisma.appointment.update({
    where: { id: appointment.id },
    data: { status: 'CANCELED' },
  });

  await cancelAppointmentReminders(appointment.id, 'Canceled by patient');

  return ok({});
}
