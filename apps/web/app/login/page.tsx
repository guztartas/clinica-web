'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { loginSchema } from '@quick-schedule/shared';
import type { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { brand } from '@/config/brand';
import { ThemeToggle } from '@/components/theme-toggle';

const schema = loginSchema;

type FormValues = z.infer<typeof schema>;

export default function LoginPage() {
  const router = useRouter();
  const [from, setFrom] = useState('/dashboard');

  useEffect(() => {
    const nextFrom = new URLSearchParams(window.location.search).get('from') || '/dashboard';
    setFrom(nextFrom);
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (values: FormValues) => {
    const result = await signIn('credentials', {
      redirect: false,
      email: values.email,
      password: values.password,
    });

    if (result?.error) {
      toast.error(result.error || 'Não foi possível entrar');
      return;
    }

    toast.success('Bem-vindo de volta!');
    router.push(from);
  };

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 sm:py-10">
      <div className="relative mx-auto max-w-5xl qs-enter">
        <div className="absolute right-0 top-0">
          <ThemeToggle />
        </div>
        <div className="flex flex-col items-center gap-10 lg:flex-row">
        <div className="flex-1 space-y-6">
          <div className="inline-flex items-center gap-3 rounded-full border border-border bg-card/70 px-4 py-2 text-sm text-muted-foreground shadow-sm">
            <span className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
              {brand.logo}
            </span>
            Plataforma multi-tenant para atendimentos
          </div>
          <h1 className="text-4xl font-semibold leading-tight">
            Operação diária organizada em uma única agenda.
          </h1>
          <p className="text-base text-muted-foreground">
            Dashboard operacional, lembretes automatizados por WhatsApp e fluxo de
            follow-up para reduzir no-show.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="qs-card p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">24h</p>
              <p className="text-lg font-semibold">Lembretes inteligentes</p>
              <p className="text-sm text-muted-foreground">
                Agende avisos em 24h e 6h com templates personalizados.
              </p>
            </div>
            <div className="qs-card p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Care</p>
              <p className="text-lg font-semibold">Follow-up integrado</p>
              <p className="text-sm text-muted-foreground">
                Registre notas e acompanhe retornos abertos.
              </p>
            </div>
          </div>
        </div>

        <div className="w-full max-w-md qs-panel p-8 shadow-xl">
          <h2 className="text-2xl font-semibold">Entrar</h2>
          <p className="text-sm text-muted-foreground">
            Acesse a clínica com suas credenciais.
          </p>
          <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)}>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="voce@clinica.com" {...register('email')} />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <Input id="password" type="password" {...register('password')} />
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              )}
            </div>
            <Button className="w-full" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Entrando...' : 'Entrar'}
            </Button>
          </form>
        </div>
        </div>
      </div>
    </div>
  );
}
