import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error('JWT_SECRET não configurado');
  return new TextEncoder().encode(s);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (!hash) return false;
  return bcrypt.compare(password, hash);
}
export async function createToken(payload: any): Promise<string> {
  return new SignJWT(payload).setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt().setExpirationTime('7d').sign(secret());
}
export async function verifyToken(token: string): Promise<any> {
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload;
  } catch { return null; }
}
export async function createAdminToken(adminId: string): Promise<string> {
  return createToken({ type: 'admin', id: adminId });
}
export async function createClientToken(clientId: string): Promise<string> {
  return createToken({ type: 'client', id: clientId });
}
