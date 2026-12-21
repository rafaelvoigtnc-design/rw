import { NextResponse } from 'next/server';
import { getDocs, collection, query, addDoc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { validarTransacao, chaveData } from '@/lib/financeiro';

export async function GET() {
  try {
    const snapshot = await getDocs(query(collection(db, 'transacoes')));
    const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any[];
    data.sort((a, b) => String(chaveData(b.data) || '').localeCompare(String(chaveData(a.data) || '')));
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
    });
  } catch (error) {
    console.error('Erro ao buscar transações financeiras:', error);
    return NextResponse.json({ error: 'Erro ao buscar transações financeiras' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const v = validarTransacao(body);
    if ('erro' in v) return NextResponse.json({ error: v.erro }, { status: 400 });

    const docRef = await addDoc(collection(db, 'transacoes'), {
      ...v.dados,
      criado_em: new Date().toISOString(),
    });
    const docSnap = await getDoc(docRef);
    return NextResponse.json({ id: docRef.id, ...docSnap.data() });
  } catch (error) {
    console.error('Erro ao criar transação financeira:', error);
    return NextResponse.json({ error: 'Erro ao criar transação financeira' }, { status: 500 });
  }
}
