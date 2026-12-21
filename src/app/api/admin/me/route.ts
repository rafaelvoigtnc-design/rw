import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
// Middleware já exige token admin válido nesta rota.
export async function GET() { return NextResponse.json({ ok: true }); }
