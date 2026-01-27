import { prisma } from '@quick-schedule/db';
import { startOfDay, endOfDay } from 'date-fns';
import { fromZonedTime, formatInTimeZone } from 'date-fns-tz';
import { requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';

export async function GET() {
  try {
    const clinicId = await requireClinicId();
    const clinic = await prisma.clinic.findUnique({ where: { id: clinicId } });
    const timezone = clinic?.timezone ?? 'UTC';

    const now = new Date();
    const startUtc = fromZonedTime(startOfDay(now), timezone);
    const endUtc = fromZonedTime(endOfDay(now), timezone);

    const appointments = await prisma.appointment.findMany({
      where: {
        clinicId,
        deletedAt: null,
        startAtUtc: { gte: startUtc, lte: endUtc },
      },
      include: { patient: true, professional: true, service: true },
      orderBy: { startAtUtc: 'asc' },
    });

    const totals = appointments.reduce(
      (acc, appointment) => {
        acc.today += 1;
        if (appointment.status === 'CONFIRMED') acc.confirmed += 1;
        if (appointment.status === 'CANCELED') acc.canceled += 1;
        if (appointment.status === 'NO_SHOW') acc.noShow += 1;
        return acc;
      },
      { today: 0, confirmed: 0, canceled: 0, noShow: 0 },
    );

    const upcoming = appointments
      .filter((appointment) => appointment.status === 'CONFIRMED')
      .slice(0, 5)
      .map((appointment) => ({
        id: appointment.id,
        patientName: appointment.patient.name,
        professionalName: appointment.professional.name,
        serviceName: appointment.service.name,
        startTime: formatInTimeZone(appointment.startAtUtc, timezone, 'HH:mm'),
      }));

    return ok({ totals, upcoming });
  } catch (error) {
    return fail('Não autorizado', 401);
  }
}
