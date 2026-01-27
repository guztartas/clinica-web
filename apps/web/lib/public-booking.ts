import { prisma } from '@quick-schedule/db';
import { addMinutes, parse } from 'date-fns';
import { formatInTimeZone, fromZonedTime, toZonedTime } from 'date-fns-tz';

type ClinicInfo = { id: string; timezone: string };
type ServiceInfo = { id: string; durationMinutes: number };

type ResolutionReason = 'HOLIDAY' | 'NO_PROFESSIONAL' | 'UNAVAILABLE';

export async function resolveProfessionalForSlot({
  clinic,
  service,
  startAtUtc,
  professionalId,
  ignoreAppointmentId,
}: {
  clinic: ClinicInfo;
  service: ServiceInfo;
  startAtUtc: Date;
  professionalId?: string;
  ignoreAppointmentId?: string;
}) {
  const localDate = formatInTimeZone(startAtUtc, clinic.timezone, 'yyyy-MM-dd');
  const weekday = toZonedTime(startAtUtc, clinic.timezone).getDay();

  const holiday = await prisma.holiday.findFirst({
    where: { clinicId: clinic.id, date: parse(localDate, 'yyyy-MM-dd', new Date()) },
  });

  if (holiday) {
    return { professional: null, reason: 'HOLIDAY' as ResolutionReason };
  }

  const professionals = professionalId
    ? await prisma.professional.findMany({
        where: {
          id: professionalId,
          clinicId: clinic.id,
          deletedAt: null,
          services: { some: { serviceId: service.id } },
        },
      })
    : await prisma.professional.findMany({
        where: {
          clinicId: clinic.id,
          deletedAt: null,
          services: { some: { serviceId: service.id } },
        },
      });

  if (!professionals.length) {
    return { professional: null, reason: 'NO_PROFESSIONAL' as ResolutionReason };
  }

  const workingHours = await prisma.workingHours.findMany({
    where: { clinicId: clinic.id, weekday },
  });

  const defaultHours = workingHours.filter((hour) => hour.professionalId === null);
  const endAtUtc = addMinutes(startAtUtc, service.durationMinutes);

  for (const professional of professionals) {
    const hours = workingHours.filter((hour) => hour.professionalId === professional.id);
    const intervals = hours.length ? hours : defaultHours;
    const withinHours = intervals.some((interval) => {
      const startLocal = parse(`${localDate} ${interval.startTime}`, 'yyyy-MM-dd HH:mm', new Date());
      const endLocal = parse(`${localDate} ${interval.endTime}`, 'yyyy-MM-dd HH:mm', new Date());
      const startUtc = fromZonedTime(startLocal, clinic.timezone);
      const endUtc = fromZonedTime(endLocal, clinic.timezone);
      return startAtUtc >= startUtc && endAtUtc <= endUtc;
    });

    if (!withinHours) continue;

    const conflict = await prisma.appointment.findFirst({
      where: {
        clinicId: clinic.id,
        professionalId: professional.id,
        deletedAt: null,
        status: { not: 'CANCELED' },
        startAtUtc: { lt: endAtUtc },
        endAtUtc: { gt: startAtUtc },
        ...(ignoreAppointmentId ? { id: { not: ignoreAppointmentId } } : {}),
      },
    });

    if (!conflict) {
      return { professional, reason: undefined };
    }
  }

  return { professional: null, reason: 'UNAVAILABLE' as ResolutionReason };
}
