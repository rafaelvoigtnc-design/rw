import { NextRequest, NextResponse } from 'next/server';
import { getAdminByEmail, createAdminRecord } from '@/lib/firebase-admin';
import { verifyPassword, createAdminToken } from '@/lib/auth';
import { hashPassword } from '@/lib/auth';

const attempts = new Map<string, { n: number; until: number }>();
export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rec = attempts.get(ip);
  if (rec && rec.until > Date.now() && rec.n >= 10) {
    return NextResponse.json({ error: 'Muitas tentativas. Aguarde alguns minutos.' }, { status: 429 });
  }
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email e senha são obrigatórios' },
        { status: 400 }
      );
    }

    // Verificar se existe admin
    let admin = await getAdminByEmail(email);

    // Se não existe admin e é o email configurado, criar seed
    if (!admin && email === process.env.ADMIN_EMAIL) {
      if (!process.env.ADMIN_PASSWORD) {
        return NextResponse.json({ error: 'Credenciais inválidas' }, { status: 401 });
      }
      const hashedPassword = await hashPassword(process.env.ADMIN_PASSWORD);
      admin = await createAdminRecord({
        id: crypto.randomUUID(),
        nome: 'Administrador',
        email: process.env.ADMIN_EMAIL,
        senha_hash: hashedPassword,
        criado_em: new Date().toISOString()
      });
    }

    if (!admin) {
      return NextResponse.json(
        { error: 'Credenciais inválidas' },
        { status: 401 }
      );
    }

    // Verificar senha
    const isValid = await verifyPassword(password, admin.senha_hash);
    
    if (!isValid) {
      const r = attempts.get(ip) || { n: 0, until: 0 };
      attempts.set(ip, { n: r.n + 1, until: Date.now() + 15 * 60 * 1000 });
      return NextResponse.json(
        { error: 'Credenciais inválidas' },
        { status: 401 }
      );
    }

    // Criar token
    const token = await createAdminToken(admin.id);

    attempts.delete(ip);
    const response = NextResponse.json(
      { 
        success: true, 
        token: token,
        admin: { id: admin.id, nome: admin.nome, email: admin.email } 
      },
      { status: 200 }
    );
    response.cookies.set('admin_token', token, {
      httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60,
    });
    return response;
  } catch (error) {
    console.error('Erro no login admin:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}
