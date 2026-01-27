export const REMINDER_QUEUE_NAME = 'reminders';

export const MINUTES_PER_HOUR = 60;
export const SECONDS_PER_MINUTE = 60;
export const MS_PER_SECOND = 1000;
export const MS_PER_HOUR = MINUTES_PER_HOUR * SECONDS_PER_MINUTE * MS_PER_SECOND;
export const CANCEL_CUTOFF_HOURS = 18;
export const CANCEL_CUTOFF_MS = CANCEL_CUTOFF_HOURS * MS_PER_HOUR;

export const REMINDER_TEMPLATE_VARS = [
  'patientName',
  'serviceName',
  'professionalName',
  'dateLocal',
  'timeLocal',
  'clinicName',
  'manageUrl',
];

export const PASSWORD_MIN_LENGTH = 6;
