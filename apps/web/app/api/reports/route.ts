import { NextRequest } from 'next/server';
import { prisma } from '@quick-schedule/db';
import { reportQuerySchema } from '@quick-schedule/shared';
import { parse, startOfDay, endOfDay } from 'date-fns';
import { fromZonedTime } from 'date-fns-tz';
import { requireClinicId } from '@/lib/auth';
import { fail, ok } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  try {
    const clinicId = await requireClinicId();
    const { searchParams } = new URL(request.url);
    const raw = {
      from: searchParams.get('from') ?? '',
      to: searchParams.get('to') ?? '',
    };

    const parsed = reportQuerySchema.safeParse(raw);
    if (!parsed.success) {
      return fail('Filtros inválidos', 400, parsed.error.flatten());
    }

    const clinic = await prisma.clinic.findUnique({ where: { id: clinicId } });
    const timezone = clinic?.timezone ?? 'UTC';

    const startLocal = startOfDay(parse(parsed.data.from, 'yyyy-MM-dd', new Date()));
    const endLocal = endOfDay(parse(parsed.data.to, 'yyyy-MM-dd', new Date()));
    const startUtc = fromZonedTime(startLocal, timezone);
    const endUtc = fromZonedTime(endLocal, timezone);

    const appointments = await prisma.appointment.findMany({
      where: {
        clinicId,
        deletedAt: null,
        startAtUtc: { gte: startUtc, lte: endUtc },
      },
      include: { service: true },
    });

    const totals = appointments.reduce(
      (acc, appointment) => {
        acc.appointments += 1;
        if (appointment.status === 'CONFIRMED') acc.confirmed += 1;
        if (appointment.status === 'NO_SHOW') acc.noShow += 1;
        if (appointment.status === 'COMPLETED') {
          acc.revenueCents += appointment.service.priceCents ?? 0;
        }
        return acc;
      },
      { appointments: 0, confirmed: 0, noShow: 0, revenueCents: 0 },
    );

    return ok({ totals });
  } catch (error) {
    return fail('Erro ao gerar relatório', 500);
  }
}
