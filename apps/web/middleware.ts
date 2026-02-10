import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/api')) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/login') || pathname.startsWith('/book')) {
    return NextResponse.next();
  }

  const authSecret = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET;
  const token =
    (await getToken({ req: request, secret: authSecret, secureCookie: true })) ||
    (await getToken({ req: request, secret: authSecret, secureCookie: false }));
  if (!token) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('from', pathname);
    return NextResponse.redirect(loginUrl);
  }

  const adminOnlyRoutes = ['/settings', '/users'];
  if (adminOnlyRoutes.some((route) => pathname.startsWith(route))) {
    if (token.role !== 'ADMIN') {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
