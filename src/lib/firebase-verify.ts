import { createRemoteJWKSet, jwtVerify } from 'jose';

const JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
const PROJECT = 'rw-brinquedos';

// Verifica de verdade a assinatura do token do Firebase Auth. Retorna o uid ou null.
export async function verifyFirebaseUid(token: string | null | undefined): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${PROJECT}`,
      audience: PROJECT,
    });
    return (payload.user_id as string) || (payload.sub as string) || null;
  } catch { return null; }
}
