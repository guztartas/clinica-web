'use client';

import { cn } from '@/lib/utils';

type WeekDayAppointment = {
  id: string;
  startLocal: string;
  patientName: string;
  serviceName: string;
  professionalName: string;
};

type WeekDay = {
  label: string;
  date: string;
  items: WeekDayAppointment[];
};

type WeekViewProps = {
  days: WeekDay[];
};

export function WeekView({ days }: WeekViewProps) {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {days.map((day) => (
        <div key={day.date} className="qs-card p-4">
          <p className="text-sm font-semibold">{day.label}</p>
          <div className={cn('mt-3 space-y-2', day.items.length === 0 && 'text-muted-foreground')}>
            {day.items.length === 0 ? (
              <p className="text-xs">Sem atendimentos</p>
            ) : (
              day.items.map((appointment) => (
                <div key={appointment.id} className="rounded-lg border border-border bg-card/80 px-3 py-2">
                  <p className="text-xs text-muted-foreground">{appointment.startLocal}</p>
                  <p className="text-sm font-semibold">{appointment.patientName}</p>
                  <p className="text-xs text-muted-foreground">
                    {appointment.serviceName} - {appointment.professionalName}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
