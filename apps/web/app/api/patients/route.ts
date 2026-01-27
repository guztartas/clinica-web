import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { patientSchema } from '@quick-schedule/shared';
import { requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';

export async function GET() {
  try {
    const clinicId = await requireClinicId();
    const patients = await prisma.patient.findMany({
      where: { clinicId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return ok({ patients });
  } catch (error) {
    return fail('Não autorizado', 401);
  }
}

export async function POST(request: NextRequest) {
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
        where: { clinicId, deletedAt: null, OR: orConditions },
      });
      if (existing) {
        return fail('Paciente já existe', 409);
      }
    }

    const patient = await prisma.patient.create({
      data: {
        clinicId,
        name: parsed.data.name,
        phone: parsed.data.phone,
        email: parsed.data.email,
        document: parsed.data.document,
        notes: parsed.data.notes,
      },
    });

    await prisma.patientConsent.upsert({
      where: { patientId: patient.id },
      update: { whatsappOptIn: false },
      create: {
        clinicId,
        patientId: patient.id,
        whatsappOptIn: false,
      },
    });

    return ok(patient);
  } catch (error) {
    return fail('Erro ao criar paciente', 500);
  }
}
