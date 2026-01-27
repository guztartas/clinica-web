import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { availabilityQuerySchema } from '@quick-schedule/shared';
import { addMinutes, parse } from 'date-fns';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { fail, ok } from '@/lib/api-response';

type WorkingInterval = {
  startTime: string;
  endTime: string;
};

function parseLocal(date: string, time: string) {
  return parse(`${date} ${time}`, 'yyyy-MM-dd HH:mm', new Date());
}

function overlaps(
  startA: Date,
  endA: Date,
  startB: Date,
  endB: Date,
) {
  return startA < endB && endA > startB;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const professionalId = searchParams.get('professionalId');
  const raw = {
    clinicSlug: searchParams.get('clinicSlug') ?? '',
    serviceId: searchParams.get('serviceId') ?? '',
    professionalId: professionalId ? professionalId : undefined,
    date: searchParams.get('date') ?? '',
  };

  const parsed = availabilityQuerySchema.safeParse(raw);
  if (!parsed.success) {
    return fail('Parâmetros inválidos', 400, parsed.error.flatten());
  }

  const clinic = await prisma.clinic.findUnique({
    where: { slug: parsed.data.clinicSlug },
  });

  if (!clinic) {
    return fail('Clínica não encontrada', 404);
  }

  const service = await prisma.service.findFirst({
    where: { id: parsed.data.serviceId, clinicId: clinic.id, deletedAt: null },
  });

  if (!service) {
    return fail('Serviço não encontrado', 404);
  }

  const holiday = await prisma.holiday.findFirst({
    where: {
      clinicId: clinic.id,
      date: parse(parsed.data.date, 'yyyy-MM-dd', new Date()),
    },
  });

  if (holiday) {
    return ok({ slots: [] });
  }

  const weekday = parse(parsed.data.date, 'yyyy-MM-dd', new Date()).getDay();

  const workingHours = await prisma.workingHours.findMany({
    where: { clinicId: clinic.id, weekday },
  });

  const defaultHours = workingHours
    .filter((hour) => hour.professionalId === null)
    .map((hour) => ({ startTime: hour.startTime, endTime: hour.endTime }));

  const professionals = parsed.data.professionalId
    ? await prisma.professional.findMany({
        where: {
          id: parsed.data.professionalId,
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
    return ok({ slots: [] });
  }

  const rangeStartUtc = fromZonedTime(
    parseLocal(parsed.data.date, '00:00'),
    clinic.timezone,
  );
  const rangeEndUtc = fromZonedTime(
    parseLocal(parsed.data.date, '23:59'),
    clinic.timezone,
  );

  const appointments = await prisma.appointment.findMany({
    where: {
      clinicId: clinic.id,
      deletedAt: null,
      status: { not: 'CANCELED' },
      startAtUtc: { gte: rangeStartUtc, lte: rangeEndUtc },
      ...(parsed.data.professionalId ? { professionalId: parsed.data.professionalId } : {}),
    },
  });

  const appointmentsByProfessional = new Map<string, { startAtUtc: Date; endAtUtc: Date }[]>();
  for (const appointment of appointments) {
    const existing = appointmentsByProfessional.get(appointment.professionalId) ?? [];
    existing.push({ startAtUtc: appointment.startAtUtc, endAtUtc: appointment.endAtUtc });
    appointmentsByProfessional.set(appointment.professionalId, existing);
  }

  const professionalHours = new Map<string, WorkingInterval[]>();

  for (const professional of professionals) {
    const customHours = workingHours
      .filter((hour) => hour.professionalId === professional?.id)
      .map((hour) => ({ startTime: hour.startTime, endTime: hour.endTime }));
    professionalHours.set(professional!.id, customHours.length ? customHours : defaultHours);
  }

  const baseIntervals = parsed.data.professionalId
    ? professionalHours.get(parsed.data.professionalId) ?? []
    : defaultHours.length
      ? defaultHours
      : Array.from(professionalHours.values()).flat();

  const slots: { startLocal: string; startAtUtc: string }[] = [];
  const seen = new Set<string>();

  for (const interval of baseIntervals) {
    let cursor = parseLocal(parsed.data.date, interval.startTime);
    const end = parseLocal(parsed.data.date, interval.endTime);

    while (addMinutes(cursor, service.durationMinutes) <= end) {
      const slotStartUtc = fromZonedTime(cursor, clinic.timezone);
      const slotEndUtc = addMinutes(slotStartUtc, service.durationMinutes);

      const available = professionals.some((professional) => {
        const intervals = professionalHours.get(professional!.id) ?? [];
        const withinHours = intervals.some((hours) => {
          const startLocal = parseLocal(parsed.data.date, hours.startTime);
          const endLocal = parseLocal(parsed.data.date, hours.endTime);
          return cursor >= startLocal && addMinutes(cursor, service.durationMinutes) <= endLocal;
        });

        if (!withinHours) {
          return false;
        }

        const existing = appointmentsByProfessional.get(professional!.id) ?? [];
        return !existing.some((appt) => overlaps(slotStartUtc, slotEndUtc, appt.startAtUtc, appt.endAtUtc));
      });

      if (available) {
        const startAtUtcIso = slotStartUtc.toISOString();
        if (!seen.has(startAtUtcIso)) {
          seen.add(startAtUtcIso);
          slots.push({
            startLocal: formatInTimeZone(slotStartUtc, clinic.timezone, 'HH:mm'),
            startAtUtc: startAtUtcIso,
          });
        }
      }

      cursor = addMinutes(cursor, service.durationMinutes);
    }
  }

  slots.sort((a, b) => a.startAtUtc.localeCompare(b.startAtUtc));
  return ok({ slots });
}
