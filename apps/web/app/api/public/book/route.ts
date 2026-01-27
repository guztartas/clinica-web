import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { bookingSchema } from '@quick-schedule/shared';
import { addMinutes } from 'date-fns';
import { fail, ok } from '@/lib/api-response';
import { scheduleAppointmentReminders } from '@/lib/reminders';
import { resolveProfessionalForSlot } from '@/lib/public-booking';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const parsed = bookingSchema.safeParse(body);
  if (!parsed.success) {
    return fail('Dados inválidos', 400, parsed.error.flatten());
  }

  const clinic = await prisma.clinic.findUnique({
    where: { slug: parsed.data.clinicSlug },
  });

  if (!clinic) {
    return fail('Clínica não encontrada', 404);
  }

  const reminderSettings = await prisma.reminderSettings.findUnique({
    where: { clinicId: clinic.id },
  });

  if (reminderSettings?.enabledWhatsapp && reminderSettings.requireOptIn && !parsed.data.whatsappOptIn) {
    return fail('Consentimento obrigatório para WhatsApp', 400);
  }

  const service = await prisma.service.findFirst({
    where: { id: parsed.data.serviceId, clinicId: clinic.id, deletedAt: null },
  });

  if (!service) {
    return fail('Serviço não encontrado', 404);
  }

  const startAtUtc = new Date(parsed.data.startAtUtc);
  if (Number.isNaN(startAtUtc.getTime())) {
    return fail('Horário inválido', 400);
  }
  const endAtUtc = addMinutes(startAtUtc, service.durationMinutes);
  const resolved = await resolveProfessionalForSlot({
    clinic,
    service,
    startAtUtc,
    professionalId: parsed.data.professionalId,
  });

  if (!resolved.professional) {
    if (resolved.reason === 'HOLIDAY') {
      return fail('Data indisponível', 400);
    }
    if (resolved.reason === 'NO_PROFESSIONAL') {
      return fail('Profissional indisponível', 400);
    }
    return fail('Horário indisponível', 400);
  }

  const orConditions: Array<{ document?: string; phone?: string; email?: string }> = [
    { document: parsed.data.patientDocument },
    { phone: parsed.data.patientPhone },
  ];

  if (parsed.data.patientEmail) {
    orConditions.push({ email: parsed.data.patientEmail });
  }

  const existingPatient = await prisma.patient.findFirst({
    where: {
      clinicId: clinic.id,
      deletedAt: null,
      OR: orConditions,
    },
  });

  if (existingPatient?.document && existingPatient.document !== parsed.data.patientDocument) {
    return fail('Documento não confere com paciente existente', 409);
  }

  const patient = existingPatient
    ? await prisma.patient.update({
        where: { id: existingPatient.id },
        data: {
          name: parsed.data.patientName,
          phone: parsed.data.patientPhone,
          email: parsed.data.patientEmail ?? existingPatient.email,
          document: parsed.data.patientDocument,
        },
      })
    : await prisma.patient.create({
        data: {
          clinicId: clinic.id,
          name: parsed.data.patientName,
          phone: parsed.data.patientPhone,
          email: parsed.data.patientEmail,
          document: parsed.data.patientDocument,
        },
      });

  await prisma.patientConsent.upsert({
    where: { patientId: patient.id },
    update: { whatsappOptIn: parsed.data.whatsappOptIn },
    create: {
      clinicId: clinic.id,
      patientId: patient.id,
      whatsappOptIn: parsed.data.whatsappOptIn,
    },
  });

  const appointment = await prisma.appointment.create({
    data: {
      clinicId: clinic.id,
      patientId: patient.id,
      professionalId: resolved.professional.id,
      serviceId: service.id,
      startAtUtc,
      endAtUtc,
      status: 'CONFIRMED',
    },
  });

  await scheduleAppointmentReminders(appointment.id);

  return ok({ appointmentId: appointment.id });
}
