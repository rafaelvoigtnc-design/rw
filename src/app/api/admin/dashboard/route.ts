import { NextResponse } from 'next/server';
import { getDocs, collection, query, where, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export const dynamic = 'force-dynamic';

const norm = (v:any)=>String(v||'').trim().toLowerCase();
const cancelada = (l:any)=>norm(l.status_locacao)==='cancelada';
const recebidoLocacao = (l:any)=>{
  const st=norm(l.status_pagamento); const total=Number(l.valor_total)||0; const sinal=Number(l.sinal_pago)||0;
  if(st==='pago') return total;
  if(st==='parcial'||st==='parcialmente_pago') return Math.min(sinal,total||sinal);
  if(st==='pendente') return 0;
  return Math.min(sinal,total||sinal);
};
const noPeriodo=(d:any,inicio:string|null,fim:string|null)=>{
  if(!inicio||!fim||inicio==='2000-01-01') return true;
  const data=new Date(d); if(isNaN(data.getTime())) return false;
  const ini=new Date(inicio+'T00:00:00'); const f=new Date(fim+'T23:59:59.999');
  return data>=ini && data<=f;
};


export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const dataInicio = searchParams.get('dataInicio');
    const dataFim = searchParams.get('dataFim');

    console.log('=== DASHBOARD DEBUG ===');
    console.log('Data início:', dataInicio);
    console.log('Data fim:', dataFim);

    // Buscar todas as transações financeiras
    const transacoesSnapshot = await getDocs(collection(db, 'transacoes'));
    const transacoes = transacoesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    console.log('Total de transações:', transacoes.length);

    // Filtrar por período se não for "todos"
    let transacoesFiltradas = transacoes.filter((t:any)=>noPeriodo(t.data,dataInicio,dataFim));

    // Buscar todas as locações
    const locacoesSnapshot = await getDocs(collection(db, 'locacoes'));
    const locacoes = locacoesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    console.log('Total de locações:', locacoes.length);

    // Filtrar locações por período se não for "todos"
    let locacoesFiltradas = locacoes.filter((l:any)=>!cancelada(l) && noPeriodo(l.data_evento,dataInicio,dataFim));

    // Calcular entrada de locação a partir dos valores das locações (considerando status de pagamento)
    console.log('=== CALCULANDO ENTRADA DE LOCAÇÃO ===');
    const entradaLocacao = locacoesFiltradas.reduce((sum:number,l:any)=>sum+recebidoLocacao(l),0);
    const valorContratado = locacoesFiltradas.reduce((sum:number,l:any)=>sum+(Number(l.valor_total)||0),0);
    const aReceber = Math.max(0, valorContratado - entradaLocacao);
    console.log('Total entrada de locação:', entradaLocacao);

    // Transações financeiras manuais
    const injecaoCapitalBruto = transacoesFiltradas
      .filter(t => t.tipo === 'injecao_capital')
      .reduce((sum, t) => sum + (t.valor || 0), 0);
    
    const devolucaoCapital = transacoesFiltradas
      .filter(t => t.tipo === 'devolucao_capital')
      .reduce((sum, t) => sum + (t.valor || 0), 0);
    
    const injecaoCapital = injecaoCapitalBruto - devolucaoCapital;
    console.log('Injeção de capital (bruto):', injecaoCapitalBruto);
    console.log('Devolução de capital:', devolucaoCapital);
    console.log('Injeção de capital (líquido):', injecaoCapital);

    const gastos = transacoesFiltradas
      .filter(t => t.tipo === 'gasto')
      .reduce((sum, t) => sum + (t.valor || 0), 0);
    console.log('Gastos:', gastos);

    const investimentos = transacoesFiltradas
      .filter((t: any) => t.tipo === 'investimento')
      .reduce((sum: number, t: any) => sum + (t.valor || 0), 0);
    console.log('Investimentos (todos):', investimentos);

    const perdas = transacoesFiltradas
      .filter((t: any) => t.tipo === 'perda')
      .reduce((sum: number, t: any) => sum + (t.valor || 0), 0);
    console.log('Perdas (todas):', perdas);

    // Total pago a cuidadores
    const totalCuidadores = locacoesFiltradas
      .reduce((sum, l) => sum + (l.cuidador_valor || 0), 0);
    console.log('Total cuidadores:', totalCuidadores);

    // Cálculo do lucro: entradas de locação - gastos - cuidadores
    // Injeções de capital não entram no lucro (são aportes, não receita operacional)
    // Investimentos não afetam o lucro (são patrimônio, não despesa operacional)
    // Perdas/roubos não afetam o lucro, apenas o patrimônio
    const lucro = entradaLocacao - gastos - totalCuidadores - perdas;
    const receitaTotal = entradaLocacao;
    const margemLucro = receitaTotal > 0 ? (lucro / receitaTotal) * 100 : 0;
    console.log('Lucro:', lucro);
    console.log('Margem de lucro:', margemLucro);

    const numeroLocacoes = locacoesFiltradas.length;
    const ticketMedio = numeroLocacoes > 0 ? entradaLocacao / numeroLocacoes : 0;
    console.log('Número de locações:', numeroLocacoes);
    console.log('Ticket médio:', ticketMedio);

    // Buscar brinquedos
    const brinquedosSnapshot = await getDocs(collection(db, 'brinquedos'));
    const brinquedos = brinquedosSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    const numeroBrinquedos = brinquedos.length;
    const brinquedosAtivos = brinquedos.filter(b => b.status === 'DISPONIVEL').length;
    const brinquedosIndisponiveis = brinquedos.filter(b => b.status === 'INDISPONIVEL').length;
    const brinquedosManutencao = brinquedos.filter(b => b.status === 'MANUTENCAO').length;
    const brinquedosAposentados = brinquedos.filter(b => b.status === 'APOSENTADO').length;

    console.log('Brinquedos:', numeroBrinquedos);
    console.log('Brinquedos ativos:', brinquedosAtivos);
    console.log('Brinquedos indisponíveis:', brinquedosIndisponiveis);
    console.log('Brinquedos em manutenção:', brinquedosManutencao);

    // Calcular entrada de locação a partir dos valores das locações (considerando status de pagamento)
    const todasLocacoes = locacoes.filter((l:any)=>!cancelada(l)).reduce((sum:number,l:any)=>sum+recebidoLocacao(l),0);

    const todasInjecoesBruto = transacoes
      .filter((t: any) => t.tipo === 'injecao_capital')
      .reduce((sum: number, t: any) => sum + (t.valor || 0), 0);

    const todasDevolucoes = transacoes
      .filter((t: any) => t.tipo === 'devolucao_capital')
      .reduce((sum: number, t: any) => sum + (t.valor || 0), 0);

    const todasInjecoes = todasInjecoesBruto - todasDevolucoes;

    const todosGastos = transacoes
      .filter((t: any) => t.tipo === 'gasto')
      .reduce((sum: number, t: any) => sum + (t.valor || 0), 0);

    const todosInvestimentos = transacoes
      .filter((t: any) => t.tipo === 'investimento')
      .reduce((sum: number, t: any) => sum + (t.valor || 0), 0);

    const todasPerdas = transacoes
      .filter((t: any) => t.tipo === 'perda')
      .reduce((sum: number, t: any) => sum + (t.valor || 0), 0);

    // Patrimônio: Investimentos (todos) - Perdas (todas)
    const patrimonio = todosInvestimentos - todasPerdas;
    console.log('Patrimônio:', patrimonio);

    // Saldo em caixa: Injeções (líquido) + Locações - Gastos - Investimentos
    // Nota: Devoluções já estão descontadas das injeções líquidas
    const saldoEmCaixa = todasInjecoes + todasLocacoes - todosGastos - todosInvestimentos;
    console.log('Saldo em caixa:', saldoEmCaixa);

    // Dados para gráfico de evolução mensal (últimos 12 meses)
    const dadosGrafico = [];
    const hoje = new Date();

    for (let i = 11; i >= 0; i--) {
      const dataMes = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
      const proximoMes = new Date(hoje.getFullYear(), hoje.getMonth() - i + 1, 0);

      const mesStr = dataMes.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });

      // Entradas de locação do mês
      const entradasMes = locacoes
        .filter((l:any) => !cancelada(l) && new Date(l.data_evento) >= dataMes && new Date(l.data_evento) <= new Date(proximoMes.getFullYear(),proximoMes.getMonth(),proximoMes.getDate(),23,59,59,999))
        .reduce((sum:number,l:any) => sum + recebidoLocacao(l), 0);

      // Gastos do mês (apenas gastos, sem investimentos e perdas)
      const gastosMes = transacoes
        .filter(t => {
          const dataTransacao = new Date(t.data);
          return t.tipo === 'gasto' &&
                 dataTransacao >= dataMes &&
                 dataTransacao <= proximoMes;
        })
        .reduce((sum, t) => sum + (t.valor || 0), 0);

      dadosGrafico.push({
        mes: mesStr,
        entradas: entradasMes,
        gastos: gastosMes,
      });
    }

    return NextResponse.json({
      entradaLocacao,
      faturado: entradaLocacao,
      valorContratado,
      aReceber,
      injecaoCapital, // Valor bruto das injeções
      devolucaoCapital, // Devoluções separadas
      gastos,
      investimentos,
      perdas,
      lucro,
      margemLucro,
      totalCuidadores,
      numeroLocacoes,
      numeroBrinquedos,
      brinquedosAtivos,
      brinquedosIndisponiveis,
      brinquedosManutencao,
      brinquedosAposentados,
      ticketMedio,
      saldoEmCaixa,
      dadosGrafico,
    }, {
      headers: {
        'Cache-Control': 'private, s-maxage=30, stale-while-revalidate=15',
      },
    });
  } catch (error) {
    console.error('Erro ao buscar dados do dashboard:', error);
    return NextResponse.json(
      { error: 'Erro ao buscar dados do dashboard' },
      { status: 500 }
    );
  }
}
