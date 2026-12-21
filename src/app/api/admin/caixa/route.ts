import { NextResponse } from 'next/server';
import { getDocs, collection } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { caixaAcumulado } from '@/lib/financeiro';

export const dynamic = 'force-dynamic';

// Saldo em caixa acumulado geral — mesma lib do dashboard (sem divergência).
export async function GET() {
  try {
    const [locacoesSnap, transacoesSnap] = await Promise.all([
      getDocs(collection(db, 'locacoes')),
      getDocs(collection(db, 'transacoes')),
    ]);
    const locacoes = locacoesSnap.docs.map(d => ({ id: d.id, ...d.data() })) as any[];
    const transacoes = transacoesSnap.docs.map(d => ({ id: d.id, ...d.data() })) as any[];
    const c = caixaAcumulado(locacoes, transacoes);

    return NextResponse.json({
      saldoEmCaixa: c.saldoEmCaixa,
      patrimonioInvestidoLiquido: c.patrimonioInvestidoLiquido,
      detalhes: {
        totalInjecaoCapital: c.injecaoLiquida, // líquido
        totalInjecaoCapitalBruto: c.injecaoBruta,
        totalDevolucaoCapital: c.devolucaoCapital,
        totalLocacoes: c.recebidoLocacoes,
        totalGastos: c.gastos,
        totalCuidadores: c.cuidadores,
        totalInvestimentos: c.investimentosCaixa, // só origem caixa sai do caixa
        totalInvestimentosTodos: c.investimentos,
        totalPerdasCaixa: c.perdasCaixa,
      },
    }, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
      },
    });
  } catch (error) {
    console.error('Erro ao calcular saldo em caixa:', error);
    return NextResponse.json({ error: 'Erro ao calcular saldo em caixa' }, { status: 500 });
  }
}
