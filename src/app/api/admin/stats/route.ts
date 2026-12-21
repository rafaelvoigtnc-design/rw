import { NextResponse } from 'next/server';
import { getDocs, collection } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { isLocacaoValida, recebidoLocacao } from '@/lib/financeiro';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [brinquedosSnap, locacoesSnap, clientesSnap] = await Promise.all([
      getDocs(collection(db, 'brinquedos')),
      getDocs(collection(db, 'locacoes')),
      getDocs(collection(db, 'clientes')),
    ]);
    const locacoes = locacoesSnap.docs.map(d => ({ id: d.id, ...d.data() })) as any[];
    const validas = locacoes.filter(isLocacaoValida);
    // Faturamento = recebido das locações válidas (sem canceladas/orçamentos),
    // mesma definição do dashboard — não soma valor_total de tudo.
    const faturamento = validas.reduce((s, l) => s + recebidoLocacao(l), 0);

    return NextResponse.json({
      brinquedos: brinquedosSnap.size,
      locacoes: validas.length,
      clientes: clientesSnap.size,
      faturamento,
    });
  } catch (error) {
    console.error('Erro ao buscar estatísticas:', error);
    return NextResponse.json({ error: 'Erro ao buscar estatísticas' }, { status: 500 });
  }
}
