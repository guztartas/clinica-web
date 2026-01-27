'use client';

import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/fetcher';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

type DashboardData = {
  totals: {
    today: number;
    confirmed: number;
    canceled: number;
    noShow: number;
  };
  upcoming: {
    id: string;
    patientName: string;
    professionalName: string;
    serviceName: string;
    startTime: string;
  }[];
};

export default function DashboardPage() {
  const { data } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => apiFetch<DashboardData>('/api/dashboard'),
  });

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardDescription>Agendamentos hoje</CardDescription>
            <CardTitle>{data?.totals.today ?? 0}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Confirmados</CardDescription>
            <CardTitle>{data?.totals.confirmed ?? 0}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Cancelados</CardDescription>
            <CardTitle>{data?.totals.canceled ?? 0}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>No-show</CardDescription>
            <CardTitle>{data?.totals.noShow ?? 0}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Próximos atendimentos</CardTitle>
          <CardDescription>Resumo da agenda de hoje</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {data?.upcoming?.length ? (
              data.upcoming.map((item) => (
                <div
                  key={item.id}
                  className="qs-card flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold">{item.patientName}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.serviceName} com {item.professionalName}
                    </p>
                  </div>
                  <Badge variant="secondary" className="w-fit">
                    {item.startTime}
                  </Badge>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">Sem atendimentos futuros hoje.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
