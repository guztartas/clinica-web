'use client';

import { useMemo, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { PASSWORD_MIN_LENGTH, userUpdateSchema } from '@quick-schedule/shared';
import type { Role } from '@quick-schedule/shared';
import type { z } from 'zod';
import { apiFetch } from '@/lib/fetcher';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

const roleLabel: Record<Role, string> = {
  ADMIN: 'Admin',
  STAFF: 'Equipe',
};

type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
};

type UserForm = z.infer<typeof userUpdateSchema> & {
  id?: string;
  password?: string;
};

const defaultRole: Role = 'STAFF';

export default function UsersPage() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);

  const { data } = useQuery({
    queryKey: ['users'],
    queryFn: () => apiFetch<{ users: User[] }>('/api/users'),
  });

  const form = useForm<UserForm>({
    resolver: zodResolver(userUpdateSchema),
    defaultValues: {
      name: '',
      email: '',
      role: defaultRole,
      password: '',
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: UserForm) =>
      apiFetch('/api/users', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      toast.success('Usuário criado');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setOpen(false);
      form.reset({ name: '', email: '', role: defaultRole, password: '' });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: UserForm) =>
      apiFetch(`/api/users/${payload.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      toast.success('Usuário atualizado');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setOpen(false);
      setEditing(null);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/users/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      toast.success('Usuário removido');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const users = useMemo(() => data?.users ?? [], [data]);
  const currentUserId = session?.user?.id;
  const selectedRole = form.watch('role', editing?.role ?? defaultRole) ?? defaultRole;

  const openForCreate = () => {
    setEditing(null);
    form.reset({ name: '', email: '', role: defaultRole, password: '' });
    setOpen(true);
  };

  const openForEdit = (user: User) => {
    setEditing(user);
    form.reset({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      password: '',
    });
    setOpen(true);
  };

  const onSubmit = (values: UserForm) => {
    if (!editing && !values.password) {
      form.setError('password', {
        message: `Senha obrigatória (mínimo ${PASSWORD_MIN_LENGTH} caracteres)`,
      });
      return;
    }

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
          <h2 className="text-xl font-semibold">Usuários</h2>
          <p className="text-sm text-muted-foreground">Gestão de acessos</p>
        </div>
        <Button onClick={openForCreate}>Novo usuário</Button>
      </div>

      <div className="space-y-3 sm:hidden">
        {users.length === 0 && <p className="text-sm text-muted-foreground">Nenhum usuário encontrado.</p>}
        {users.map((user) => {
          const isSelf = user.id === currentUserId;
          return (
            <div key={user.id} className="qs-card p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">{user.name}</p>
                <Badge variant={user.role === 'ADMIN' ? 'default' : 'secondary'}>
                  {roleLabel[user.role]}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Email: {user.email}</p>
              {isSelf && <p className="text-xs text-muted-foreground">Você</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => openForEdit(user)}>
                  Editar
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isSelf}
                  onClick={() => deleteMutation.mutate(user.id)}
                >
                  Remover
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="hidden sm:block">
        <Table className="min-w-[640px]">
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Perfil</TableHead>
              <TableHead>Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => {
              const isSelf = user.id === currentUserId;
              return (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.name}</TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    <Badge variant={user.role === 'ADMIN' ? 'default' : 'secondary'}>
                      {roleLabel[user.role]}
                    </Badge>
                  </TableCell>
                  <TableCell className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => openForEdit(user)}>
                      Editar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isSelf}
                      onClick={() => deleteMutation.mutate(user.id)}
                    >
                      Remover
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar usuário' : 'Novo usuário'}</DialogTitle>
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
              <Label>Perfil</Label>
              <div className="grid gap-2 sm:grid-cols-2">
                {(['ADMIN', 'STAFF'] as Role[]).map((role) => (
                  <label
                    key={role}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-card/60 px-3 py-2 text-sm transition hover:border-primary/50"
                  >
                    <input
                      type="radio"
                      value={role}
                      className="h-4 w-4 accent-primary"
                      checked={selectedRole === role}
                      onChange={() => form.setValue('role', role, { shouldDirty: true })}
                    />
                    <span className="font-medium">{roleLabel[role]}</span>
                  </label>
                ))}
              </div>
              {form.formState.errors.role && (
                <p className="text-xs text-destructive">{form.formState.errors.role.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Senha</Label>
              <Input type="password" {...form.register('password')} />
              <p className="text-xs text-muted-foreground">
                {editing
                  ? 'Deixe em branco para manter a senha atual.'
                  : `Mínimo de ${PASSWORD_MIN_LENGTH} caracteres.`}
              </p>
              {form.formState.errors.password && (
                <p className="text-xs text-destructive">{form.formState.errors.password.message}</p>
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
