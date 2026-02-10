import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { appointmentRescheduleSchema } from '@quick-schedule/shared';
import { addMinutes } from 'date-fns';
import { requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';
import { cancelAppointmentReminders, scheduleAppointmentReminders } from '@/lib/reminders';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const clinicId = await requireClinicId();
    const body = await request.json();
    const parsed = appointmentRescheduleSchema.safeParse(body);
    if (!parsed.success) {
      return fail('Dados inválidos', 400, parsed.error.flatten());
    }

    const appointment = await prisma.appointment.findFirst({
      where: { id: (await params).id, clinicId, deletedAt: null },
    });

    if (!appointment) {
      return fail('Agendamento não encontrado', 404);
    }

    const service = await prisma.service.findFirst({
      where: { id: appointment.serviceId, clinicId, deletedAt: null },
    });

    if (!service) {
      return fail('Serviço não encontrado', 404);
    }

    const nextProfessionalId = parsed.data.professionalId ?? appointment.professionalId;
    const professional = await prisma.professional.findFirst({
      where: { id: nextProfessionalId, clinicId, deletedAt: null },
    });
    if (!professional) {
      return fail('Profissional inválido', 400);
    }

    const allowed = await prisma.professionalService.findUnique({
      where: {
        professionalId_serviceId: {
          professionalId: nextProfessionalId,
          serviceId: service.id,
        },
      },
    });

    if (!allowed) {
      return fail('Profissional não atende este serviço', 400);
    }

    const startAtUtc = new Date(parsed.data.startAtUtc);
    if (Number.isNaN(startAtUtc.getTime())) {
      return fail('Data inválida', 400);
    }
    const endAtUtc = addMinutes(startAtUtc, service.durationMinutes);

    await prisma.appointment.update({
      where: { id: appointment.id },
      data: {
        startAtUtc,
        endAtUtc,
        professionalId: nextProfessionalId,
        status: 'CONFIRMED',
      },
    });

    await cancelAppointmentReminders(appointment.id, 'Rescheduled');
    await scheduleAppointmentReminders(appointment.id);

    return ok({});
  } catch {
    return fail('Erro ao reagendar', 500);
  }
}
