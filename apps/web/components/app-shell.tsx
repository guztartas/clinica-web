'use client';

import { useMemo, type ComponentType } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import type { Role } from '@quick-schedule/shared';
import { brand } from '@/config/brand';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
import { apiFetch } from '@/lib/fetcher';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const navItems: Array<{
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  roles?: Role[];
}> = [
  { href: '/dashboard', label: 'Dashboard', icon: brand.icons.dashboard },
  { href: '/appointments', label: 'Agenda', icon: brand.icons.appointments },
  { href: '/patients', label: 'Pacientes', icon: brand.icons.patients },
  { href: '/professionals', label: 'Profissionais', icon: brand.icons.professionals },
  { href: '/services', label: 'Serviços', icon: brand.icons.services },
  { href: '/care', label: 'Cuidados', icon: brand.icons.care },
  { href: '/reports', label: 'Relatórios', icon: brand.icons.reports },
  { href: '/users', label: 'Usuários', icon: brand.icons.users, roles: ['ADMIN'] },
  { href: '/settings', label: 'Configurações', icon: brand.icons.settings, roles: ['ADMIN'] },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { data: clinicData } = useQuery({
    queryKey: ['settings-clinic'],
    queryFn: () => apiFetch<{ clinic: { name: string } }>('/api/settings/clinic'),
  });
  const clinicName = clinicData?.clinic?.name ?? 'Clínica';
  const role = (session?.user?.role as Role | undefined) ?? undefined;
  const visibleNavItems = useMemo(
    () =>
      navItems.filter((item) =>
        item.roles ? (role ? item.roles.includes(role) : false) : true,
      ),
    [role],
  );

  return (
    <div className="app-shell min-h-screen">
      <div className="mx-auto flex min-h-screen max-w-[1400px] gap-6 px-4 py-4 sm:px-6 sm:py-6">
        <aside className="hidden w-64 flex-col gap-6 qs-panel p-5 lg:flex">
          <div className="flex items-center gap-3 rounded-2xl bg-secondary/70 px-4 py-3 text-lg font-semibold shadow-sm">
            <span className="rounded-lg bg-primary px-2 py-1 text-sm font-bold text-primary-foreground">
              {brand.logo}
            </span>
            <div>
              <p className="text-sm uppercase tracking-[0.2em] text-muted-foreground">SaaS</p>
              <p className="text-base font-semibold">{brand.name}</p>
            </div>
          </div>
          <nav className="flex flex-1 flex-col gap-2">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition',
                    active
                      ? 'bg-primary text-primary-foreground shadow-glow before:absolute before:left-1 before:top-1/2 before:h-5 before:w-1 before:-translate-y-1/2 before:rounded-full before:bg-primary-foreground/70'
                      : 'text-muted-foreground hover:bg-muted/60',
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="qs-card p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Workspace
            </p>
            <p className="text-sm font-semibold">{clinicName}</p>
            <p className="mt-1 text-xs font-medium text-muted-foreground">ID</p>
            <p className="text-xs text-muted-foreground break-all font-mono">
              {session?.user?.clinicId ?? '—'}
            </p>
            <p className="text-xs text-muted-foreground">{session?.user?.email}</p>
          </div>
        </aside>

        <div className="flex flex-1 flex-col gap-6">
          <div className="flex flex-col gap-4 lg:hidden">
            <div className="flex items-center justify-between qs-panel p-4">
              <div className="flex items-center gap-3">
                <span className="rounded-lg bg-primary px-2 py-1 text-sm font-bold text-primary-foreground">
                  {brand.logo}
                </span>
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                    {brand.name}
                  </p>
                  <p className="text-sm font-semibold">{clinicName}</p>
                </div>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary">Menu</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {visibleNavItems.map((item) => (
                    <DropdownMenuItem key={item.href}>
                      <Link href={item.href} className="w-full">
                        {item.label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground">
                Operação diária
              </p>
              <h1 className="text-2xl font-semibold">Painel da Clínica</h1>
            </div>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary">{session?.user?.name ?? 'Conta'}</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem disabled>
                    {session?.user?.email ?? 'usuário'}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => signOut({ callbackUrl: '/login' })}>
                    Sair
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          <main className="flex-1 qs-panel p-4 shadow-sm sm:p-6 qs-enter">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
