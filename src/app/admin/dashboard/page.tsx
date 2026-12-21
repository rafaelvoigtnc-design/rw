'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { TrendingUp, X, Calendar, DollarSign, User, Clock } from 'lucide-react';
import { formatarDataBR, formatarDataCurtaBR, hojeSP } from '@/lib/financeiro';

interface DashboardData {
  entradaLocacao: number;
  faturado?: number;
  valorContratado?: number;
  aReceber?: number;
  injecaoCapital: number;
  gastos: number;
  investimentos: number;
  perdas: number;
  lucro: number;
  margemLucro: number;
  totalCuidadores: number;
  numeroLocacoes: number;
  numeroBrinquedos: number;
  brinquedosAtivos: number;
  brinquedosIndisponiveis: number;
  brinquedosManutencao: number;
  brinquedosAposentados: number;
  ticketMedio: number;
  saldoEmCaixa: number;
  patrimonioInvestidoLiquido?: number;
  perdasCaixa?: number;
  dadosGrafico: Array<{ mes: string; entradas: number; gastos: number; locacoes?: number; lucro?: number }>;
  topBrinquedos?: Array<{ nome: string; vezes: number }>;
  proximosEventos?: Array<{ id: string; cliente: string; data: string; horario: string; valor: number; aReceber: number; status: string }>;
  comparativo?: { atual: { recebido: number; locacoes: number; contratado: number }; anterior: { recebido: number; locacoes: number; contratado: number } };
  aReceberFaixas?: { vencido: number; semana: number; mes: number; futuro: number };
  diasSemana?: Array<{ dia: string; locacoes: number }>;
}

interface LocacaoFutura {
  id: string;
  cliente_nome?: string;
  data_evento: string;
  horario_inicio: string;
  horario_fim: string;
  valor_total: number;
  sinal_pago: number;
  recebido?: number;
  aReceber?: number;
  status_pagamento: string;
  status_locacao: string;
  endereco: string;
}


const fmt = (v:number)=>'R$ '+v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const fmtCurto = (v:number)=> v>=1000 ? 'R$ '+(v/1000).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mil' : fmt(v);
function Painel({titulo,explica,children}:{titulo:string;explica:string;children:any}){
  return (<div className="bg-white rounded-2xl shadow-soft p-4 md:p-6">
    <h3 className="text-base md:text-lg font-bold text-gray-900">{titulo}</h3>
    <p className="text-xs text-gray-500 mb-4">{explica}</p>{children}</div>);
}
function Barra({label,valor,max,cor,sufixo}:{label:string;valor:number;max:number;cor:string;sufixo?:string}){
  const pct = max>0 ? Math.max(2,(valor/max)*100) : 0;
  return (<div className="mb-3">
    <div className="flex justify-between text-sm mb-1"><span className="text-gray-700 truncate pr-2">{label}</span>
    <span className="font-semibold text-gray-900 whitespace-nowrap">{sufixo||fmt(valor)}</span></div>
    <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
      <div className={`h-full rounded-full ${cor} transition-all duration-700`} style={{width:pct+'%'}} /></div></div>);
}

