'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { professionalSchema } from '@quick-schedule/shared';
import type { z } from 'zod';
import { apiFetch } from '@/lib/fetcher';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';

const schema = professionalSchema;

type ProfessionalForm = z.infer<typeof schema> & { id?: string };

type Professional = {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  serviceIds: string[];
};

type Service = {
  id: string;
  name: string;
};

export default function ProfessionalsPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Professional | null>(null);

  const { data } = useQuery({
    queryKey: ['professionals'],
    queryFn: () => apiFetch<{ professionals: Professional[] }>('/api/professionals'),
  });

  const { data: servicesData } = useQuery({
    queryKey: ['services'],
    queryFn: () => apiFetch<{ services: Service[] }>('/api/services'),
  });

  const form = useForm<ProfessionalForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      serviceIds: [],
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: ProfessionalForm) =>
      apiFetch('/api/professionals', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      toast.success('Profissional criado');
      queryClient.invalidateQueries({ queryKey: ['professionals'] });
      setOpen(false);
      form.reset();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: ProfessionalForm) =>
      apiFetch(`/api/professionals/${payload.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      toast.success('Profissional atualizado');
      queryClient.invalidateQueries({ queryKey: ['professionals'] });
      setOpen(false);
      setEditing(null);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/professionals/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      toast.success('Profissional removido');
      queryClient.invalidateQueries({ queryKey: ['professionals'] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const professionals = useMemo(() => data?.professionals ?? [], [data]);
  const services = useMemo(() => servicesData?.services ?? [], [servicesData]);
  const serviceNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const service of services) {
      map.set(service.id, service.name);
    }
    return map;
  }, [services]);
  const selectedServiceIds = form.watch('serviceIds') ?? [];

  const openForCreate = () => {
    setEditing(null);
    form.reset({ name: '', email: '', phone: '', serviceIds: [] });
    setOpen(true);
  };

  const openForEdit = (professional: Professional) => {
    setEditing(professional);
    form.reset({
      name: professional.name,
      email: professional.email ?? '',
      phone: professional.phone ?? '',
      serviceIds: professional.serviceIds ?? [],
    });
    setOpen(true);
  };

  const onSubmit = (values: ProfessionalForm) => {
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
          <h2 className="text-xl font-semibold">Profissionais</h2>
          <p className="text-sm text-muted-foreground">Equipe clínica</p>
        </div>
        <Button onClick={openForCreate}>Novo profissional</Button>
      </div>

      <div className="space-y-3 sm:hidden">
        {professionals.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum profissional encontrado.</p>
        )}
        {professionals.map((professional) => (
          <div key={professional.id} className="qs-card p-4">
            <p className="text-sm font-semibold">{professional.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">Email: {professional.email ?? '-'}</p>
            <p className="text-xs text-muted-foreground">Telefone: {professional.phone ?? '-'}</p>
            <p className="text-xs text-muted-foreground">
              Serviços:{' '}
              {professional.serviceIds?.length
                ? professional.serviceIds
                    .map((id) => serviceNameById.get(id))
                    .filter(Boolean)
                    .join(', ')
                : '-'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => openForEdit(professional)}>
                Editar
              </Button>
              <Button variant="ghost" size="sm" onClick={() => deleteMutation.mutate(professional.id)}>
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
              <TableHead>Nome</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Telefone</TableHead>
              <TableHead>Serviços</TableHead>
              <TableHead>Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {professionals.map((professional) => (
              <TableRow key={professional.id}>
                <TableCell className="font-medium">{professional.name}</TableCell>
                <TableCell>{professional.email ?? '-'}</TableCell>
                <TableCell>{professional.phone ?? '-'}</TableCell>
                <TableCell>
                  {professional.serviceIds?.length
                    ? professional.serviceIds
                        .map((id) => serviceNameById.get(id))
                        .filter(Boolean)
                        .join(', ')
                    : '-'}
                </TableCell>
                <TableCell className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => openForEdit(professional)}>
                    Editar
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => deleteMutation.mutate(professional.id)}>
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
            <DialogTitle>{editing ? 'Editar profissional' : 'Novo profissional'}</DialogTitle>
          </DialogHeader>
          <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input {...form.register('name')} />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input {...form.register('email')} />
              {form.formState.errors.email && (
                <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Telefone</Label>
              <Input {...form.register('phone')} />
            </div>
            <div className="space-y-2">
              <Label>Serviços realizados</Label>
              {services.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Cadastre serviços antes de vincular profissionais.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {services.map((service) => {
                    const checked = selectedServiceIds.includes(service.id);
                    return (
                      <label key={service.id} className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(value) => {
                            const current = form.getValues('serviceIds') || [];
                            if (value === true) {
                              form.setValue('serviceIds', [...current, service.id], { shouldDirty: true });
                            } else {
                              form.setValue(
                                'serviceIds',
                                current.filter((id) => id !== service.id),
                                { shouldDirty: true },
                              );
                            }
                          }}
                        />
                        {service.name}
                      </label>
                    );
                  })}
                </div>
              )}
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
