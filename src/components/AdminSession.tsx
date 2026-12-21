'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

// Garante que toda chamada /api/admin/* leve o token (Bearer + cookie) e que
// sessão inválida/expirada volte pro login em vez de mostrar telas vazias.
function installFetchPatch() {
  const w = window as any;
  if (w.__adminFetchPatched) return;
  w.__adminFetchPatched = true;
  const original = window.fetch.bind(window);
  window.fetch = async (input: any, init: any = {}) => {
    const url = typeof input === 'string' ? input : input?.url || '';
    const isAdminApi = url.includes('/api/admin/');
    const isLogin = url.includes('/api/admin/login');
    if (isAdminApi && !isLogin) {
      const token = localStorage.getItem('admin_token');
      const headers = new Headers(init.headers || (typeof input !== 'string' ? input.headers : undefined));
      if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
      init = { ...init, headers, credentials: 'same-origin' };
    }
    const response = await original(input, init);
    if (isAdminApi && !isLogin && response.status === 401 && window.location.pathname !== '/admin/login') {
      localStorage.removeItem('admin_token');
      window.location.href = '/admin/login';
    }
    return response;
  };
}

export default function AdminSession({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (typeof window !== 'undefined') installFetchPatch();
  useEffect(() => {
    installFetchPatch();
    if (!pathname || pathname === '/admin/login') return;
    const token = localStorage.getItem('admin_token');
    if (!token) { window.location.href = '/admin/login'; return; }
    fetch('/api/admin/me', { headers: { Authorization: `Bearer ${token}` }, credentials: 'same-origin' })
      .then((r) => {
        if (!r.ok) {
          localStorage.removeItem('admin_token');
          window.location.href = '/admin/login';
        }
      })
      .catch(() => {});
  }, [pathname]);
  return <>{children}</>;
}