export default function AdminDashboard() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState<'todos' | 'mes' | 'mes_passado' | 'mes_que_vem' | 'customizado'>('todos');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  
  // Estado para gaveta de ganhos futuros
  const [mostrarGanhos, setMostrarGanhos] = useState(false);
  const [filtroGanhos, setFiltroGanhos] = useState<'futuro_geral' | 'mes_passado' | 'este_mes' | 'mes_que_vem' | 'mes_que_vem_mais_1' | 'customizado'>('futuro_geral');
  const [dataInicioGanhos, setDataInicioGanhos] = useState('');
  const [dataFimGanhos, setDataFimGanhos] = useState('');
  const [loadingGanhos, setLoadingGanhos] = useState(false);
  const [ganhosData, setGanhosData] = useState<{
    locacoes: LocacaoFutura[];
    ganhosTotais: number;
    valorBruto: number;
    valorRecebido: number;
    aReceber?: number;
    quantidade: number;
  } | null>(null);

  useEffect(() => {
    if (filtro === 'todos') {
      // Todo o Período = sem filtro de data (não é só o ano atual)
      setDataInicio('');
      setDataFim('');
      return;
    }
    const [anoSP, mesSP] = hojeSP().split('-').map(Number);
    const hoje = new Date(anoSP, mesSP - 1, 1);
    let inicio: Date;
    let fim: Date;

    switch (filtro) {
      case 'mes':
        inicio = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
        fim = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
        break;
      case 'mes_passado':
        inicio = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
        fim = new Date(hoje.getFullYear(), hoje.getMonth(), 0);
        break;
      case 'mes_que_vem':
        inicio = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1);
        fim = new Date(hoje.getFullYear(), hoje.getMonth() + 2, 0);
        break;
      case 'customizado':
        // Não muda datas no customizado, usa as que o usuário selecionou
        return;
    }

    const formatDate = (date: Date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    setDataInicio(formatDate(inicio));
    setDataFim(formatDate(fim));
  }, [filtro]);

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataInicio, dataFim]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/dashboard?dataInicio=${dataInicio}&dataFim=${dataFim}`);
      const dashboardData = await response.json();
      setData(dashboardData);
    } catch (error) {
      console.error('Erro ao buscar dados do dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  // Buscar ganhos quando abrir a gaveta ou mudar filtros
  const fetchGanhos = async () => {
    setLoadingGanhos(true);
    try {
      let url = '/api/admin/ganhos-futuros';
      
      if (filtroGanhos === 'customizado' && dataInicioGanhos && dataFimGanhos) {
        url += `?tipo=customizado&dataInicio=${dataInicioGanhos}&dataFim=${dataFimGanhos}`;
      } else if (filtroGanhos === 'mes_passado') {
        url += `?tipo=passado`;
      } else if (filtroGanhos === 'este_mes') {
        url += `?tipo=este_mes`;
      } else if (filtroGanhos === 'mes_que_vem') {
        url += `?tipo=futuro`;
      } else if (filtroGanhos === 'mes_que_vem_mais_1') {
        url += `?tipo=futuro_mais_1`;
      } else if (filtroGanhos === 'futuro_geral') {
        url += `?tipo=futuro_geral`;
      }
      
      const response = await fetch(url);
      const data = await response.json();
      setGanhosData(data);
    } catch (error) {
      console.error('Erro ao buscar ganhos futuros:', error);
    } finally {
      setLoadingGanhos(false);
    }
  };

  useEffect(() => {
    if (mostrarGanhos) {
      fetchGanhos();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mostrarGanhos, filtroGanhos, dataInicioGanhos, dataFimGanhos]);

  if (loading) {
    return <div className="p-8">Carregando...</div>;
  }

  if (!data) {
    return <div className="p-8">Erro ao carregar dados.</div>;
  }

  const maxValue = data.dadosGrafico && data.dadosGrafico.length > 0
    ? Math.max(...data.dadosGrafico.map(d => Math.max(d.entradas, d.gastos)))
    : 100;

  return (
    <div className="min-h-screen bg-gray-100">
      <nav className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <button
              onClick={() => router.push('/admin')}
              className="text-gray-800 hover:text-gray-900"
            >
              ← Voltar
            </button>
            <h1 className="text-xl font-bold text-gray-900">Dashboard Financeiro</h1>
            <div></div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        {/* Filtros */}
        <div className="bg-white rounded-lg shadow p-4 mb-6">
          <div className="flex flex-wrap gap-4 items-center justify-between">
            <div className="flex flex-wrap gap-4 items-center">
              <select
                value={filtro}
                onChange={(e) => setFiltro(e.target.value as any)}
                className="px-3 py-2 border border-gray-300 rounded-md"
              >
                <option value="todos">Todo o Período</option>
                <option value="mes">Este Mês</option>
                <option value="mes_passado">Mês Passado</option>
                <option value="mes_que_vem">Mês que Vem</option>
                <option value="customizado">Personalizado</option>
              </select>

            {filtro === 'customizado' && (
              <>
                <DatePicker
                  selected={dataInicio ? new Date(dataInicio + 'T00:00:00') : null}
                  onChange={(date: Date | null) => {
                    if (date) {
                      const year = date.getFullYear();
                      const month = String(date.getMonth() + 1).padStart(2, '0');
                      const day = String(date.getDate()).padStart(2, '0');
                      setDataInicio(`${year}-${month}-${day}`);
                    } else {
                      setDataInicio('');
                    }
                  }}
                  dateFormat="dd/MM/yyyy"
                  showMonthDropdown
                  showYearDropdown
                  dropdownMode="select"
                  className="px-3 py-2 border border-gray-300 rounded-md text-gray-900"
                  placeholderText="Data início"
                />
                <DatePicker
                  selected={dataFim ? new Date(dataFim + 'T00:00:00') : null}
                  onChange={(date: Date | null) => {
                    if (date) {
                      const year = date.getFullYear();
                      const month = String(date.getMonth() + 1).padStart(2, '0');
                      const day = String(date.getDate()).padStart(2, '0');
                      setDataFim(`${year}-${month}-${day}`);
                    } else {
                      setDataFim('');
                    }
                  }}
                  dateFormat="dd/MM/yyyy"
                  showMonthDropdown
                  showYearDropdown
                  dropdownMode="select"
                  className="px-3 py-2 border border-gray-300 rounded-md text-gray-900"
                  placeholderText="Data fim"
                />
              </>
            )}
            </div>
            <button
              onClick={() => setMostrarGanhos(true)}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-md hover:bg-emerald-700"
            >
              <TrendingUp className="w-4 h-4" />
              <span>Ganhos</span>
            </button>
          </div>
        </div>

        {/* Cards de Resumo */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6 mb-4 md:mb-6">
          <div className="bg-white rounded-xl md:rounded-lg shadow-soft p-3 md:p-6">
            <h3 className="text-[10px] md:text-sm font-medium text-gray-500 mb-1 md:mb-2">Recebido das locações do período</h3>
            <p className="text-lg md:text-2xl font-bold text-green-600">
              R$ {data.entradaLocacao.toFixed(2)}
            </p>
            <p className="text-xs text-gray-500 mt-1">pela data do evento · sem canceladas/orçamentos</p>
          </div>

          <div className="bg-white rounded-xl md:rounded-lg shadow-soft p-3 md:p-6">
            <h3 className="text-[10px] md:text-sm font-medium text-gray-500 mb-1 md:mb-2">A receber (locações do período)</h3>
            <p className="text-lg md:text-2xl font-bold text-amber-600">R$ {(data.aReceber ?? 0).toFixed(2)}</p>
            <p className="text-xs text-gray-500 mt-1">Contratado: R$ {(data.valorContratado ?? 0).toFixed(2)} · sem canceladas/orçamentos</p>
          </div>
          <div className="bg-white rounded-xl md:rounded-lg shadow-soft p-3 md:p-6">
            <h3 className="text-[10px] md:text-sm font-medium text-gray-500 mb-1 md:mb-2">Capital dos sócios (líquido, fora do caixa)</h3>
            <p className="text-lg md:text-2xl font-bold text-blue-600">
              R$ {data.injecaoCapital.toFixed(2)}
            </p>
            <p className="text-xs text-gray-500 mt-1">injeções menos devoluções · não entra no Em caixa hoje</p>
          </div>

          <div className="bg-white rounded-xl md:rounded-lg shadow-soft p-3 md:p-6">
            <h3 className="text-[10px] md:text-sm font-medium text-gray-500 mb-1 md:mb-2">Gastos</h3>
            <p className="text-lg md:text-2xl font-bold text-red-600">
              R$ {data.gastos.toFixed(2)}
            </p>
          </div>

          <div className="bg-white rounded-xl md:rounded-lg shadow-soft p-3 md:p-6">
            <h3 className="text-[10px] md:text-sm font-medium text-gray-500 mb-1 md:mb-2">Investimentos</h3>
            <p className="text-lg md:text-2xl font-bold text-purple-600">
              R$ {data.investimentos.toFixed(2)}
            </p>
          </div>
        </div>

        {/* Lucro, Margem e Caixa */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-6 mb-4 md:mb-6">
          <div className="bg-white rounded-xl md:rounded-lg shadow-soft p-3 md:p-6">
            <h3 className="text-[10px] md:text-sm font-medium text-gray-500 mb-1 md:mb-2">Lucro/Prejuízo (recebido − gastos − cuidadores − perdas do caixa)</h3>
            <p className={`text-xl md:text-3xl font-bold ${data.lucro >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              R$ {data.lucro.toFixed(2)}
            </p>
          </div>

          <div className="bg-white rounded-xl md:rounded-lg shadow-soft p-3 md:p-6">
            <h3 className="text-[10px] md:text-sm font-medium text-gray-500 mb-1 md:mb-2">Margem de Lucro</h3>
            <p className={`text-xl md:text-3xl font-bold ${data.margemLucro >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {data.margemLucro.toFixed(1)}%
            </p>
          </div>

          <div className="bg-white rounded-xl md:rounded-lg shadow-soft p-3 md:p-6">
            <h3 className="text-[10px] md:text-sm font-medium text-gray-500 mb-1 md:mb-2">Em caixa hoje</h3>
            <p className={`text-xl md:text-3xl font-bold ${data.saldoEmCaixa >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
              R$ {data.saldoEmCaixa.toFixed(2)}
            </p>
            <p className="text-xs text-gray-500 mt-1">recebido das locações − gastos − cuidadores − perdas − o que foi pro investimento + venda de investimento · capital dos sócios fora</p>
          </div>
        </div>

        {/* Métricas Adicionais */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-2">Total Cuidadores</h3>
              <p className="text-2xl font-bold text-gray-800">
                R$ {data.totalCuidadores.toFixed(2)}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-2">Patrimônio investido líquido</h3>
              <p className="text-2xl font-bold text-gray-800">
                R$ {(data.patrimonioInvestidoLiquido ?? 0).toFixed(2)}
              </p>
              <p className="text-xs text-gray-500 mt-1">patrimônio separado: investimentos − perdas − vendas · não é dinheiro disponível</p>
            </div>

            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-2">Nº de Locações válidas</h3>
              <p className="text-2xl font-bold text-gray-800">
                {data.numeroLocacoes}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-2">Nº de Brinquedos</h3>
              <p className="text-2xl font-bold text-gray-800">
                {data.numeroBrinquedos}
              </p>
              <div className="text-xs text-gray-500 mt-1 space-y-1">
                <p>{data.brinquedosAtivos} disponíveis</p>
                <p>{data.brinquedosIndisponiveis} indisponíveis</p>
                <p>{data.brinquedosManutencao} em manutenção</p>
                <p>{data.brinquedosAposentados} aposentados</p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h3 className="text-sm font-medium text-gray-500 mb-2">Ticket Médio (recebido ÷ locações válidas do período)</h3>
          <p className="text-2xl font-bold text-gray-800">
            R$ {data.ticketMedio.toFixed(2)}
          </p>
        </div>

        {/* ===== Upgrade: gráficos e visão da empresa ===== */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6 mb-4 md:mb-6">
          <Painel titulo="Faturado recebido por mês" explica="Recebido das locações de cada mês, pela data do evento (verde), contra os gastos do mês (vermelho). Passe o dedo/mouse pra ver o valor.">
            <div className="flex items-end gap-1 md:gap-2 h-52">
              {data.dadosGrafico.map((d,i)=>(
                <div key={i} className="flex-1 flex flex-col items-center justify-end h-full min-w-0">
                  <span className="text-[9px] md:text-[10px] font-semibold text-emerald-700 whitespace-nowrap">{d.entradas>0?fmtCurto(d.entradas):''}</span>
                  <div className="w-full flex gap-0.5 items-end flex-1">
                    <div className="flex-1 bg-gradient-to-t from-emerald-600 to-emerald-400 rounded-t-md transition-all duration-700" style={{height:Math.max(1,(d.entradas/maxValue)*100)+'%'}} title={`${d.mes} · recebido ${fmt(d.entradas)} · ${d.locacoes??0} locações`} />
                    <div className="flex-1 bg-gradient-to-t from-red-500 to-red-300 rounded-t-md transition-all duration-700" style={{height:Math.max(1,(d.gastos/maxValue)*100)+'%'}} title={`${d.mes} · gastos ${fmt(d.gastos)}`} />
                  </div>
                  <span className="text-[9px] md:text-[10px] text-gray-500 mt-1 capitalize">{d.mes.split(' de ')[0].replace('.','')}</span>
                </div>))}
            </div>
            <div className="flex justify-center gap-5 mt-3 text-xs text-gray-600">
              <span className="flex items-center gap-1"><span className="w-3 h-3 bg-emerald-500 rounded"/>Recebido</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 bg-red-400 rounded"/>Gastos</span>
            </div>
          </Painel>

          <Painel titulo="Este mês x mês passado" explica="Comparando o recebido e o número de locações do mês atual com o mês anterior, pela data do evento.">
            {data.comparativo ? (<div>
              <Barra label="Recebido este mês" valor={data.comparativo.atual.recebido} max={Math.max(data.comparativo.atual.recebido,data.comparativo.anterior.recebido,1)} cor="bg-gradient-to-r from-emerald-600 to-emerald-400" />
              <Barra label="Recebido mês passado" valor={data.comparativo.anterior.recebido} max={Math.max(data.comparativo.atual.recebido,data.comparativo.anterior.recebido,1)} cor="bg-gradient-to-r from-gray-400 to-gray-300" />
              <div className="grid grid-cols-2 gap-3 mt-4 text-center">
                <div className="bg-emerald-50 rounded-xl p-3"><p className="text-2xl font-bold text-emerald-700">{data.comparativo.atual.locacoes}</p><p className="text-xs text-gray-500">locações este mês</p></div>
                <div className="bg-gray-50 rounded-xl p-3"><p className="text-2xl font-bold text-gray-700">{data.comparativo.anterior.locacoes}</p><p className="text-xs text-gray-500">locações mês passado</p></div>
              </div>
              {data.comparativo.anterior.recebido>0 && (
                <p className="text-sm mt-3 text-center font-semibold">
                  {data.comparativo.atual.recebido>=data.comparativo.anterior.recebido
                    ? <span className="text-emerald-600">▲ {((data.comparativo.atual.recebido/data.comparativo.anterior.recebido-1)*100).toFixed(0)}% a mais que o mês passado</span>
                    : <span className="text-red-600">▼ {((1-data.comparativo.atual.recebido/data.comparativo.anterior.recebido)*100).toFixed(0)}% a menos que o mês passado</span>}
                </p>)}
            </div>) : <p className="text-sm text-gray-500">Sem dados de comparação.</p>}
          </Painel>

          <Painel titulo="Brinquedos mais locados" explica="Os que mais saíram no período escolhido. É o que vale manter sempre pronto e divulgar mais.">
            {(data.topBrinquedos&&data.topBrinquedos.length>0)
              ? data.topBrinquedos.map((b,i)=>(<Barra key={i} label={b.nome} valor={b.vezes} max={data.topBrinquedos![0].vezes} cor="bg-gradient-to-r from-orange-500 to-amber-400" sufixo={b.vezes+'x'} />))
              : <p className="text-sm text-gray-500">Nenhum item de locação no período.</p>}
          </Painel>

          <Painel titulo="A receber: quando entra" explica="Saldo que falta receber, separado por prazo do evento. Vencido é evento que já passou e ainda não pagou tudo.">
            {data.aReceberFaixas ? (<div>
              <Barra label="Vencido (evento já passou)" valor={data.aReceberFaixas.vencido} max={Math.max(...Object.values(data.aReceberFaixas),1)} cor="bg-gradient-to-r from-red-600 to-red-400" />
              <Barra label="Próximos 7 dias" valor={data.aReceberFaixas.semana} max={Math.max(...Object.values(data.aReceberFaixas),1)} cor="bg-gradient-to-r from-amber-500 to-yellow-400" />
              <Barra label="Resto deste mês" valor={data.aReceberFaixas.mes} max={Math.max(...Object.values(data.aReceberFaixas),1)} cor="bg-gradient-to-r from-sky-600 to-sky-400" />
              <Barra label="Meses seguintes" valor={data.aReceberFaixas.futuro} max={Math.max(...Object.values(data.aReceberFaixas),1)} cor="bg-gradient-to-r from-violet-600 to-violet-400" />
            </div>) : <p className="text-sm text-gray-500">Sem saldo a receber.</p>}
          </Painel>

          <Painel titulo="Agenda da semana" explica="Próximos eventos dos próximos 7 dias, com o que ainda falta receber de cada um.">
            {(data.proximosEventos&&data.proximosEventos.length>0) ? (
              <ul className="divide-y divide-gray-100">
                {data.proximosEventos.map(e=>(
                  <li key={e.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">{e.cliente}</p>
                      <p className="text-xs text-gray-500">{formatarDataCurtaBR(e.data)}{e.horario?' · '+e.horario:''}</p>
                    </div>
                    <div className="text-right whitespace-nowrap">
                      <p className="text-sm font-bold text-gray-900">{fmt(e.valor)}</p>
                      <p className={`text-xs font-semibold ${e.aReceber>0?'text-amber-600':'text-emerald-600'}`}>{e.aReceber>0?'falta '+fmt(e.aReceber):'pago ✓'}</p>
                    </div>
                  </li>))}
              </ul>) : <p className="text-sm text-gray-500">Nenhum evento nos próximos 7 dias.</p>}
          </Painel>

          <Painel titulo="Locações por dia da semana" explica="Em quais dias os eventos mais acontecem no período — sábado e domingo costumam mandar.">
            <div className="flex items-end gap-2 h-40">
              {(data.diasSemana||[]).map((d,i)=>{
                const max=Math.max(...(data.diasSemana||[]).map(x=>x.locacoes),1);
                return (<div key={i} className="flex-1 flex flex-col items-center justify-end h-full">
                  <span className="text-xs font-bold text-gray-800">{d.locacoes||''}</span>
                  <div className={`w-full rounded-t-md transition-all duration-700 ${i===0||i===6?'bg-gradient-to-t from-orange-600 to-amber-400':'bg-gradient-to-t from-sky-600 to-sky-300'}`} style={{height:Math.max(2,(d.locacoes/max)*80)+'%'}} title={`${d.dia}: ${d.locacoes} locações`} />
                  <span className="text-[10px] text-gray-500 mt-1">{d.dia}</span>
                </div>);})}
            </div>
          </Painel>
        </div>

        {/* Gaveta de Ganhos Futuros */}
        {mostrarGanhos && (
          <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
              <div className="p-6 border-b flex justify-between items-center">
                <h2 className="text-xl font-bold text-gray-900">Visão Futura de Ganhos</h2>
                <button
                  onClick={() => setMostrarGanhos(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto flex-1">
                {/* Filtros de ganhos */}
                <div className="bg-gray-50 rounded-lg p-4 mb-6">
                  <div className="flex flex-wrap gap-4 items-center">
                    <select
                      value={filtroGanhos}
                      onChange={(e) => setFiltroGanhos(e.target.value as any)}
                      className="px-3 py-2 border border-gray-300 rounded-md"
                    >
                      <option value="futuro_geral">Todo Período (Total)</option>
                      <option value="mes_passado">Mês Passado</option>
                      <option value="este_mes">Este Mês</option>
                      <option value="mes_que_vem">Mês que Vem</option>
                      <option value="mes_que_vem_mais_1">Mês que Vem +1</option>
                      <option value="customizado">Personalizado</option>
                    </select>

                    {filtroGanhos === 'customizado' && (
                      <>
                        <DatePicker
                          selected={dataInicioGanhos ? new Date(dataInicioGanhos + 'T00:00:00') : null}
                          onChange={(date: Date | null) => {
                            if (date) {
                              const year = date.getFullYear();
                              const month = String(date.getMonth() + 1).padStart(2, '0');
                              const day = String(date.getDate()).padStart(2, '0');
                              setDataInicioGanhos(`${year}-${month}-${day}`);
                            } else {
                              setDataInicioGanhos('');
                            }
                          }}
                          dateFormat="dd/MM/yyyy"
                          showMonthDropdown
                          showYearDropdown
                          dropdownMode="select"
                          className="px-3 py-2 border border-gray-300 rounded-md text-gray-900"
                          placeholderText="Data início"
                        />
                        <DatePicker
                          selected={dataFimGanhos ? new Date(dataFimGanhos + 'T00:00:00') : null}
                          onChange={(date: Date | null) => {
                            if (date) {
                              const year = date.getFullYear();
                              const month = String(date.getMonth() + 1).padStart(2, '0');
                              const day = String(date.getDate()).padStart(2, '0');
                              setDataFimGanhos(`${year}-${month}-${day}`);
                            } else {
                              setDataFimGanhos('');
                            }
                          }}
                          dateFormat="dd/MM/yyyy"
                          showMonthDropdown
                          showYearDropdown
                          dropdownMode="select"
                          className="px-3 py-2 border border-gray-300 rounded-md text-gray-900"
                          placeholderText="Data fim"
                        />
                      </>
                    )}
                  </div>
                </div>

                {loadingGanhos ? (
                  <div className="text-center py-8">
                    <p className="text-gray-600">Carregando...</p>
                  </div>
                ) : ganhosData ? (
                  <>
                    {/* Cards de Resumo */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                      <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <DollarSign className="w-5 h-5 text-emerald-600" />
                          <h3 className="text-sm font-medium text-gray-700">Ganhos Totais</h3>
                        </div>
                        <p className="text-2xl font-bold text-emerald-600">
                          R$ {ganhosData.ganhosTotais.toFixed(2)}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">Contratado das locações válidas (sem canceladas/orçamentos)</p>
                      </div>

                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <DollarSign className="w-5 h-5 text-blue-600" />
                          <h3 className="text-sm font-medium text-gray-700">Valor Recebido</h3>
                        </div>
                        <p className="text-2xl font-bold text-blue-600">
                          R$ {(ganhosData.valorRecebido ?? ganhosData.valorBruto).toFixed(2)}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">Total já recebido</p>
                      </div>

                      <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <Calendar className="w-5 h-5 text-purple-600" />
                          <h3 className="text-sm font-medium text-gray-700">Locações</h3>
                        </div>
                        <p className="text-2xl font-bold text-purple-600">
                          {ganhosData.quantidade}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">Locações válidas do período</p>
                      </div>
                    </div>

                    {/* Lista de Locações */}
                    <div className="bg-white border rounded-lg overflow-hidden">
                      <div className="px-6 py-4 border-b bg-gray-50">
                        <h3 className="font-semibold text-gray-900">Locações do período</h3>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Cliente</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Data</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Horário</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Valor Total</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Já Recebido</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">A Receber</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200">
                            {ganhosData.locacoes.length === 0 ? (
                              <tr>
                                <td colSpan={7} className="px-6 py-4 text-center text-gray-500">
                                  Nenhuma locação encontrada neste período.
                                </td>
                              </tr>
                            ) : (
                              ganhosData.locacoes.map((locacao) => {
                                const recebido = locacao.recebido ?? 0;
                                const aReceber = locacao.aReceber ?? Math.max(0, (locacao.valor_total || 0) - recebido);
                                return (
                                  <tr key={locacao.id} className="hover:bg-gray-50">
                                    <td className="px-4 py-3 text-sm font-medium text-gray-900">
                                      {locacao.cliente_nome || 'Não informado'}
                                    </td>
                                    <td className="px-4 py-3 text-sm text-gray-500">
                                      {formatarDataBR(locacao.data_evento)}
                                    </td>
                                    <td className="px-4 py-3 text-sm text-gray-500">
                                      {locacao.horario_inicio} - {locacao.horario_fim}
                                    </td>
                                    <td className="px-4 py-3 text-sm font-medium text-gray-900">
                                      R$ {(locacao.valor_total || 0).toFixed(2)}
                                    </td>
                                    <td className="px-4 py-3 text-sm text-green-600">
                                      R$ {recebido.toFixed(2)}
                                    </td>
                                    <td className="px-4 py-3 text-sm font-bold text-emerald-600">
                                      R$ {aReceber.toFixed(2)}
                                    </td>
                                    <td className="px-4 py-3">
                                      <span className={`inline-block px-2 py-1 text-xs rounded ${
                                        locacao.status_pagamento?.toLowerCase() === 'pago' ? 'bg-green-100 text-green-800' :
                                        locacao.status_pagamento?.toLowerCase().startsWith('parcial') ? 'bg-yellow-100 text-yellow-800' :
                                        'bg-red-100 text-red-800'
                                      }`}>
                                        {locacao.status_pagamento}
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
