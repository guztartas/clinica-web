#!/usr/bin/env node
import { createHmac } from 'node:crypto';

const baseUrl = process.env.APP_BASE_URL || 'http://localhost:3000';
const clinicSlug = process.env.SMOKE_CLINIC_SLUG || 'demo';
const secret = process.env.PUBLIC_LINK_SECRET || process.env.NEXTAUTH_SECRET || '';

const BOOKING_START_OFFSET_DAYS = 3;
const BOOKING_SEARCH_DAYS = 7;
const RESCHEDULE_START_OFFSET_DAYS = 5;
const RESCHEDULE_SEARCH_DAYS = 10;

if (!secret) {
  console.error('PUBLIC_LINK_SECRET or NEXTAUTH_SECRET is required for smoke test.');
  process.exit(1);
}

const headers = { 'Content-Type': 'application/json' };

async function requestJson(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    const message = data?.error || `HTTP ${res.status}`;
    throw new Error(message);
  }
  return data.data;
}

function createToken(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${signature}`;
}

function addDays(date, days) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function formatIsoDate(date) {
  return date.toISOString().slice(0, 10);
}

function pickSlot(slots) {
  if (!slots.length) return null;
  return slots[0];
}

async function findSlot({
  serviceId,
  professionalId,
  startOffsetDays,
  days,
}) {
  for (let offset = 0; offset < days; offset += 1) {
    const date = formatIsoDate(addDays(new Date(), startOffsetDays + offset));
    const availability = await requestJson(
      `/api/public/availability?${new URLSearchParams({
        clinicSlug,
        serviceId,
        date,
        ...(professionalId ? { professionalId } : {}),
      }).toString()}`,
    );
    const slot = pickSlot(availability.slots || []);
    if (slot) {
      return { slot, date };
    }
  }
  return null;
}

async function main() {
  console.log('Smoke test: start');

  const clinicData = await requestJson(`/api/public/clinic?slug=${encodeURIComponent(clinicSlug)}`);
  if (!clinicData?.services?.length) {
    throw new Error('No services available for clinic');
  }

  const service = clinicData.services[0];
  const bookingCandidate = await findSlot({
    serviceId: service.id,
    startOffsetDays: BOOKING_START_OFFSET_DAYS,
    days: BOOKING_SEARCH_DAYS,
  });

  if (!bookingCandidate) {
    throw new Error('No available slots found for booking');
  }

  const bookingPayload = {
    clinicSlug,
    serviceId: service.id,
    startAtUtc: bookingCandidate.slot.startAtUtc,
    patientName: 'Paciente Smoke',
    patientPhone: '+5511999990001',
    patientEmail: 'smoke@demo.com',
    patientDocument: '12345678909',
    whatsappOptIn: true,
  };

  const booking = await requestJson('/api/public/book', {
    method: 'POST',
    body: JSON.stringify(bookingPayload),
  });

  if (!booking?.appointmentId) {
    throw new Error('Booking did not return appointmentId');
  }

  const token = createToken({
    appointmentId: booking.appointmentId,
    clinicSlug,
    iat: Date.now(),
  });

  const manage = await requestJson(`/api/public/manage?token=${encodeURIComponent(token)}`);
  if (!manage?.appointment?.id) {
    throw new Error('Manage endpoint failed');
  }

  const rescheduleCandidate = await findSlot({
    serviceId: manage.appointment.serviceId,
    professionalId: manage.appointment.professionalId,
    startOffsetDays: RESCHEDULE_START_OFFSET_DAYS,
    days: RESCHEDULE_SEARCH_DAYS,
  });

  if (rescheduleCandidate) {
    await requestJson('/api/public/manage/reschedule', {
      method: 'POST',
      body: JSON.stringify({
        token,
        startAtUtc: rescheduleCandidate.slot.startAtUtc,
        professionalId: manage.appointment.professionalId,
      }),
    });
  } else {
    console.warn('No slots for reschedule. Skipping reschedule step.');
  }

  const cancelResult = await requestJson('/api/public/manage/cancel', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });

  console.log('Smoke test: ok', {
    appointmentId: booking.appointmentId,
    canceled: Boolean(cancelResult),
  });
}

main().catch((error) => {
  console.error('Smoke test failed:', error.message);
  process.exit(1);
});
