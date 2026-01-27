'use client';

import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function BookingSuccessPage() {
  const searchParams = useSearchParams();
  const appointmentId = searchParams.get('appointmentId');

  return (
    <div className="min-h-screen px-4 py-12 sm:px-6 sm:py-16">
      <div className="mx-auto max-w-xl qs-panel p-8 text-center shadow-xl sm:p-10 qs-enter">
        <h1 className="text-3xl font-semibold">Agendamento confirmado!</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Você receberá lembretes no WhatsApp antes do horário.
        </p>
        {appointmentId && (
          <p className="mt-4 rounded-lg bg-muted px-4 py-2 text-xs text-muted-foreground">
            Código do agendamento: {appointmentId}
          </p>
        )}
        <Button asChild className="mt-6">
          <Link href="/login">Acessar painel</Link>
        </Button>
      </div>
    </div>
  );
}
