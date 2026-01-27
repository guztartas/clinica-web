import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { publicRescheduleSchema } from '@quick-schedule/shared';
import { getPublicLinkSecret, verifyManageToken } from '@quick-schedule/shared/public-link';
import { addMinutes } from 'date-fns';
import { fail, ok } from '@/lib/api-response';
import { cancelAppointmentReminders, scheduleAppointmentReminders } from '@/lib/reminders';
import { resolveProfessionalForSlot } from '@/lib/public-booking';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const parsed = publicRescheduleSchema.safeParse(body);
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
    include: { clinic: true, service: true },
  });

  if (!appointment || appointment.clinic.slug !== payload.clinicSlug) {
    return fail('Agendamento não encontrado', 404);
  }

  if (appointment.status !== 'CONFIRMED') {
    return fail('Agendamento não está confirmado', 400);
  }

  const startAtUtc = new Date(parsed.data.startAtUtc);
  if (Number.isNaN(startAtUtc.getTime()) || startAtUtc.getTime() <= Date.now()) {
    return fail('Horário inválido', 400);
  }

  const resolved = await resolveProfessionalForSlot({
    clinic: appointment.clinic,
    service: appointment.service,
    startAtUtc,
    professionalId: parsed.data.professionalId ?? appointment.professionalId,
    ignoreAppointmentId: appointment.id,
  });

  if (!resolved.professional) {
    if (resolved.reason === 'HOLIDAY') {
      return fail('Data indisponível', 400);
    }
    if (resolved.reason === 'NO_PROFESSIONAL') {
      return fail('Profissional indisponível', 400);
    }
    return fail('Horário indisponível', 400);
  }

  const endAtUtc = addMinutes(startAtUtc, appointment.service.durationMinutes);

  await prisma.appointment.update({
    where: { id: appointment.id },
    data: {
      startAtUtc,
      endAtUtc,
      professionalId: resolved.professional.id,
      status: 'CONFIRMED',
    },
  });

  await cancelAppointmentReminders(appointment.id, 'Rescheduled by patient');
  await scheduleAppointmentReminders(appointment.id);

  return ok({});
}
