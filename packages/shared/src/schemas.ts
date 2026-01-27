import { z } from 'zod';
import { isValidCpf, normalizeDocument } from './document';
import { PASSWORD_MIN_LENGTH } from './constants';

const optionalEmail = z
  .string()
  .trim()
  .email('Email inválido')
  .optional()
  .or(z.literal(''))
  .transform((value) => (value ? value : undefined));

const optionalString = z
  .string()
  .trim()
  .optional()
  .or(z.literal(''))
  .transform((value) => (value ? value : undefined));

const optionalDocument = z
  .string()
  .trim()
  .optional()
  .or(z.literal(''))
  .transform((value) => (value ? normalizeDocument(value) : undefined))
  .refine((value) => !value || isValidCpf(value), 'Documento inválido');

const requiredDocument = z
  .string()
  .trim()
  .transform((value) => normalizeDocument(value))
  .refine((value) => isValidCpf(value), 'Documento inválido');

const timeRegex = /^\d{2}:\d{2}$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const roleSchema = z.enum(['ADMIN', 'STAFF']);

const optionalPassword = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Senha deve ter no mínimo ${PASSWORD_MIN_LENGTH} caracteres`)
  .optional()
  .or(z.literal(''))
  .transform((value) => (value ? value : undefined));

export const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z
    .string()
    .min(PASSWORD_MIN_LENGTH, `Senha deve ter no mínimo ${PASSWORD_MIN_LENGTH} caracteres`),
});

export const patientSchema = z.object({
  name: z.string().min(1, 'Nome obrigatório'),
  phone: z.string().min(6, 'Telefone obrigatório'),
  email: optionalEmail,
  document: optionalDocument,
  notes: optionalString,
});

export const professionalSchema = z.object({
  name: z.string().min(1, 'Nome obrigatório'),
  email: optionalEmail,
  phone: optionalString,
  serviceIds: z.array(z.string()).optional(),
});

export const serviceSchema = z.object({
  name: z.string().min(1, 'Nome obrigatório'),
  durationMinutes: z.coerce.number().min(5, 'Mínimo 5 minutos'),
  priceCents: z.preprocess(
    (value) => (value === '' || value === null || value === undefined ? undefined : Number(value)),
    z.number().int().nonnegative().optional(),
  ),
  professionalIds: z.array(z.string()).optional(),
});

export const appointmentCreateSchema = z.object({
  patientId: z.string().min(1),
  professionalId: z.string().min(1),
  serviceId: z.string().min(1),
  startAtUtc: z.string().datetime(),
  notes: optionalString,
});

export const appointmentRescheduleSchema = z.object({
  startAtUtc: z.string().datetime(),
  professionalId: z.string().optional(),
});

export const appointmentCompleteSchema = z.object({
  notes: optionalString,
  followUp: z
    .object({
      dueAtUtc: z.string().datetime(),
      notes: optionalString,
    })
    .optional(),
});

export const availabilityQuerySchema = z.object({
  clinicSlug: z.string().min(1),
  serviceId: z.string().min(1),
  professionalId: z.string().optional(),
  date: z.string().regex(dateRegex, 'Formato de data inválido'),
});

export const bookingSchema = z.object({
  clinicSlug: z.string().min(1),
  serviceId: z.string().min(1),
  professionalId: z.string().optional(),
  startAtUtc: z.string().datetime(),
  patientName: z.string().min(1),
  patientPhone: z.string().min(6),
  patientEmail: optionalEmail,
  patientDocument: requiredDocument,
  whatsappOptIn: z.boolean(),
});

export const userCreateSchema = z.object({
  name: z.string().min(1, 'Nome obrigatório'),
  email: z.string().trim().email('Email inválido'),
  role: roleSchema,
  password: z
    .string()
    .min(PASSWORD_MIN_LENGTH, `Senha deve ter no mínimo ${PASSWORD_MIN_LENGTH} caracteres`),
});

export const userUpdateSchema = z.object({
  name: z.string().min(1, 'Nome obrigatório'),
  email: z.string().trim().email('Email inválido'),
  role: roleSchema,
  password: optionalPassword,
});

export const reportQuerySchema = z.object({
  from: z.string().regex(dateRegex, 'Formato inválido'),
  to: z.string().regex(dateRegex, 'Formato inválido'),
});

export const clinicSettingsSchema = z.object({
  name: z.string().min(1),
  timezone: z.string().min(1),
});

export const reminderSettingsSchema = z.object({
  enabledWhatsapp: z.boolean(),
  enabledEmail: z.boolean(),
  templateH24: z.string().min(1),
  templateH6: z.string().min(1),
  requireOptIn: z.boolean(),
});

export const workingHoursSchema = z.object({
  hours: z.array(
    z.object({
      weekday: z.number().min(0).max(6),
      startTime: z.string().regex(timeRegex, 'Horário inválido'),
      endTime: z.string().regex(timeRegex, 'Horário inválido'),
    }),
  ),
});

export const holidaySchema = z.object({
  date: z.string().regex(dateRegex, 'Formato inválido'),
  name: optionalString,
});

export const publicManageQuerySchema = z.object({
  token: z.string().min(1),
});

export const publicCancelSchema = z.object({
  token: z.string().min(1),
});

export const publicRescheduleSchema = z.object({
  token: z.string().min(1),
  startAtUtc: z.string().datetime(),
  professionalId: z.string().optional(),
});
