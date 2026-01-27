'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/fetcher';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { ThemeToggle } from '@/components/theme-toggle';

type ManageData = {
  clinic: { name: string; slug: string; timezone: string };
  appointment: {
    id: string;
    status: string;
    serviceId: string;
    professionalId: string;
    serviceName: string;
    professionalName: string;
    patientName: string;
    startAtUtc: string;
    dateLocal: string;
    timeLocal: string;
    dateLocalIso: string;
  };
  rules: { canCancel: boolean; canReschedule: boolean; cancelCutoffHours: number };
};

type AvailabilitySlot = {
  startLocal: string;
  startAtUtc: string;
};

export default function ManageBookingPage() {
  const params = useParams<{ clinicSlug: string }>();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const clinicSlug = params?.clinicSlug as string;

  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(null);

  const manageQuery = useQuery({
    queryKey: ['public-manage', token],
    queryFn: () => apiFetch<ManageData>(`/api/public/manage?token=${encodeURIComponent(token)}`),
    enabled: Boolean(token),
  });

  const appointment = manageQuery.data?.appointment;
  const rules = manageQuery.data?.rules;

  useEffect(() => {
    if (appointment?.dateLocalIso) {
      setSelectedDate(appointment.dateLocalIso);
    }
  }, [appointment?.dateLocalIso]);

  const availabilityQuery = useQuery({
    queryKey: [
      'public-availability-manage',
      clinicSlug,
      appointment?.serviceId,
      appointment?.professionalId,
      selectedDate,
    ],
    queryFn: () =>
      apiFetch<{ slots: AvailabilitySlot[] }>(`/api/public/availability?${new URLSearchParams({
        clinicSlug,
        serviceId: appointment?.serviceId ?? '',
        date: selectedDate,
        ...(appointment?.professionalId ? { professionalId: appointment.professionalId } : {}),
      }).toString()}`),
    enabled: Boolean(appointment?.serviceId && selectedDate),
  });

  const cancelMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/public/manage/cancel', {
        method: 'POST',
        body: JSON.stringify({ token }),
      }),
    onSuccess: () => {
      toast.success('Agendamento cancelado');
      manageQuery.refetch();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const rescheduleMutation = useMutation({
    mutationFn: (payload: { startAtUtc: string; professionalId?: string }) =>
      apiFetch('/api/public/manage/reschedule', {
        method: 'POST',
        body: JSON.stringify({ token, ...payload }),
      }),
    onSuccess: () => {
      toast.success('Agendamento reagendado');
      setSelectedSlot(null);
      manageQuery.refetch();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const slots = availabilityQuery.data?.slots ?? [];
  const canCancel = rules?.canCancel ?? false;
  const canReschedule = rules?.canReschedule ?? false;

  const statusLabel = useMemo(() => {
    if (!appointment) return '';
    if (appointment.status === 'CANCELED') return 'Cancelado';
    if (appointment.status === 'COMPLETED') return 'Concluído';
    if (appointment.status === 'NO_SHOW') return 'No-show';
    return 'Confirmado';
  }, [appointment]);

  if (!token) {
    return (
      <div className="min-h-screen px-4 py-12 sm:px-6 sm:py-16">
        <div className="mx-auto max-w-xl qs-panel p-8 text-center shadow-xl sm:p-10">
          <p className="text-sm text-muted-foreground">Token inválido.</p>
        </div>
      </div>
    );
  }

  if (manageQuery.isLoading) {
    return (
      <div className="min-h-screen px-4 py-12 sm:px-6 sm:py-16">
        <div className="mx-auto max-w-xl qs-panel p-8 text-center shadow-xl sm:p-10">
          <p className="text-sm text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (manageQuery.isError || !manageQuery.data) {
    return (
      <div className="min-h-screen px-4 py-12 sm:px-6 sm:py-16">
        <div className="mx-auto max-w-xl qs-panel p-8 text-center shadow-xl sm:p-10">
          <p className="text-sm text-muted-foreground">
            Não foi possível carregar o agendamento.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto flex max-w-4xl items-center justify-end">
        <ThemeToggle />
      </div>
      <div className="mx-auto mt-4 grid max-w-4xl gap-6 lg:grid-cols-[1.1fr_0.9fr] qs-enter">
        <div className="space-y-6">
          <div className="qs-panel p-8 shadow-xl">
            <h1 className="text-2xl font-semibold">Gerenciar agendamento</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {manageQuery.data.clinic.name}
            </p>

            <div className="mt-6 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Paciente</span>
                <span className="font-medium">{appointment?.patientName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Serviço</span>
                <span className="font-medium">{appointment?.serviceName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Profissional</span>
                <span className="font-medium">{appointment?.professionalName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Data</span>
                <span className="font-medium">{appointment?.dateLocal}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Horário</span>
                <span className="font-medium">{appointment?.timeLocal}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Status</span>
                <span className="font-medium">{statusLabel}</span>
              </div>
            </div>
          </div>

          <div className="qs-panel p-8 shadow-xl">
            <h2 className="text-lg font-semibold">Cancelar agendamento</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Cancelamentos permitidos até {rules?.cancelCutoffHours ?? '-'} horas antes do horário.
            </p>
            <Button
              className="mt-4"
              variant="outline"
              disabled={!canCancel || cancelMutation.isPending}
              onClick={() => cancelMutation.mutate()}
            >
              {canCancel ? 'Cancelar agendamento' : 'Cancelamento indisponível'}
            </Button>
          </div>
        </div>

        <div className="qs-panel p-8 shadow-xl">
          <h2 className="text-lg font-semibold">Reagendar</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Escolha uma nova data e horário disponíveis.
          </p>

          <div className="mt-6 space-y-4">
            <div className="space-y-2">
              <Label>Data</Label>
              <Input
                type="date"
                value={selectedDate}
                onChange={(event) => {
                  setSelectedDate(event.target.value);
                  setSelectedSlot(null);
                }}
              />
            </div>

            <div className="space-y-2">
              <Label>Horários disponíveis</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {slots.length === 0 && (
                  <p className="col-span-2 text-sm text-muted-foreground sm:col-span-3">
                    {selectedDate ? 'Nenhum horário disponível.' : 'Selecione uma data.'}
                  </p>
                )}
                {slots.map((slot) => (
                  <Button
                    key={slot.startAtUtc}
                    variant={selectedSlot?.startAtUtc === slot.startAtUtc ? 'default' : 'outline'}
                    onClick={() => setSelectedSlot(slot)}
                    type="button"
                  >
                    {slot.startLocal}
                  </Button>
                ))}
              </div>
            </div>

            <Button
              className="w-full sm:w-auto"
              disabled={!canReschedule || !selectedSlot || rescheduleMutation.isPending}
              onClick={() => {
                if (!selectedSlot) return;
                rescheduleMutation.mutate({
                  startAtUtc: selectedSlot.startAtUtc,
                  professionalId: appointment?.professionalId,
                });
              }}
            >
              {canReschedule ? 'Confirmar reagendamento' : 'Reagendamento indisponível'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
