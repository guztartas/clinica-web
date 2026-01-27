'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  clinicSettingsSchema,
  reminderSettingsSchema,
  workingHoursSchema,
  holidaySchema,
} from '@quick-schedule/shared';
import { z } from 'zod';
import { apiFetch } from '@/lib/fetcher';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';

const clinicSchema = clinicSettingsSchema;
const reminderSchema = reminderSettingsSchema;
const hoursSchema = workingHoursSchema;
const holidayFormSchema = holidaySchema;

type ClinicForm = z.infer<typeof clinicSchema>;
type ReminderForm = z.infer<typeof reminderSchema>;
type HoursForm = z.infer<typeof hoursSchema>;
type HolidayForm = z.infer<typeof holidayFormSchema>;

const timezones = [
  'America/Sao_Paulo',
  'America/Argentina/Buenos_Aires',
  'America/Mexico_City',
  'America/Bogota',
  'America/Santiago',
  'Europe/London',
];

const weekDays = [
  { label: 'Dom', value: 0 },
  { label: 'Seg', value: 1 },
  { label: 'Ter', value: 2 },
  { label: 'Qua', value: 3 },
  { label: 'Qui', value: 4 },
  { label: 'Sex', value: 5 },
  { label: 'Sab', value: 6 },
];

export default function SettingsPage() {
  const queryClient = useQueryClient();

  const { data: clinicData } = useQuery({
    queryKey: ['settings-clinic'],
    queryFn: () => apiFetch<{ clinic: ClinicForm }>('/api/settings/clinic'),
  });

  const { data: hoursData } = useQuery({
    queryKey: ['settings-hours'],
    queryFn: () => apiFetch<{ hours: { weekday: number; startTime: string; endTime: string }[] }>('/api/settings/working-hours'),
  });

  const { data: holidaysData } = useQuery({
    queryKey: ['settings-holidays'],
    queryFn: () => apiFetch<{ holidays: { id: string; date: string; name?: string | null }[] }>('/api/settings/holidays'),
  });

  const { data: remindersData } = useQuery({
    queryKey: ['settings-reminders'],
    queryFn: () => apiFetch<{ settings: ReminderForm }>('/api/settings/reminders'),
  });

  const clinicForm = useForm<ClinicForm>({
    resolver: zodResolver(clinicSchema),
    defaultValues: { name: '', timezone: '' },
  });

  const reminderForm = useForm<ReminderForm>({
    resolver: zodResolver(reminderSchema),
    defaultValues: {
      enabledWhatsapp: true,
      enabledEmail: false,
      templateH24: '',
      templateH6: '',
      requireOptIn: true,
    },
  });

  const hoursForm = useForm<HoursForm>({
    resolver: zodResolver(hoursSchema),
    defaultValues: { hours: [] },
  });

  const holidayForm = useForm<HolidayForm>({
    resolver: zodResolver(holidayFormSchema),
    defaultValues: { date: '', name: '' },
  });

  useEffect(() => {
    if (clinicData?.clinic) {
      clinicForm.reset(clinicData.clinic);
    }
  }, [clinicData, clinicForm]);

  useEffect(() => {
    if (remindersData?.settings) {
      reminderForm.reset(remindersData.settings);
    }
  }, [remindersData, reminderForm]);

  useEffect(() => {
    if (hoursData?.hours) {
      hoursForm.reset({ hours: hoursData.hours });
    }
  }, [hoursData, hoursForm]);

  const clinicMutation = useMutation({
    mutationFn: (payload: ClinicForm) =>
      apiFetch('/api/settings/clinic', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      toast.success('Dados da clínica atualizados');
      queryClient.invalidateQueries({ queryKey: ['settings-clinic'] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const hoursMutation = useMutation({
    mutationFn: (payload: HoursForm) =>
      apiFetch('/api/settings/working-hours', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      toast.success('Horários atualizados');
      queryClient.invalidateQueries({ queryKey: ['settings-hours'] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const reminderMutation = useMutation({
    mutationFn: (payload: ReminderForm) =>
      apiFetch('/api/settings/reminders', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      toast.success('Lembretes atualizados');
      queryClient.invalidateQueries({ queryKey: ['settings-reminders'] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const holidayMutation = useMutation({
    mutationFn: (payload: HolidayForm) =>
      apiFetch('/api/settings/holidays', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      toast.success('Feriado adicionado');
      queryClient.invalidateQueries({ queryKey: ['settings-holidays'] });
      holidayForm.reset({ date: '', name: '' });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const holidayDeleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/settings/holidays?id=${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      toast.success('Feriado removido');
      queryClient.invalidateQueries({ queryKey: ['settings-holidays'] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Configurações</h2>
        <p className="text-sm text-muted-foreground">Ajuste sua clínica</p>
      </div>

      <Tabs defaultValue="clinic">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-2 sm:w-auto">
          <TabsTrigger value="clinic">Clínica</TabsTrigger>
          <TabsTrigger value="hours">Horários</TabsTrigger>
          <TabsTrigger value="holidays">Feriados</TabsTrigger>
          <TabsTrigger value="reminders">Lembretes</TabsTrigger>
        </TabsList>

        <TabsContent value="clinic">
          <form className="space-y-4" onSubmit={clinicForm.handleSubmit((values) => clinicMutation.mutate(values))}>
            <div className="space-y-2">
              <Label>Nome da clínica</Label>
              <Input {...clinicForm.register('name')} />
            </div>
            <div className="space-y-2">
              <Label>Timezone</Label>
              <Input list="timezones" {...clinicForm.register('timezone')} />
              <datalist id="timezones">
                {timezones.map((tz) => (
                  <option key={tz} value={tz} />
                ))}
              </datalist>
            </div>
            <Button type="submit" className="w-full sm:w-auto">
              Salvar
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="hours">
          <form className="space-y-4" onSubmit={hoursForm.handleSubmit((values) => hoursMutation.mutate(values))}>
            <div className="grid gap-4 md:grid-cols-2">
              {weekDays.map((day) => {
                const watchedHours = hoursForm.watch('hours') ?? [];
                const index = watchedHours.findIndex((hour) => hour.weekday === day.value);
                const current = index >= 0 ? watchedHours[index] : undefined;
                return (
                  <div key={day.value} className="rounded-lg border border-border p-4">
                    <p className="text-sm font-semibold">{day.label}</p>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <Input
                        type="time"
                        value={current?.startTime ?? ''}
                        onChange={(event) => {
                          const hours = hoursForm.getValues('hours') ?? [];
                          if (index >= 0) {
                            hours[index].startTime = event.target.value;
                          } else {
                            hours.push({ weekday: day.value, startTime: event.target.value, endTime: '18:00' });
                          }
                          hoursForm.setValue('hours', [...hours]);
                        }}
                      />
                      <Input
                        type="time"
                        value={current?.endTime ?? ''}
                        onChange={(event) => {
                          const hours = hoursForm.getValues('hours') ?? [];
                          if (index >= 0) {
                            hours[index].endTime = event.target.value;
                          } else {
                            hours.push({ weekday: day.value, startTime: '09:00', endTime: event.target.value });
                          }
                          hoursForm.setValue('hours', [...hours]);
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <Button type="submit" className="w-full sm:w-auto">
              Salvar horários
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="holidays">
          <form
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
            onSubmit={holidayForm.handleSubmit((values) => holidayMutation.mutate(values))}
          >
            <div className="space-y-2">
              <Label>Data</Label>
              <Input type="date" {...holidayForm.register('date')} className="w-full sm:w-auto" />
            </div>
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input placeholder="Feriado" {...holidayForm.register('name')} className="w-full sm:w-auto" />
            </div>
            <Button type="submit" className="w-full sm:w-auto">
              Adicionar
            </Button>
          </form>
          <div className="mt-6 space-y-3 sm:hidden">
            {(holidaysData?.holidays ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhum feriado cadastrado.</p>
            )}
            {(holidaysData?.holidays ?? []).map((holiday) => (
              <div key={holiday.id} className="qs-card p-4">
                <p className="text-sm font-semibold">{holiday.date}</p>
                <p className="text-xs text-muted-foreground">{holiday.name ?? '-'}</p>
                <div className="mt-3">
                  <Button variant="ghost" size="sm" onClick={() => holidayDeleteMutation.mutate(holiday.id)}>
                    Remover
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <div className="hidden sm:block">
            <Table className="mt-6 min-w-[520px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(holidaysData?.holidays ?? []).map((holiday) => (
                  <TableRow key={holiday.id}>
                    <TableCell>{holiday.date}</TableCell>
                    <TableCell>{holiday.name ?? '-'}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" onClick={() => holidayDeleteMutation.mutate(holiday.id)}>
                        Remover
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="reminders">
          <form className="space-y-4" onSubmit={reminderForm.handleSubmit((values) => reminderMutation.mutate(values))}>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" {...reminderForm.register('enabledWhatsapp')} />
                Habilitar WhatsApp
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" {...reminderForm.register('requireOptIn')} />
                Exigir opt-in
              </label>
              <input type="hidden" {...reminderForm.register('enabledEmail')} />
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input type="checkbox" checked={reminderForm.watch('enabledEmail')} readOnly />
                Email (em breve)
              </label>
            </div>
            <div className="space-y-2">
              <Label>Template 24h</Label>
              <Textarea rows={4} {...reminderForm.register('templateH24')} />
            </div>
            <div className="space-y-2">
              <Label>Template 6h</Label>
              <Textarea rows={4} {...reminderForm.register('templateH6')} />
            </div>
            <Button type="submit" className="w-full sm:w-auto">
              Salvar lembretes
            </Button>
          </form>
        </TabsContent>
      </Tabs>
    </div>
  );
}
