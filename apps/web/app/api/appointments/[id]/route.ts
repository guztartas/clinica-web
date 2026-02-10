import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { z } from 'zod';
import { addMinutes } from 'date-fns';
import { requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';
import { cancelAppointmentReminders, scheduleAppointmentReminders } from '@/lib/reminders';

const updateSchema = z.object({
  patientId: z.string().optional(),
  professionalId: z.string().optional(),
  serviceId: z.string().optional(),
  startAtUtc: z.string().optional(),
  notes: z.string().optional().nullable(),
  status: z.enum(['CONFIRMED', 'CANCELED', 'NO_SHOW', 'COMPLETED']).optional(),
});

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const clinicId = await requireClinicId();
    const body = await request.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return fail('Dados inválidos', 400, parsed.error.flatten());
    }

    const appointment = await prisma.appointment.findFirst({
      where: { id: (await params).id, clinicId, deletedAt: null },
    });

    if (!appointment) {
      return fail('Agendamento não encontrado', 404);
    }

    const nextServiceId = parsed.data.serviceId ?? appointment.serviceId;
    const nextProfessionalId = parsed.data.professionalId ?? appointment.professionalId;
    const service = await prisma.service.findFirst({
      where: { id: nextServiceId, clinicId, deletedAt: null },
    });

    if (!service) {
      return fail('Serviço inválido', 400);
    }

    if (parsed.data.patientId) {
      const patient = await prisma.patient.findFirst({
        where: { id: parsed.data.patientId, clinicId, deletedAt: null },
      });
      if (!patient) {
        return fail('Paciente inválido', 400);
      }
    }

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
          serviceId: nextServiceId,
        },
      },
    });

    if (!allowed) {
      return fail('Profissional não atende este serviço', 400);
    }

    const nextStartAtUtc = parsed.data.startAtUtc
      ? new Date(parsed.data.startAtUtc)
      : appointment.startAtUtc;

    if (Number.isNaN(nextStartAtUtc.getTime())) {
      return fail('Data inválida', 400);
    }

    const endAtUtc = addMinutes(nextStartAtUtc, service.durationMinutes);

    const nextStatus = parsed.data.status ?? appointment.status;
    const rescheduled = nextStartAtUtc.getTime() !== appointment.startAtUtc.getTime();
    const statusChangedToConfirmed =
      appointment.status !== 'CONFIRMED' && nextStatus === 'CONFIRMED';

    await prisma.appointment.update({
      where: { id: appointment.id },
      data: {
        patientId: parsed.data.patientId ?? appointment.patientId,
        professionalId: nextProfessionalId,
        serviceId: nextServiceId,
        startAtUtc: nextStartAtUtc,
        endAtUtc,
        notes: parsed.data.notes ?? appointment.notes,
        status: nextStatus,
      },
    });

    if (rescheduled) {
      await cancelAppointmentReminders(appointment.id, 'Rescheduled');
    }

    if (nextStatus === 'CANCELED') {
      await cancelAppointmentReminders(appointment.id, 'Canceled');
    }

    if ((rescheduled && nextStatus === 'CONFIRMED') || statusChangedToConfirmed) {
      await scheduleAppointmentReminders(appointment.id);
    }

    return ok({});
  } catch {
    return fail('Erro ao atualizar agendamento', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const clinicId = await requireClinicId();
    const result = await prisma.appointment.updateMany({
      where: { id: (await params).id, clinicId, deletedAt: null },
      data: { deletedAt: new Date() },
    });

    if (result.count === 0) {
      return fail('Agendamento não encontrado', 404);
    }

    await cancelAppointmentReminders((await params).id, 'Deleted');

    return ok({});
  } catch {
    return fail('Erro ao remover agendamento', 500);
  }
}
