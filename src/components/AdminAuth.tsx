'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminAuth({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  useEffect(() => {
    (async () => {
      const token = localStorage.getItem('admin_token');
      if (!token) { router.push('/admin/login'); return; }
      try {
        const r = await fetch('/api/admin/me', { headers: { Authorization: `Bearer ${token}` } });
        if (!r.ok) throw new Error('unauthorized');
        setAuthenticated(true); setLoading(false);
      } catch {
        localStorage.removeItem('admin_token');
        router.push('/admin/login');
      }
    })();
  }, [router]);
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
        <p className="mt-4 text-gray-600">Verificando autenticação...</p>
      </div>
    </div>);
  if (!authenticated) return null;
  return <>{children}</>;
}
