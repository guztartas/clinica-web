import { NextResponse } from 'next/server';
import type { ApiError, ApiResponse } from '@quick-schedule/shared';

export function ok<T>(data: T, init?: ResponseInit) {
  const body: ApiResponse<T> = { ok: true, data };
  return NextResponse.json(body, init);
}

export function fail(message: string, status = 400, details?: unknown) {
  const body: ApiError = { ok: false, error: message, details };
  return NextResponse.json(body, { status });
}
