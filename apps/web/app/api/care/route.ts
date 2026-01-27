import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { parse, startOfDay, endOfDay } from 'date-fns';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  try {
    const clinicId = await requireClinicId();
    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date');

    if (!date) {
      return fail('Data obrigatória', 400);
    }

    const clinic = await prisma.clinic.findUnique({ where: { id: clinicId } });
    const timezone = clinic?.timezone ?? 'UTC';

    const parsedDate = parse(date, 'yyyy-MM-dd', new Date());
    const rangeStartUtc = fromZonedTime(startOfDay(parsedDate), timezone);
    const rangeEndUtc = fromZonedTime(endOfDay(parsedDate), timezone);

    const appointments = await prisma.appointment.findMany({
      where: {
        clinicId,
        deletedAt: null,
        status: 'CONFIRMED',
        startAtUtc: { gte: rangeStartUtc, lte: rangeEndUtc },
      },
      include: { patient: true, professional: true, service: true },
      orderBy: { startAtUtc: 'asc' },
    });

    const formatted = appointments.map((appointment) => ({
      id: appointment.id,
      patientName: appointment.patient.name,
      professionalName: appointment.professional.name,
      serviceName: appointment.service.name,
      startLocal: formatInTimeZone(appointment.startAtUtc, timezone, 'HH:mm'),
      status: appointment.status,
      notes: appointment.notes,
    }));

    return ok({ appointments: formatted });
  } catch (error) {
    return fail('Não autorizado', 401);
  }
}
