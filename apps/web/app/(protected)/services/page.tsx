'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { serviceSchema } from '@quick-schedule/shared';
import type { z } from 'zod';
import { apiFetch } from '@/lib/fetcher';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';

const schema = serviceSchema;

type ServiceForm = z.infer<typeof schema> & { id?: string };

type Service = {
  id: string;
  name: string;
  durationMinutes: number;
  priceCents?: number | null;
  professionalIds: string[];
};

type Professional = { id: string; name: string };

export default function ServicesPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);

  const { data } = useQuery({
    queryKey: ['services'],
    queryFn: () => apiFetch<{ services: Service[] }>('/api/services'),
  });

  const { data: professionalsData } = useQuery({
    queryKey: ['professionals'],
    queryFn: () => apiFetch<{ professionals: Professional[] }>('/api/professionals'),
  });

  const form = useForm<ServiceForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      durationMinutes: 30,
      priceCents: undefined,
      professionalIds: [],
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: ServiceForm) =>
      apiFetch('/api/services', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      toast.success('Serviço criado');
      queryClient.invalidateQueries({ queryKey: ['services'] });
      setOpen(false);
      form.reset();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: ServiceForm) =>
      apiFetch(`/api/services/${payload.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      toast.success('Serviço atualizado');
      queryClient.invalidateQueries({ queryKey: ['services'] });
      setOpen(false);
      setEditing(null);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/services/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      toast.success('Serviço removido');
      queryClient.invalidateQueries({ queryKey: ['services'] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const services = useMemo(() => data?.services ?? [], [data]);
  const professionals = useMemo(() => professionalsData?.professionals ?? [], [professionalsData]);
  const selectedProfessionalIds = form.watch('professionalIds') ?? [];

  const openForCreate = () => {
    setEditing(null);
    form.reset({ name: '', durationMinutes: 30, priceCents: undefined, professionalIds: [] });
    setOpen(true);
  };

  const openForEdit = (service: Service) => {
    setEditing(service);
    form.reset({
      name: service.name,
      durationMinutes: service.durationMinutes,
      priceCents: service.priceCents ?? undefined,
      professionalIds: service.professionalIds ?? [],
    });
    setOpen(true);
  };

  const onSubmit = (values: ServiceForm) => {
    if (editing?.id) {
      updateMutation.mutate({ ...values, id: editing.id });
    } else {
      createMutation.mutate(values);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">Serviços</h2>
          <p className="text-sm text-muted-foreground">
            Cadastre serviços e defina o tempo de cada atendimento
          </p>
        </div>
        <Button onClick={openForCreate}>Novo serviço</Button>
      </div>

      <div className="space-y-3 sm:hidden">
        {services.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum serviço encontrado.</p>
        )}
        {services.map((service) => (
          <div key={service.id} className="qs-card p-4">
            <p className="text-sm font-semibold">{service.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Duração: {service.durationMinutes} min
            </p>
            <p className="text-xs text-muted-foreground">
              Preço: {service.priceCents ? `R$ ${(service.priceCents / 100).toFixed(2)}` : '-'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => openForEdit(service)}>
                Editar
              </Button>
              <Button variant="ghost" size="sm" onClick={() => deleteMutation.mutate(service.id)}>
                Remover
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden sm:block">
        <Table className="min-w-[640px]">
          <TableHeader>
            <TableRow>
              <TableHead>Serviço</TableHead>
              <TableHead>Duração</TableHead>
              <TableHead>Preço</TableHead>
              <TableHead>Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {services.map((service) => (
              <TableRow key={service.id}>
                <TableCell className="font-medium">{service.name}</TableCell>
                <TableCell>{service.durationMinutes} min</TableCell>
                <TableCell>
                  {service.priceCents ? `R$ ${(service.priceCents / 100).toFixed(2)}` : '-'}
                </TableCell>
                <TableCell className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => openForEdit(service)}>
                    Editar
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => deleteMutation.mutate(service.id)}>
                    Remover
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
            <DialogTitle>{editing ? 'Editar serviço' : 'Novo serviço'}</DialogTitle>
          </DialogHeader>
          <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input {...form.register('name')} />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Duração (minutos)</Label>
                <Input type="number" {...form.register('durationMinutes')} />
                {form.formState.errors.durationMinutes && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.durationMinutes.message}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label>Preço (centavos)</Label>
                <Input type="number" {...form.register('priceCents')} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Profissionais</Label>
              <div className="grid gap-2 sm:grid-cols-2">
                {professionals.map((professional) => {
                  const checked = selectedProfessionalIds.includes(professional.id);
                  return (
                    <label key={professional.id} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(value) => {
                          const current = form.getValues('professionalIds') || [];
                          if (value === true) {
                            form.setValue('professionalIds', [...current, professional.id]);
                          } else {
                            form.setValue(
                              'professionalIds',
                              current.filter((id) => id !== professional.id),
                            );
                          }
                        }}
                      />
                      {professional.name}
                    </label>
                  );
                })}
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" type="button" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {editing ? 'Salvar' : 'Criar'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
