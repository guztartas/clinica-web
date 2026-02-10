import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { z } from 'zod';
import { parse } from 'date-fns';
import { fromZonedTime } from 'date-fns-tz';
import { requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';
import { cancelAppointmentReminders } from '@/lib/reminders';

const completeSchema = z.object({
  notes: z.string().optional().nullable(),
  followUp: z
    .object({
      dueAtUtc: z.string().min(1),
      notes: z.string().optional().nullable(),
    })
    .optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const clinicId = await requireClinicId();
    const body = await request.json();
    const parsed = completeSchema.safeParse(body);
    if (!parsed.success) {
      return fail('Dados inválidos', 400, parsed.error.flatten());
    }

    const appointment = await prisma.appointment.findFirst({
      where: { id: (await params).id, clinicId, deletedAt: null },
      include: { clinic: true },
    });

    if (!appointment) {
      return fail('Agendamento não encontrado', 404);
    }

    await prisma.appointment.update({
      where: { id: appointment.id },
      data: {
        status: 'COMPLETED',
        notes: parsed.data.notes ?? appointment.notes,
      },
    });

    await cancelAppointmentReminders(appointment.id, 'Completed');

    if (parsed.data.followUp?.dueAtUtc) {
      const parsedLocal = parse(parsed.data.followUp.dueAtUtc, "yyyy-MM-dd'T'HH:mm", new Date());
      const dueAtUtc = fromZonedTime(parsedLocal, appointment.clinic.timezone);
      await prisma.followUp.create({
        data: {
          clinicId,
          appointmentId: appointment.id,
          dueAtUtc,
          status: 'OPEN',
          notes: parsed.data.followUp.notes,
        },
      });
    }

    return ok({});
  } catch {
    return fail('Erro ao concluir atendimento', 500);
  }
}
