'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { patientSchema } from '@quick-schedule/shared';
import type { z } from 'zod';
import { apiFetch } from '@/lib/fetcher';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';

const schema = patientSchema;

type PatientForm = z.infer<typeof schema> & { id?: string };

type Patient = {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  document?: string | null;
  notes?: string | null;
};

export default function PatientsPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Patient | null>(null);

  const { data } = useQuery({
    queryKey: ['patients'],
    queryFn: () => apiFetch<{ patients: Patient[] }>('/api/patients'),
  });

  const form = useForm<PatientForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      phone: '',
      email: '',
      document: '',
      notes: '',
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: PatientForm) =>
      apiFetch<Patient>('/api/patients', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      toast.success('Paciente criado');
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      setOpen(false);
      form.reset();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: PatientForm) =>
      apiFetch<Patient>(`/api/patients/${payload.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      toast.success('Paciente atualizado');
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      setOpen(false);
      setEditing(null);
      form.reset();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/patients/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      toast.success('Paciente removido');
      queryClient.invalidateQueries({ queryKey: ['patients'] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const patients = useMemo(() => data?.patients ?? [], [data]);

  const openForCreate = () => {
    setEditing(null);
    form.reset({ name: '', phone: '', email: '', document: '', notes: '' });
    setOpen(true);
  };

  const openForEdit = (patient: Patient) => {
    setEditing(patient);
    form.reset({
      name: patient.name,
      phone: patient.phone,
      email: patient.email ?? '',
      document: patient.document ?? '',
      notes: patient.notes ?? '',
    });
    setOpen(true);
  };

  const onSubmit = (values: PatientForm) => {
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
          <h2 className="text-xl font-semibold">Pacientes</h2>
          <p className="text-sm text-muted-foreground">Cadastro e historico</p>
        </div>
        <Button onClick={openForCreate}>Novo paciente</Button>
      </div>

      <div className="space-y-3 sm:hidden">
        {patients.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum paciente encontrado.</p>
        )}
        {patients.map((patient) => (
          <div key={patient.id} className="qs-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{patient.name}</p>
                <p className="text-xs text-muted-foreground">{patient.phone}</p>
              </div>
              <p className="text-xs text-muted-foreground">{patient.document ?? '-'}</p>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Email: {patient.email ?? '-'}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => openForEdit(patient)}>
                Editar
              </Button>
              <Button variant="ghost" size="sm" onClick={() => deleteMutation.mutate(patient.id)}>
                Remover
              </Button>
              <Button variant="secondary" size="sm" asChild>
                <Link href={`/patients/${patient.id}`}>Detalhes</Link>
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden sm:block">
        <Table className="min-w-[720px]">
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Telefone</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Documento</TableHead>
              <TableHead>Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {patients.map((patient) => (
              <TableRow key={patient.id}>
                <TableCell className="font-medium">{patient.name}</TableCell>
                <TableCell>{patient.phone}</TableCell>
                <TableCell>{patient.email ?? '-'}</TableCell>
                <TableCell>{patient.document ?? '-'}</TableCell>
                <TableCell className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => openForEdit(patient)}>
                    Editar
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteMutation.mutate(patient.id)}
                  >
                    Remover
                  </Button>
                  <Button variant="secondary" size="sm" asChild>
                    <Link href={`/patients/${patient.id}`}>Detalhes</Link>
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
            <DialogTitle>{editing ? 'Editar paciente' : 'Novo paciente'}</DialogTitle>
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
              <Label>Telefone</Label>
              <Input {...form.register('phone')} />
              {form.formState.errors.phone && (
                <p className="text-xs text-destructive">{form.formState.errors.phone.message}</p>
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
              <Label>Documento (CPF)</Label>
              <Input {...form.register('document')} />
              {form.formState.errors.document && (
                <p className="text-xs text-destructive">{form.formState.errors.document.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Notas</Label>
              <Textarea {...form.register('notes')} />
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
