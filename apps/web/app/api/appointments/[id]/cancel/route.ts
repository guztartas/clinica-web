import { prisma } from '@quick-schedule/db';
import { requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';
import { cancelAppointmentReminders } from '@/lib/reminders';

export async function POST(
  request: Request,
  { params }: { params: { id: string } },
) {
  try {
    const clinicId = await requireClinicId();
    const appointment = await prisma.appointment.findFirst({
      where: { id: params.id, clinicId, deletedAt: null },
    });

    if (!appointment) {
      return fail('Agendamento não encontrado', 404);
    }

    await prisma.appointment.update({
      where: { id: appointment.id },
      data: { status: 'CANCELED' },
    });

    await cancelAppointmentReminders(appointment.id, 'Canceled');

    return ok({});
  } catch (error) {
    return fail('Erro ao cancelar agendamento', 500);
  }
}
