import { NextResponse } from 'next/server';
import { doc, getDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { validarTransacao, norm } from '@/lib/financeiro';

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;
    const body = await request.json().catch(() => null);

    // ENTRADA_LOCACAO legada pode continuar sendo editada, mas nenhuma
    // transação pode virar ENTRADA_LOCACAO nova.
    const docRef = doc(db, 'transacoes', id);
    const atual = await getDoc(docRef);
    if (!atual.exists()) {
      return NextResponse.json({ error: 'Lançamento não encontrado' }, { status: 404 });
    }
    const eraEntrada = norm(atual.data()?.tipo) === 'entrada_locacao';
    const v = validarTransacao(body, { permitirEntradaLegada: eraEntrada });
    if ('erro' in v) return NextResponse.json({ error: v.erro }, { status: 400 });

    await updateDoc(docRef, {
      ...v.dados,
      atualizado_em: new Date().toISOString(),
    });
    return NextResponse.json({ id, ...v.dados });
  } catch (error) {
    console.error('Erro ao atualizar transação financeira:', error);
    return NextResponse.json({ error: 'Erro ao atualizar transação financeira' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await deleteDoc(doc(db, 'transacoes', params.id));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Erro ao excluir transação financeira:', error);
    return NextResponse.json({ error: 'Erro ao excluir transação financeira' }, { status: 500 });
  }
}
