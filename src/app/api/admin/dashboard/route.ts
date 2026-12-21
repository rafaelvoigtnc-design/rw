import { NextResponse } from 'next/server';
import { getDocs, collection } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  isLocacaoValida, recebidoLocacao, aReceberLocacao, valorTotal, statusPagamento,
  resumoPeriodo, caixaAcumulado, noPeriodo, naFaixa, chaveData, hojeSP,
  somarDiasChave, faixaMes, diaSemanaChave,
} from '@/lib/financeiro';

export const dynamic = 'force-dynamic';

const MESES = ['jan.','fev.','mar.','abr.','mai.','jun.','jul.','ago.','set.','out.','nov.','dez.'];

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const dataInicio = searchParams.get('dataInicio');
    const dataFim = searchParams.get('dataFim');
    // Sem as duas datas = Todo o Período (sem filtro de data).
    const temPeriodo = !!(dataInicio && dataFim);

    const [transacoesSnap, locacoesSnap, brinquedosSnap, itensSnap] = await Promise.all([
      getDocs(collection(db, 'transacoes')),
      getDocs(collection(db, 'locacoes')),
      getDocs(collection(db, 'brinquedos')),
      getDocs(collection(db, 'locacao_itens')),
    ]);
    const transacoes = transacoesSnap.docs.map(d => ({ id: d.id, ...d.data() })) as any[];
    const locacoes = locacoesSnap.docs.map(d => ({ id: d.id, ...d.data() })) as any[];
    const brinquedos = brinquedosSnap.docs.map(d => ({ id: d.id, ...d.data() })) as any[];

    const validas = locacoes.filter(isLocacaoValida);
    const locPeriodo = temPeriodo
      ? validas.filter(l => noPeriodo(l.data_evento, dataInicio, dataFim))
      : validas;
    const transPeriodo = temPeriodo
      ? transacoes.filter(t => noPeriodo(t.data, dataInicio, dataFim))
      : transacoes;

    const r = resumoPeriodo(locPeriodo, transPeriodo);
    const caixa = caixaAcumulado(locacoes, transacoes);

    // Gráfico: últimos 12 meses (mês atual em America/Sao_Paulo), fim exclusivo.
    // Lucro do gráfico = mesma fórmula do card de lucro.
    const [anoHoje, mesHoje] = hojeSP().split('-').map(Number);
    const dadosGrafico = [];
    for (let i = 11; i >= 0; i--) {
      const { inicio, fimExclusivo } = faixaMes(anoHoje, mesHoje - 1 - i);
      const [a, m] = inicio.split('-').map(Number);
      const locMes = validas.filter(l => naFaixa(l.data_evento, inicio, fimExclusivo));
      const transMes = transacoes.filter(t => naFaixa(t.data, inicio, fimExclusivo));
      const rm = resumoPeriodo(locMes, transMes);
      dadosGrafico.push({
        mes: `${MESES[m - 1]} de ${a}`,
        entradas: rm.recebido,
        gastos: rm.gastos,
        locacoes: rm.numeroLocacoes,
        lucro: rm.lucro,
      });
    }

    // Top brinquedos do período (só locações válidas do período)
    const nomeBrinquedo = new Map(brinquedos.map((b: any) => [b.id, b.nome || 'Brinquedo']));
    const idsPeriodo = new Set(locPeriodo.map((l: any) => l.id));
    const contagem = new Map<string, number>();
    itensSnap.docs.forEach(d => {
      const it: any = d.data();
      if (!idsPeriodo.has(it.locacao_id)) return;
      const nome = it.brinquedo_nome || nomeBrinquedo.get(it.brinquedo_id) || 'Brinquedo não informado';
      contagem.set(nome, (contagem.get(nome) || 0) + (Number(it.quantidade) || 1));
    });
    const topBrinquedos = Array.from(contagem.entries())
      .map(([nome, vezes]) => ({ nome, vezes }))
      .sort((a, b) => b.vezes - a.vezes)
      .slice(0, 6);

    // Agenda da semana: próximos 7 dias a partir de hoje (SP)
    const hoje = hojeSP();
    const em7 = somarDiasChave(hoje, 7);
    const proximosEventos = validas
      .filter(l => { const c = chaveData(l.data_evento); return !!c && c >= hoje && c < em7; })
      .sort((a, b) => String(chaveData(a.data_evento)).localeCompare(String(chaveData(b.data_evento))))
      .slice(0, 8)
      .map(l => ({
        id: l.id,
        cliente: l.cliente_nome || l.cliente || 'Cliente',
        data: chaveData(l.data_evento),
        horario: l.horario_inicio || '',
        valor: valorTotal(l),
        recebido: recebidoLocacao(l),
        aReceber: aReceberLocacao(l),
        status: statusPagamento(l),
      }));

    // Comparativo este mês x mês passado (SP, fim exclusivo)
    const resumoMes = (delta: number) => {
      const { inicio, fimExclusivo } = faixaMes(anoHoje, mesHoje - 1 + delta);
      const ls = validas.filter(l => naFaixa(l.data_evento, inicio, fimExclusivo));
      const rm = resumoPeriodo(ls, []);
      return { recebido: rm.recebido, locacoes: rm.numeroLocacoes, contratado: rm.contratado };
    };
    const comparativo = { atual: resumoMes(0), anterior: resumoMes(-1) };

    // A receber por prazo
    const { fimExclusivo: fimMesExcl } = faixaMes(anoHoje, mesHoje - 1);
    const faixas = { vencido: 0, semana: 0, mes: 0, futuro: 0 };
    validas.forEach(l => {
      const saldo = aReceberLocacao(l);
      if (saldo <= 0) return;
      const c = chaveData(l.data_evento);
      if (!c || c < hoje) faixas.vencido += saldo;
      else if (c < em7) faixas.semana += saldo;
      else if (c < fimMesExcl) faixas.mes += saldo;
      else faixas.futuro += saldo;
    });

    const diasSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((dia, i) => ({
      dia,
      locacoes: locPeriodo.filter(l => {
        const c = chaveData(l.data_evento);
        return !!c && diaSemanaChave(c) === i;
      }).length,
    }));

    return NextResponse.json({
      entradaLocacao: r.recebido,
      faturado: r.recebido,
      valorContratado: r.contratado,
      aReceber: r.aReceber,
      injecaoCapital: r.injecaoLiquida, // líquida (injeções - devoluções)
      injecaoCapitalLiquida: r.injecaoLiquida,
      injecaoCapitalBruta: r.injecaoBruta,
      devolucaoCapital: r.devolucaoCapital,
      gastos: r.gastos,
      investimentos: r.investimentos,
      investimentosCaixa: r.investimentosCaixa,
      perdas: r.perdas,
      perdasCaixa: r.perdasCaixa,
      lucro: r.lucro,
      margemLucro: r.margemLucro,
      totalCuidadores: r.cuidadores,
      numeroLocacoes: r.numeroLocacoes,
      numeroBrinquedos: brinquedos.length,
      brinquedosAtivos: brinquedos.filter(b => b.status === 'DISPONIVEL').length,
      brinquedosIndisponiveis: brinquedos.filter(b => b.status === 'INDISPONIVEL').length,
      brinquedosManutencao: brinquedos.filter(b => b.status === 'MANUTENCAO').length,
      brinquedosAposentados: brinquedos.filter(b => b.status === 'APOSENTADO').length,
      ticketMedio: r.ticketMedio,
      saldoEmCaixa: caixa.saldoEmCaixa, // acumulado geral, sem filtro de período
      patrimonioInvestidoLiquido: caixa.patrimonioInvestidoLiquido,
      dadosGrafico,
      topBrinquedos,
      proximosEventos,
      comparativo,
      aReceberFaixas: faixas,
      diasSemana,
    }, {
      headers: { 'Cache-Control': 'private, s-maxage=30, stale-while-revalidate=15' },
    });
  } catch (error) {
    console.error('Erro ao buscar dados do dashboard:', error);
    return NextResponse.json({ error: 'Erro ao buscar dados do dashboard' }, { status: 500 });
  }
}
