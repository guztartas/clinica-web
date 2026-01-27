import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { appointmentCreateSchema } from '@quick-schedule/shared';
import { addMinutes, endOfDay, startOfDay, startOfWeek, endOfWeek, parse } from 'date-fns';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';
import { scheduleAppointmentReminders } from '@/lib/reminders';

export async function GET(request: NextRequest) {
  try {
    const clinicId = await requireClinicId();
    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date');
    const view = searchParams.get('view') || 'day';

    if (!date) {
      return fail('Data obrigatória', 400);
    }

    const clinic = await prisma.clinic.findUnique({ where: { id: clinicId } });
    const timezone = clinic?.timezone ?? 'UTC';

    const parsedDate = parse(date, 'yyyy-MM-dd', new Date());
    const rangeStartLocal = view === 'week' ? startOfWeek(parsedDate) : startOfDay(parsedDate);
    const rangeEndLocal = view === 'week' ? endOfWeek(parsedDate) : endOfDay(parsedDate);

    const rangeStartUtc = fromZonedTime(rangeStartLocal, timezone);
    const rangeEndUtc = fromZonedTime(rangeEndLocal, timezone);

    const appointments = await prisma.appointment.findMany({
      where: {
        clinicId,
        deletedAt: null,
        startAtUtc: {
          gte: rangeStartUtc,
          lte: rangeEndUtc,
        },
      },
      include: {
        patient: true,
        professional: true,
        service: true,
      },
      orderBy: { startAtUtc: 'asc' },
    });

    const formatted = appointments.map((appointment) => ({
      id: appointment.id,
      patientId: appointment.patientId,
      professionalId: appointment.professionalId,
      serviceId: appointment.serviceId,
      patientName: appointment.patient.name,
      professionalName: appointment.professional.name,
      serviceName: appointment.service.name,
      startLocal: formatInTimeZone(appointment.startAtUtc, timezone, 'HH:mm'),
      dateLocal: formatInTimeZone(appointment.startAtUtc, timezone, 'yyyy-MM-dd'),
      status: appointment.status,
      notes: appointment.notes,
      startAtUtc: appointment.startAtUtc.toISOString(),
    }));

    return ok({ appointments: formatted });
  } catch (error) {
    return fail('Não autorizado', 401);
  }
}

export async function POST(request: NextRequest) {
  try {
    const clinicId = await requireClinicId();
    const body = await request.json();
    const parsed = appointmentCreateSchema.safeParse(body);
    if (!parsed.success) {
      return fail('Dados inválidos', 400, parsed.error.flatten());
    }

    const service = await prisma.service.findFirst({
      where: { id: parsed.data.serviceId, clinicId, deletedAt: null },
    });
    const patient = await prisma.patient.findFirst({
      where: { id: parsed.data.patientId, clinicId, deletedAt: null },
    });
    const professional = await prisma.professional.findFirst({
      where: { id: parsed.data.professionalId, clinicId, deletedAt: null },
    });

    if (!service || !patient || !professional) {
      return fail('Relacionamentos inválidos', 400);
    }

    const allowed = await prisma.professionalService.findUnique({
      where: {
        professionalId_serviceId: {
          professionalId: professional.id,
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

    const appointment = await prisma.appointment.create({
      data: {
        clinicId,
        patientId: patient.id,
        professionalId: professional.id,
        serviceId: service.id,
        startAtUtc,
        endAtUtc,
        status: 'CONFIRMED',
        notes: parsed.data.notes,
      },
    });

    await scheduleAppointmentReminders(appointment.id);

    return ok(appointment);
  } catch (error) {
    return fail('Erro ao criar agendamento', 500);
  }
}
