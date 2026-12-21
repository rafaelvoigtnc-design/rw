import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith('/api/admin/') && pathname !== '/api/admin/login') {
    const bearer = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    const token = bearer || request.cookies.get('admin_token')?.value;
    const secret = process.env.JWT_SECRET;
    if (!token || !secret) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }
    try {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
      if (payload.type !== 'admin') throw new Error('not admin');
    } catch {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }
  }
  return NextResponse.next();
}

export const config = { matcher: ['/api/admin/:path*'] };
