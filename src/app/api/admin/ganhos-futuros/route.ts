import { NextResponse } from 'next/server';
import { getDocs, collection } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  isLocacaoValida, recebidoLocacao, aReceberLocacao, valorTotal,
  noPeriodo, naFaixa, faixaMesRelativo, hojeSP,
} from '@/lib/financeiro';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const dataInicio = searchParams.get('dataInicio');
    const dataFim = searchParams.get('dataFim');
    const tipoPeriodo = searchParams.get('tipo') || 'futuro_geral';

    const locacoesSnap = await getDocs(collection(db, 'locacoes'));
    const locacoes = locacoesSnap.docs.map(d => ({ id: d.id, ...d.data() })) as any[];
    // Válidas: sem canceladas e sem orçamentos, em todos os períodos
    // (inclusive mês passado, que também inclui pendentes).
    const validas = locacoes.filter(isLocacaoValida);

    let filtradas = validas;
    const porMes = (delta: number) => {
      const { inicio, fimExclusivo } = faixaMesRelativo(delta);
      return validas.filter(l => naFaixa(l.data_evento, inicio, fimExclusivo));
    };
    switch (tipoPeriodo) {
      case 'futuro_geral':
        filtradas = validas; // todo o período, sem filtro de data
        break;
      case 'customizado':
        filtradas = dataInicio && dataFim
          ? validas.filter(l => noPeriodo(l.data_evento, dataInicio, dataFim))
          : validas;
        break;
      case 'passado':
        filtradas = porMes(-1); // inclui pendentes/parciais/pagos
        break;
      case 'este_mes':
        filtradas = porMes(0);
        break;
      case 'futuro':
        filtradas = porMes(1);
        break;
      case 'futuro_mais_1':
        filtradas = porMes(2);
        break;
      default: {
        const hoje = hojeSP();
        filtradas = validas.filter(l => {
          const c = l.data_evento ? String(l.data_evento).slice(0, 10) : '';
          return c >= hoje;
        });
      }
    }

    const ganhosTotais = filtradas.reduce((s, l) => s + valorTotal(l), 0); // contratado
    const valorRecebido = filtradas.reduce((s, l) => s + recebidoLocacao(l), 0);
    const aReceber = filtradas.reduce((s, l) => s + aReceberLocacao(l), 0);

    return NextResponse.json({
      // recebido/aReceber por locação vêm da API (mesma lib) pra lista não recalcular errado
      locacoes: filtradas.map(l => ({
        ...l,
        recebido: recebidoLocacao(l),
        aReceber: aReceberLocacao(l),
      })),
      ganhosTotais,
      valorBruto: valorRecebido, // compat: já recebido
      valorRecebido,
      aReceber,
      quantidade: filtradas.length,
    }, {
      headers: { 'Cache-Control': 'private, s-maxage=30, stale-while-revalidate=15' },
    });
  } catch (error) {
    console.error('Erro ao buscar ganhos futuros:', error);
    return NextResponse.json({ error: 'Erro ao buscar ganhos futuros' }, { status: 500 });
  }
}
