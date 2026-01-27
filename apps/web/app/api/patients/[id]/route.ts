import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { patientSchema } from '@quick-schedule/shared';
import { formatInTimeZone } from 'date-fns-tz';
import { requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const clinicId = await requireClinicId();
    const patient = await prisma.patient.findFirst({
      where: { id: params.id, clinicId, deletedAt: null },
    });

    if (!patient) {
      return fail('Paciente não encontrado', 404);
    }

    const clinic = await prisma.clinic.findUnique({ where: { id: clinicId } });
    const timezone = clinic?.timezone ?? 'UTC';

    const appointments = await prisma.appointment.findMany({
      where: { clinicId, patientId: patient.id, deletedAt: null },
      include: { service: true, professional: true },
      orderBy: { startAtUtc: 'desc' },
    });

    const history = appointments.map((appointment) => ({
      id: appointment.id,
      status: appointment.status,
      serviceName: appointment.service.name,
      professionalName: appointment.professional.name,
      startLocal: formatInTimeZone(appointment.startAtUtc, timezone, 'dd/MM/yyyy HH:mm'),
    }));

    return ok({ patient, appointments: history });
  } catch (error) {
    return fail('Não autorizado', 401);
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const clinicId = await requireClinicId();
    const body = await request.json();
    const parsed = patientSchema.safeParse(body);
    if (!parsed.success) {
      return fail('Dados inválidos', 400, parsed.error.flatten());
    }

    const orConditions = [
      parsed.data.document ? { document: parsed.data.document } : undefined,
      parsed.data.phone ? { phone: parsed.data.phone } : undefined,
      parsed.data.email ? { email: parsed.data.email } : undefined,
    ].filter(Boolean) as Array<Record<string, string>>;

    if (orConditions.length) {
      const existing = await prisma.patient.findFirst({
        where: {
          clinicId,
          deletedAt: null,
          id: { not: params.id },
          OR: orConditions,
        },
      });
      if (existing) {
        return fail('Paciente já existe', 409);
      }
    }

    const result = await prisma.patient.updateMany({
      where: { id: params.id, clinicId, deletedAt: null },
      data: {
        name: parsed.data.name,
        phone: parsed.data.phone,
        email: parsed.data.email,
        document: parsed.data.document,
        notes: parsed.data.notes,
      },
    });

    if (result.count === 0) {
      return fail('Paciente não encontrado', 404);
    }

    const patient = await prisma.patient.findUnique({ where: { id: params.id } });
    return ok(patient);
  } catch (error) {
    return fail('Erro ao atualizar paciente', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const clinicId = await requireClinicId();
    const result = await prisma.patient.updateMany({
      where: { id: params.id, clinicId, deletedAt: null },
      data: { deletedAt: new Date() },
    });

    if (result.count === 0) {
      return fail('Paciente não encontrado', 404);
    }
    return ok({});
  } catch (error) {
    return fail('Erro ao remover paciente', 500);
  }
}
