import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
// Rota antiga expunha todos os clientes sem login. Fechada: use /api/admin/clientes.
export async function GET() {
  return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
}
