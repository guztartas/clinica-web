import { prisma } from '@quick-schedule/db';
import { requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';
import { cancelAppointmentReminders } from '@/lib/reminders';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const clinicId = await requireClinicId();
    const appointment = await prisma.appointment.findFirst({
      where: { id: (await params).id, clinicId, deletedAt: null },
    });

    if (!appointment) {
      return fail('Agendamento não encontrado', 404);
    }

    await prisma.appointment.update({
      where: { id: appointment.id },
      data: { status: 'NO_SHOW' },
    });

    await cancelAppointmentReminders(appointment.id, 'No-show');

    return ok({});
  } catch {
    return fail('Erro ao atualizar status', 500);
  }
}
