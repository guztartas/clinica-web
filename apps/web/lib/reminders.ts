import { prisma } from '@quick-schedule/db';
import { getReminderQueue } from './queue';

const reminderOffsets = [
  { type: 'H24' as const, hours: 24 },
  { type: 'H6' as const, hours: 6 },
];

export async function scheduleAppointmentReminders(appointmentId: string) {
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: { clinic: true },
  });

  if (!appointment || appointment.deletedAt) {
    return;
  }

  if (appointment.status !== 'CONFIRMED') {
    return;
  }

  const queue = getReminderQueue();

  for (const offset of reminderOffsets) {
    const scheduledForUtc = new Date(
      appointment.startAtUtc.getTime() - offset.hours * 60 * 60 * 1000,
    );

    if (scheduledForUtc.getTime() <= Date.now()) {
      await prisma.reminderLog.create({
        data: {
          clinicId: appointment.clinicId,
          appointmentId: appointment.id,
          type: offset.type,
          scheduledForUtc,
          status: 'SKIPPED',
          error: 'Scheduled time already passed',
        },
      });
      continue;
    }

    const reminderLog = await prisma.reminderLog.create({
      data: {
        clinicId: appointment.clinicId,
        appointmentId: appointment.id,
        type: offset.type,
        scheduledForUtc,
        status: 'PENDING',
      },
    });

    const delay = scheduledForUtc.getTime() - Date.now();
    await queue.add(
      'reminder',
      { reminderLogId: reminderLog.id },
      { delay, jobId: reminderLog.id },
    );
  }
}

export async function cancelAppointmentReminders(
  appointmentId: string,
  reason: string,
) {
  const queue = getReminderQueue();
  const pendingLogs = await prisma.reminderLog.findMany({
    where: { appointmentId, status: 'PENDING' },
  });

  for (const log of pendingLogs) {
    try {
      await queue.remove(log.id);
    } catch (error) {
      console.warn('Failed to remove reminder job', log.id, error);
    }

    await prisma.reminderLog.update({
      where: { id: log.id },
      data: {
        status: 'SKIPPED',
        error: reason,
      },
    });
  }
}
