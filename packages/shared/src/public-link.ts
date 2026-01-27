import { createHmac, timingSafeEqual } from 'node:crypto';

export type ManageLinkPayload = {
  appointmentId: string;
  clinicSlug: string;
  iat: number;
};

export function getPublicLinkSecret() {
  const secret = process.env.PUBLIC_LINK_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new Error('PUBLIC_LINK_SECRET is not set');
  }
  return secret;
}

export function createManageToken(payload: ManageLinkPayload, secret: string) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${signature}`;
}

export function verifyManageToken(token: string, secret: string) {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, signature] = parts;
  const expected = createHmac('sha256', secret).update(data).digest('base64url');
  if (signature.length !== expected.length) return null;
  const ok = timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  if (!ok) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf-8')) as ManageLinkPayload;
    if (!payload?.appointmentId || !payload?.clinicSlug) return null;
    return payload;
  } catch {
    return null;
  }
}

export function buildManageUrl(baseUrl: string, clinicSlug: string, token: string) {
  const normalized = baseUrl.replace(/\/+$/, '');
  return `${normalized}/book/${clinicSlug}/manage?token=${encodeURIComponent(token)}`;
}
