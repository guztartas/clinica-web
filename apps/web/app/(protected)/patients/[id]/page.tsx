'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/fetcher';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

export default function PatientDetailPage() {
  const params = useParams<{ id: string }>();
  const patientId = params?.id as string;

  type Patient = {
    id: string;
    name: string;
    phone: string;
    email?: string | null;
    document?: string | null;
    notes?: string | null;
  };

  type AppointmentHistory = {
    id: string;
    startLocal: string;
    serviceName: string;
    professionalName: string;
    status: string;
  };

  const { data } = useQuery<{ patient: Patient; appointments: AppointmentHistory[] }>({
    queryKey: ['patient', patientId],
    queryFn: () => apiFetch<{ patient: Patient; appointments: AppointmentHistory[] }>(`/api/patients/${patientId}`),
  });

  const patient = data?.patient;
  const appointments = data?.appointments ?? [];

  if (!patient) {
    return <p className="text-sm text-muted-foreground">Carregando...</p>;
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{patient.name}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Telefone</p>
              <p className="text-sm font-medium">{patient.phone}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Email</p>
              <p className="text-sm font-medium">{patient.email ?? '-'}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Documento</p>
              <p className="text-sm font-medium">{patient.document ?? '-'}</p>
            </div>
            <div className="md:col-span-2">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Notas</p>
              <p className="text-sm">{patient.notes ?? 'Sem notas'}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Historico de atendimentos</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3 sm:hidden">
            {appointments.length === 0 && (
              <p className="text-sm text-muted-foreground">Sem historico ainda.</p>
            )}
            {appointments.map((appointment) => (
              <div key={appointment.id} className="qs-card p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold">{appointment.startLocal}</p>
                  <Badge variant="secondary" className="w-fit">
                    {appointment.status}
                  </Badge>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">{appointment.serviceName}</p>
                <p className="text-xs text-muted-foreground">{appointment.professionalName}</p>
              </div>
            ))}
          </div>

          <div className="hidden sm:block">
            <Table className="min-w-[560px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Serviço</TableHead>
                  <TableHead>Profissional</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
            {appointments.map((appointment) => (
                  <TableRow key={appointment.id}>
                    <TableCell>{appointment.startLocal}</TableCell>
                    <TableCell>{appointment.serviceName}</TableCell>
                    <TableCell>{appointment.professionalName}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{appointment.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
