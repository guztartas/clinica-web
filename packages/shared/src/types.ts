export type Role = 'ADMIN' | 'STAFF';

export type AppointmentStatus = 'CONFIRMED' | 'CANCELED' | 'NO_SHOW' | 'COMPLETED';

export type ReminderType = 'H24' | 'H6';

export type ReminderStatus = 'PENDING' | 'SENT' | 'SKIPPED' | 'FAILED';

export type FollowUpStatus = 'OPEN' | 'DONE';

export type ApiResponse<T> = {
  ok: true;
  data: T;
};

export type ApiError = {
  ok: false;
  error: string;
  details?: unknown;
};

export type ReminderTemplateVars = {
  patientName: string;
  serviceName: string;
  professionalName: string;
  dateLocal: string;
  timeLocal: string;
  clinicName: string;
  manageUrl: string;
};
