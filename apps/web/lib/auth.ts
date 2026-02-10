import type { NextAuthOptions } from 'next-auth';
import { getServerSession } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { prisma } from '@quick-schedule/db';
import type { Role } from '@quick-schedule/shared';
import { rateLimiter } from './rate-limit';

const authSecret = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET;

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'text' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, req) {
        const email = credentials?.email?.toLowerCase().trim();
        const password = credentials?.password;

        const forwardedFor =
          typeof req?.headers?.get === 'function'
            ? req.headers.get('x-forwarded-for')
            : (req as { headers?: Record<string, string> })?.headers?.['x-forwarded-for'];
        const realIp =
          typeof req?.headers?.get === 'function'
            ? req.headers.get('x-real-ip')
            : (req as { headers?: Record<string, string> })?.headers?.['x-real-ip'];

        const ip = forwardedFor?.split(',')[0]?.trim() || realIp || 'unknown';

        if (!rateLimiter.check(ip)) {
          throw new Error('Muitas tentativas. Tente novamente em alguns minutos.');
        }

        if (!email || !password) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user) {
          rateLimiter.recordFailure(ip);
          return null;
        }

        const passwordValid = await bcrypt.compare(password, user.passwordHash);

        if (!passwordValid) {
          rateLimiter.recordFailure(ip);
          return null;
        }

        rateLimiter.reset(ip);

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          clinicId: user.clinicId,
          role: user.role,
        };
      },
    }),
  ],
  session: {
    strategy: 'jwt',
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.clinicId = (user as { clinicId: string }).clinicId;
        token.role = (user as { role: string }).role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.clinicId = token.clinicId as string;
        session.user.role = token.role as string;
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
  },
  secret: authSecret,
};

export async function getServerAuthSession() {
  return getServerSession(authOptions);
}

export async function requireAuthSession() {
  const session = await getServerAuthSession();
  if (!session) {
    throw new Error('UNAUTHORIZED');
  }
  return session;
}

export async function requireClinicId() {
  const session = await requireAuthSession();
  return session.user.clinicId;
}

export async function requireRole(roles: Role | Role[]) {
  const session = await requireAuthSession();
  const allowed = Array.isArray(roles) ? roles : [roles];
  if (!allowed.includes(session.user.role as Role)) {
    throw new Error('FORBIDDEN');
  }
  return session;
}

export async function requireAdminSession() {
  return requireRole('ADMIN');
}
