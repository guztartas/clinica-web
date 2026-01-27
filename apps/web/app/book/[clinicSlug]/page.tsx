'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { bookingSchema } from '@quick-schedule/shared';
import { z } from 'zod';
import { apiFetch } from '@/lib/fetcher';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { ThemeToggle } from '@/components/theme-toggle';

const formSchema = z.object({
  patientName: bookingSchema.shape.patientName,
  patientPhone: bookingSchema.shape.patientPhone,
  patientEmail: bookingSchema.shape.patientEmail,
  patientDocument: bookingSchema.shape.patientDocument,
  whatsappOptIn: bookingSchema.shape.whatsappOptIn,
});

type BookingForm = z.infer<typeof formSchema>;
type BookingPayload = z.infer<typeof bookingSchema>;

type ClinicData = {
  clinic: { id: string; name: string; slug: string; timezone: string };
  services: { id: string; name: string; durationMinutes: number; professionalIds: string[] }[];
  professionals: { id: string; name: string }[];
  reminderSettings: { enabledWhatsapp: boolean; requireOptIn: boolean };
};

type AvailabilitySlot = {
  startLocal: string;
  startAtUtc: string;
};

export default function BookingPage() {
  const params = useParams<{ clinicSlug: string }>();
  const router = useRouter();
  const clinicSlug = params?.clinicSlug as string;

  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [selectedProfessionalId, setSelectedProfessionalId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(null);

  const { data: clinicData } = useQuery({
    queryKey: ['public-clinic', clinicSlug],
    queryFn: () =>
      apiFetch<ClinicData>(`/api/public/clinic?slug=${encodeURIComponent(clinicSlug)}`),
  });

  const availabilityQuery = useQuery({
    queryKey: ['availability', clinicSlug, selectedServiceId, selectedProfessionalId, selectedDate],
    queryFn: () =>
      apiFetch<{ slots: AvailabilitySlot[] }>(`/api/public/availability?${new URLSearchParams({
        clinicSlug,
        serviceId: selectedServiceId || '',
        date: selectedDate,
        ...(selectedProfessionalId ? { professionalId: selectedProfessionalId } : {}),
      }).toString()}`),
    enabled: Boolean(selectedServiceId && selectedDate),
  });

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<BookingForm>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      whatsappOptIn: false,
    },
  });

  const bookingMutation = useMutation({
    mutationFn: (payload: BookingPayload) => apiFetch<{ appointmentId: string }>(`/api/public/book`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
    onSuccess: (data) => {
      toast.success('Agendamento confirmado!');
      router.push(`/book/${clinicSlug}/success?appointmentId=${data.appointmentId}`);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const onSubmit = (values: BookingForm) => {
    if (!selectedServiceId || !selectedSlot) {
      toast.error('Selecione serviço e horário');
      return;
    }

    if (clinicData?.reminderSettings?.requireOptIn && !values.whatsappOptIn) {
      toast.error('Aceite o recebimento via WhatsApp para continuar');
      return;
    }

    const payload: BookingPayload = {
      clinicSlug,
      serviceId: selectedServiceId,
      professionalId: selectedProfessionalId || undefined,
      startAtUtc: selectedSlot.startAtUtc,
      patientName: values.patientName,
      patientPhone: values.patientPhone,
      patientEmail: values.patientEmail,
      patientDocument: values.patientDocument,
      whatsappOptIn: values.whatsappOptIn,
    };

    bookingMutation.mutate(payload);
  };

  const slots = availabilityQuery.data?.slots ?? [];

  const serviceOptions = clinicData?.services ?? [];
  const professionalOptions = clinicData?.professionals ?? [];
  const allowedProfessionalIds = useMemo(() => {
    if (!selectedServiceId) return [];
    return serviceOptions.find((service) => service.id === selectedServiceId)?.professionalIds ?? [];
  }, [selectedServiceId, serviceOptions]);
  const filteredProfessionals = useMemo(() => {
    if (!selectedServiceId) return professionalOptions;
    return professionalOptions.filter((professional) =>
      allowedProfessionalIds.includes(professional.id),
    );
  }, [allowedProfessionalIds, professionalOptions, selectedServiceId]);
  const reminders = clinicData?.reminderSettings;
  const hasServices = serviceOptions.length > 0;
  const hasProfessionals = filteredProfessionals.length > 0;

  useEffect(() => {
    if (!selectedServiceId && serviceOptions.length > 0) {
      setSelectedServiceId(serviceOptions[0]?.id ?? null);
    }
  }, [selectedServiceId, serviceOptions]);

  useEffect(() => {
    if (selectedProfessionalId && selectedServiceId) {
      if (!allowedProfessionalIds.includes(selectedProfessionalId)) {
        setSelectedProfessionalId(null);
      }
    }
  }, [allowedProfessionalIds, selectedProfessionalId, selectedServiceId]);

  const clinicName = clinicData?.clinic.name ?? 'Clínica';

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto flex max-w-5xl items-center justify-end">
        <ThemeToggle />
      </div>
      <div className="mx-auto mt-4 grid max-w-5xl gap-8 lg:grid-cols-[1.1fr_0.9fr] qs-enter">
        <div className="space-y-6">
          <div className="qs-panel p-8 shadow-xl">
            <h1 className="text-3xl font-semibold">Agende seu horário</h1>
            <p className="text-sm text-muted-foreground">
              {clinicName} - escolha um serviço e horário disponível.
            </p>

            <div className="mt-6 space-y-4">
              <div className="space-y-2">
                <Label>Serviço</Label>
                <select
                  className="h-10 w-full rounded-md border border-input bg-card/70 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  value={selectedServiceId ?? ''}
                  onChange={(event) => {
                    setSelectedServiceId(event.target.value || null);
                    setSelectedSlot(null);
                  }}
                  disabled={!hasServices}
                >
                  <option value="">Selecione</option>
                  {serviceOptions.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.name} - {service.durationMinutes} min
                    </option>
                  ))}
                </select>
                {!hasServices && (
                  <p className="text-xs text-muted-foreground">
                    Cadastre serviços no painel para liberar o agendamento.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label>Profissional (opcional)</Label>
                <select
                  className="h-10 w-full rounded-md border border-input bg-card/70 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  value={selectedProfessionalId ?? 'any'}
                  onChange={(event) => {
                    const value = event.target.value;
                    setSelectedProfessionalId(value === 'any' ? null : value);
                    setSelectedSlot(null);
                  }}
                  disabled={!hasProfessionals}
                >
                  <option value="any">Qualquer profissional</option>
                  {filteredProfessionals.map((professional) => (
                    <option key={professional.id} value={professional.id}>
                      {professional.name}
                    </option>
                  ))}
                </select>
                {!hasProfessionals && (
                  <p className="text-xs text-muted-foreground">
                    Nenhum profissional disponível para este serviço.
                  </p>
                )}
              </div>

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
                      {selectedServiceId && selectedDate
                        ? 'Nenhum horário disponível.'
                        : 'Selecione data e serviço.'}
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
            </div>
          </div>
        </div>

        <div className="qs-panel p-8 shadow-xl">
          <h2 className="text-xl font-semibold">Seus dados</h2>
          <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)}>
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input {...register('patientName')} />
              {errors.patientName && (
                <p className="text-xs text-destructive">{errors.patientName.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Telefone</Label>
              <Input {...register('patientPhone')} />
              {errors.patientPhone && (
                <p className="text-xs text-destructive">{errors.patientPhone.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Email (opcional)</Label>
              <Input {...register('patientEmail')} />
              {errors.patientEmail && (
                <p className="text-xs text-destructive">{errors.patientEmail.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Documento (CPF)</Label>
              <Input {...register('patientDocument')} />
              {errors.patientDocument && (
                <p className="text-xs text-destructive">{errors.patientDocument.message}</p>
              )}
            </div>
            {reminders?.enabledWhatsapp && (
              <div className="flex items-start gap-3">
                <Controller
                  control={control}
                  name="whatsappOptIn"
                  render={({ field }) => (
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={(checked) => field.onChange(Boolean(checked))}
                      className="mt-1"
                    />
                  )}
                />
                <div className="space-y-1">
                  <p className="text-sm font-medium">
                    Aceito receber lembretes via WhatsApp
                    {reminders?.requireOptIn ? ' (obrigatório)' : ''}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Enviamos lembretes 24h e 6h antes do horário.
                  </p>
                </div>
              </div>
            )}
            <Button type="submit" className="w-full sm:w-auto" disabled={isSubmitting || bookingMutation.isPending}>
              {bookingMutation.isPending ? 'Confirmando...' : 'Confirmar agendamento'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
