import { parse } from 'date-fns';
import { formatInTimeZone, fromZonedTime, toZonedTime } from 'date-fns-tz';

export function formatDateLocal(dateUtc: Date, timezone: string) {
  return formatInTimeZone(dateUtc, timezone, 'dd/MM/yyyy');
}

export function formatTimeLocal(dateUtc: Date, timezone: string) {
  return formatInTimeZone(dateUtc, timezone, 'HH:mm');
}

export function formatDateTimeLocal(dateUtc: Date, timezone: string) {
  return formatInTimeZone(dateUtc, timezone, 'dd/MM/yyyy HH:mm');
}

export function toUtcFromLocalDateTime(
  date: string,
  time: string,
  timezone: string,
): Date {
  const parsed = parse(`${date} ${time}`, 'yyyy-MM-dd HH:mm', new Date());
  return fromZonedTime(parsed, timezone);
}

export function toZonedDate(dateUtc: Date, timezone: string): Date {
  return toZonedTime(dateUtc, timezone);
}

export function getWeekday(date: Date, timezone: string): number {
  const zoned = toZonedTime(date, timezone);
  return zoned.getDay();
}

export function addMinutesToUtc(dateUtc: Date, minutes: number): Date {
  return new Date(dateUtc.getTime() + minutes * 60 * 1000);
}
