'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import { apiFetch } from '@/lib/fetcher';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

const schema = z.object({
  notes: z.string().optional(),
  followUp: z
    .object({
      dueAtUtc: z.string().optional(),
      notes: z.string().optional(),
    })
    .optional(),
});

type CareForm = z.infer<typeof schema>;

type CareAppointment = {
  id: string;
  patientName: string;
  professionalName: string;
  serviceName: string;
  startLocal: string;
  status: string;
  notes?: string | null;
};

export default function CarePage() {
  const queryClient = useQueryClient();
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [open, setOpen] = useState(false);
  const [appointment, setAppointment] = useState<CareAppointment | null>(null);

  const { data } = useQuery({
    queryKey: ['care', selectedDate],
    queryFn: () => apiFetch<{ appointments: CareAppointment[] }>(`/api/care?date=${selectedDate}`),
  });

  const completeMutation = useMutation({
    mutationFn: (payload: { id: string; data: CareForm }) =>
      apiFetch(`/api/appointments/${payload.id}/complete`, {
        method: 'POST',
        body: JSON.stringify(payload.data),
      }),
    onSuccess: () => {
      toast.success('Atendimento concluído');
      queryClient.invalidateQueries({ queryKey: ['care'] });
      setOpen(false);
      setAppointment(null);
      form.reset();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const noShowMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/appointments/${id}/no-show`, {
        method: 'POST',
      }),
    onSuccess: () => {
      toast.success('Marcado como no-show');
      queryClient.invalidateQueries({ queryKey: ['care'] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const form = useForm<CareForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      notes: '',
      followUp: undefined,
    },
  });

  const openCare = (item: CareAppointment) => {
    setAppointment(item);
    form.reset({ notes: item.notes ?? '' });
    setOpen(true);
  };

  const onSubmit = (values: CareForm) => {
    if (!appointment) return;
    const payload: CareForm = { ...values };
    if (!values.followUp?.dueAtUtc) {
      delete payload.followUp;
    }
    completeMutation.mutate({ id: appointment.id, data: payload });
  };

  const appointments = data?.appointments ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Cuidados</h2>
          <p className="text-sm text-muted-foreground">Atendimentos do dia</p>
        </div>
        <Input
          type="date"
          value={selectedDate}
          onChange={(event) => setSelectedDate(event.target.value)}
          className="w-full sm:w-auto"
        />
      </div>

      <div className="space-y-3 sm:hidden">
        {appointments.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum atendimento hoje.</p>
        )}
        {appointments.map((item) => (
          <div key={item.id} className="qs-card p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">{item.startLocal}</p>
              <Badge variant="secondary" className="w-fit">
                {item.status}
              </Badge>
            </div>
            <p className="mt-2 text-sm font-semibold">{item.patientName}</p>
            <p className="text-xs text-muted-foreground">
              {item.serviceName} - {item.professionalName}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => openCare(item)}>
                Registrar
              </Button>
              <Button variant="ghost" size="sm" onClick={() => noShowMutation.mutate(item.id)}>
                No-show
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
            {appointments.map((item) => (
              <TableRow key={item.id}>
                <TableCell>{item.startLocal}</TableCell>
                <TableCell>{item.patientName}</TableCell>
                <TableCell>{item.serviceName}</TableCell>
                <TableCell>{item.professionalName}</TableCell>
                <TableCell>
                  <Badge variant="secondary">{item.status}</Badge>
                </TableCell>
                <TableCell className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => openCare(item)}>
                    Registrar
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => noShowMutation.mutate(item.id)}>
                    No-show
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Encerrar atendimento</DialogTitle>
          </DialogHeader>
          <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            <div className="space-y-2">
              <Label>Notas</Label>
              <Textarea {...form.register('notes')} />
            </div>
            <div className="space-y-2">
              <Label>Follow-up (opcional)</Label>
              <Input type="datetime-local" {...form.register('followUp.dueAtUtc')} />
              <Textarea placeholder="Notas do follow-up" {...form.register('followUp.notes')} />
            </div>
            <DialogFooter>
              <Button variant="ghost" type="button" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit">Concluir</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
