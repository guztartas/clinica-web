'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { appointmentCreateSchema } from '@quick-schedule/shared';
import { z } from 'zod';
import { addDays, format, parse, startOfWeek } from 'date-fns';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import dynamic from 'next/dynamic';
import { apiFetch } from '@/lib/fetcher';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

const schema = appointmentCreateSchema.extend({
  startAtUtc: z.string().min(1, 'Data obrigatoria'),
});

type AppointmentForm = z.infer<typeof schema> & { id?: string; status?: string };

type Appointment = {
  id: string;
  patientId: string;
  professionalId: string;
  serviceId: string;
  patientName: string;
  professionalName: string;
  serviceName: string;
  startLocal: string;
  dateLocal: string;
  status: string;
  notes?: string | null;
  startAtUtc: string;
};

type Patient = { id: string; name: string };

type Professional = { id: string; name: string; serviceIds: string[] };

type Service = { id: string; name: string };

const WEEK_DAYS_COUNT = 7;
const WeekView = dynamic(() => import('@/components/appointments/week-view').then((mod) => mod.WeekView), {
  ssr: false,
});

export default function AppointmentsPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [viewDate, setViewDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [view, setView] = useState<'day' | 'week'>('day');

  const { data: clinicSettings } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: () => apiFetch<{ clinic: { timezone: string } }>('/api/settings/clinic'),
  });

  const timezone = clinicSettings?.clinic?.timezone ?? 'UTC';

  const { data } = useQuery({
    queryKey: ['appointments', viewDate, view],
    queryFn: () =>
      apiFetch<{ appointments: Appointment[] }>(
        `/api/appointments?date=${encodeURIComponent(viewDate)}&view=${view}`,
      ),
  });

  const { data: patientsData } = useQuery({
    queryKey: ['patients'],
    queryFn: () => apiFetch<{ patients: Patient[] }>('/api/patients'),
  });

  const { data: professionalsData } = useQuery({
    queryKey: ['professionals'],
    queryFn: () => apiFetch<{ professionals: Professional[] }>('/api/professionals'),
  });

  const { data: servicesData } = useQuery({
    queryKey: ['services'],
    queryFn: () => apiFetch<{ services: Service[] }>('/api/services'),
  });

  const form = useForm<AppointmentForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      patientId: '',
      professionalId: '',
      serviceId: '',
      startAtUtc: '',
      notes: '',
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: AppointmentForm) =>
      apiFetch('/api/appointments', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      toast.success('Agendamento criado');
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      setOpen(false);
      form.reset();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: AppointmentForm) =>
      apiFetch(`/api/appointments/${payload.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      toast.success('Agendamento atualizado');
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      setOpen(false);
      setEditing(null);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/appointments/${id}/cancel`, {
        method: 'POST',
      }),
    onSuccess: () => {
      toast.success('Agendamento cancelado');
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const appointments = useMemo(() => data?.appointments ?? [], [data]);
  const patients = patientsData?.patients ?? [];
  const professionals = professionalsData?.professionals ?? [];
  const services = servicesData?.services ?? [];

  const appointmentsByDate = useMemo(() => {
    const grouped = new Map<string, Appointment[]>();
    for (const appointment of appointments) {
      const current = grouped.get(appointment.dateLocal);
      if (current) {
        current.push(appointment);
      } else {
        grouped.set(appointment.dateLocal, [appointment]);
      }
    }
    return grouped;
  }, [appointments]);

  const weekDays = useMemo(() => {
    const weekStart = startOfWeek(new Date(viewDate));
    return Array.from({ length: WEEK_DAYS_COUNT }).map((_, index) => {
      const date = addDays(weekStart, index);
      const dateKey = format(date, 'yyyy-MM-dd');
      return {
        label: format(date, 'EEE dd/MM'),
        date: dateKey,
        items: appointmentsByDate.get(dateKey) ?? [],
      };
    });
  }, [appointmentsByDate, viewDate]);

  const openForCreate = () => {
    setEditing(null);
    const initialServiceId = services[0]?.id ?? '';
    const matchingProfessionals = initialServiceId
      ? professionals.filter((professional) => professional.serviceIds?.includes(initialServiceId))
      : professionals;
    form.reset({
      patientId: patients[0]?.id ?? '',
      professionalId: matchingProfessionals[0]?.id ?? '',
      serviceId: initialServiceId,
      startAtUtc: '',
      notes: '',
    });
    setOpen(true);
  };

  const openForEdit = (appointment: Appointment) => {
    setEditing(appointment);
    const localDateTime = formatInTimeZone(
      new Date(appointment.startAtUtc),
      timezone,
      "yyyy-MM-dd'T'HH:mm",
    );
    form.reset({
      patientId: appointment.patientId,
      professionalId: appointment.professionalId,
      serviceId: appointment.serviceId,
      startAtUtc: localDateTime,
      notes: appointment.notes ?? '',
      status: appointment.status,
    });
    setOpen(true);
  };

  const onSubmit = (values: AppointmentForm) => {
    const parsed = parse(values.startAtUtc, "yyyy-MM-dd'T'HH:mm", new Date());
    const startAtUtc = fromZonedTime(parsed, timezone);

    const payload: AppointmentForm = {
      ...values,
      startAtUtc: startAtUtc.toISOString(),
    };

    if (editing?.id) {
      updateMutation.mutate({ ...payload, id: editing.id });
    } else {
      createMutation.mutate(payload);
    }
  };

  const watchedPatientId = form.watch('patientId');
  const watchedProfessionalId = form.watch('professionalId');
  const watchedServiceId = form.watch('serviceId');

  const availableProfessionals = useMemo(() => {
    if (!watchedServiceId) return professionals;
    return professionals.filter((professional) => professional.serviceIds?.includes(watchedServiceId));
  }, [professionals, watchedServiceId]);

  useEffect(() => {
    if (!watchedServiceId) return;
    if (!availableProfessionals.length) {
      if (watchedProfessionalId) {
        form.setValue('professionalId', '');
      }
      return;
    }
    if (!availableProfessionals.some((professional) => professional.id === watchedProfessionalId)) {
      form.setValue('professionalId', availableProfessionals[0]?.id ?? '');
    }
  }, [availableProfessionals, form, watchedProfessionalId, watchedServiceId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Agenda</h2>
          <p className="text-sm text-muted-foreground">Visão diária e semanal</p>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
          <Input
            type="date"
            value={viewDate}
            onChange={(event) => setViewDate(event.target.value)}
            className="w-full sm:w-auto"
          />
          <Button onClick={openForCreate}>Novo agendamento</Button>
        </div>
      </div>

      <Tabs value={view} onValueChange={(value) => setView(value as 'day' | 'week')}>
        <TabsList className="h-auto w-full flex-wrap justify-start gap-2 sm:w-auto">
          <TabsTrigger value="day">Dia</TabsTrigger>
          <TabsTrigger value="week">Semana</TabsTrigger>
        </TabsList>
        <TabsContent value="day">
          <div className="space-y-3 sm:hidden">
            {appointments.length === 0 && (
              <p className="text-sm text-muted-foreground">Sem agendamentos para o dia.</p>
            )}
            {appointments.map((appointment) => (
              <div key={appointment.id} className="qs-card p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold">{appointment.startLocal}</p>
                  <Badge variant="secondary" className="w-fit">
                    {appointment.status}
                  </Badge>
                </div>
                <p className="mt-2 text-sm font-semibold">{appointment.patientName}</p>
                <p className="text-xs text-muted-foreground">
                  {appointment.serviceName} - {appointment.professionalName}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => openForEdit(appointment)}>
                    Editar
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => cancelMutation.mutate(appointment.id)}>
                    Cancelar
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden sm:block">
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Horário</TableHead>
                  <TableHead>Paciente</TableHead>
                  <TableHead>Serviço</TableHead>
                  <TableHead>Profissional</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {appointments.map((appointment) => (
                  <TableRow key={appointment.id}>
                    <TableCell>{appointment.startLocal}</TableCell>
                    <TableCell>{appointment.patientName}</TableCell>
                    <TableCell>{appointment.serviceName}</TableCell>
                    <TableCell>{appointment.professionalName}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{appointment.status}</Badge>
                    </TableCell>
                    <TableCell className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => openForEdit(appointment)}>
                        Editar
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => cancelMutation.mutate(appointment.id)}>
                        Cancelar
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
        <TabsContent value="week">
          <WeekView days={weekDays} />
        </TabsContent>
      </Tabs>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar agendamento' : 'Novo agendamento'}</DialogTitle>
          </DialogHeader>
          <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            <div className="space-y-2">
              <Label>Paciente</Label>
              <Select value={watchedPatientId} onValueChange={(value) => form.setValue('patientId', value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {patients.map((patient) => (
                    <SelectItem key={patient.id} value={patient.id}>
                      {patient.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Profissional</Label>
              <Select
                value={watchedProfessionalId}
                onValueChange={(value) => form.setValue('professionalId', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {availableProfessionals.map((professional) => (
                    <SelectItem key={professional.id} value={professional.id}>
                      {professional.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Serviço</Label>
              <Select value={watchedServiceId} onValueChange={(value) => form.setValue('serviceId', value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {services.map((service) => (
                    <SelectItem key={service.id} value={service.id}>
                      {service.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Data e horário</Label>
              <Input type="datetime-local" {...form.register('startAtUtc')} />
            </div>
            <div className="space-y-2">
              <Label>Notas</Label>
              <Input {...form.register('notes')} />
            </div>
            <DialogFooter>
              <Button variant="ghost" type="button" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit">Salvar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
