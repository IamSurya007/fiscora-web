import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { safeRedirectPath } from './lib/redirect';

// Routes that require authentication
const protectedPaths = ['/dashboard', '/expenses', '/budgets', '/loans', '/investments', '/accounts', '/bills', '/review', '/networth', '/business', '/tax', '/customers', '/settings', '/orbit-demo'];
// Routes only accessible when NOT authenticated
const authPaths = ['/login'];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Check for session cookie set by the client after Firebase sign-in
  const sessionCookie = request.cookies.get('fiscora-session')?.value || request.cookies.get('spendly-session')?.value;

  const isProtected = protectedPaths.some(
    (p) => pathname === p || pathname.startsWith(p + '/')
  );
  const isAuthRoute = authPaths.some((p) => pathname.startsWith(p));

  if (isProtected && !sessionCookie) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname + request.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthRoute && sessionCookie) {
    const target = safeRedirectPath(request.nextUrl.searchParams.get('redirect'));
    return NextResponse.redirect(new URL(target, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico and other metadata files
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
