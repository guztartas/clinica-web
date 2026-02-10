'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format, subDays } from 'date-fns';
import { apiFetch } from '@/lib/fetcher';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

type ReportsResponse = {
  totals: {
    appointments: number;
    confirmed: number;
    noShow: number;
    revenueCents: number;
  };
};

export default function ReportsPage() {
  const [from, setFrom] = useState(format(subDays(new Date(), 7), 'yyyy-MM-dd'));
  const [to, setTo] = useState(format(new Date(), 'yyyy-MM-dd'));

  const { data } = useQuery<ReportsResponse>({
    queryKey: ['reports', from, to],
    queryFn: () => apiFetch<ReportsResponse>(`/api/reports?from=${from}&to=${to}`),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">Relatórios</h2>
          <p className="text-sm text-muted-foreground">Indicadores essenciais</p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <Input
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            className="w-full sm:w-auto"
          />
          <Input
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
            className="w-full sm:w-auto"
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle>Total de agendamentos</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{data?.totals?.appointments ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Confirmados</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{data?.totals?.confirmed ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>No-show</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{data?.totals?.noShow ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Receita estimada</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">
              R$ {((data?.totals?.revenueCents ?? 0) / 100).toFixed(2)}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
