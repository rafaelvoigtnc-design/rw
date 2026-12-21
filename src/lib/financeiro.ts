// Lib única de cálculo financeiro da RW Brinquedos.
// Dashboard, caixa, stats, ganhos e listas usam ESTAS definições — nada de
// fórmula duplicada por rota/tela (era a causa dos saldos divergentes).
//
// Definições (2026-12-21):
// - Locação válida = não cancelada e não orçamento (status legado normalizado).
// - Recebido = pago -> valor_total; senão min(sinal_pago, valor_total),
//   independente de pendente/parcial (sinal lançado conta).
// - A receber (por locação) = max(0, valor_total - recebido).
// - Em caixa hoje (dinheiro real disponível, definição do Rafael 2026-12-21):
//   ENTRAM: recebido das locações válidas + injeção de capital
//     + venda de investimento que voltou pro caixa.
//   SAEM: gastos + cuidadores + perdas do caixa + devolução de capital
//     + TODO investimento (origem caixa ou capital externo): a injeção já
//     entrou como dinheiro, então a compra tem que sair — senão conta duas
//     vezes (furo confirmado pelo Rafael em 2026-12-21).
//   NEUTRO no caixa: perda externa — não mexe no dinheiro disponível.
//   Investimento é patrimônio: comprar brinquedo com dinheiro do caixa sai
//   do disponível e vira patrimônio; só volta se vender.
// - Lucro do período = recebido - gastos - cuidadores - perdas origem caixa.
//   Investimento nunca entra no lucro; perda externa não afeta lucro nem caixa.
// - ENTRADA_LOCACAO (legado) é ignorada em todos os totais: o recebido vem da
//   própria locação. Não gerar novas nem apagar as existentes.
// - Datas date-only são tratadas por componentes (YYYY-MM-DD), sem fuso;
//   "hoje" é America/Sao_Paulo; fim de mês é exclusivo (1º do mês seguinte).

export const norm = (v: any) => String(v ?? '').trim().toLowerCase();

const num = (v: any) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export const statusLocacao = (l: any) => norm(l?.status_locacao);
export const statusPagamento = (l: any) => norm(l?.status_pagamento);

export const isCancelada = (l: any) => statusLocacao(l) === 'cancelada';
export const isOrcamento = (l: any) =>
  ['orcamento', 'orçamento'].includes(statusLocacao(l));
export const isLocacaoValida = (l: any) => !isCancelada(l) && !isOrcamento(l);

export const valorTotal = (l: any) => Math.max(0, num(l?.valor_total));

export function recebidoLocacao(l: any): number {
  const total = valorTotal(l);
  if (statusPagamento(l) === 'pago') return total;
  return Math.min(Math.max(0, num(l?.sinal_pago)), total);
}

export const aReceberLocacao = (l: any) =>
  Math.max(0, valorTotal(l) - recebidoLocacao(l));

export const cuidadorValor = (l: any) => num(l?.cuidador_valor);

// ---------- Transações ----------
export const tipoTransacao = (t: any) => norm(t?.tipo);
export const isCapitalExterno = (t: any) => norm(t?.origem) === 'capital_externo';
// Sem origem lançada = caixa da empresa (padrão histórico do formulário).
export const isOrigemCaixa = (t: any) => !isCapitalExterno(t);

export function somaTransacoes(
  transacoes: any[],
  tipo: string,
  origem?: 'caixa' | 'externo'
): number {
  return (transacoes || [])
    .filter((t) => tipoTransacao(t) === tipo)
    .filter((t) =>
      origem === 'caixa' ? isOrigemCaixa(t) : origem === 'externo' ? isCapitalExterno(t) : true
    )
    .reduce((s, t) => s + num(t?.valor), 0);
}

export const injecaoLiquida = (transacoes: any[]) =>
  somaTransacoes(transacoes, 'injecao_capital') -
  somaTransacoes(transacoes, 'devolucao_capital');

// ---------- Datas (date-only por componentes, hoje em America/Sao_Paulo) ----------
const pad = (n: number) => String(n).padStart(2, '0');

export function chaveData(v: any): string | null {
  if (!v) return null;
  if (typeof v === 'object') {
    // Firestore Timestamp ({seconds} ou toDate())
    const d = typeof v.toDate === 'function' ? v.toDate()
      : typeof v.seconds === 'number' ? new Date(v.seconds * 1000) : null;
    return d && !isNaN(d.getTime()) ? chaveEmSP(d) : null;
  }
  const s = String(v).trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    // Date-only ou datetime ingênuo: usa os componentes como escritos.
    // Datetime com fuso (Z ou ±hh:mm): converte pro dia em São Paulo.
    if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(s) && s.length > 10) {
      const d = new Date(s);
      if (!isNaN(d.getTime())) return chaveEmSP(d);
    }
    return `${m[1]}-${m[2]}-${m[3]}`;
  }
  const br = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  return null;
}

export function chaveEmSP(d: Date): string {
  // en-CA formata como YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(d);
}

export const hojeSP = (agora = new Date()) => chaveEmSP(agora);

export function somarDiasChave(chave: string, dias: number): string {
  const [a, m, d] = chave.split('-').map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d + dias));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

// Mês (mes0 = 0-11) como [inicio, fimExclusivo) em chaves YYYY-MM-DD.
export function faixaMes(ano: number, mes0: number) {
  const inicio = `${ano + Math.floor(mes0 / 12)}-${pad(((mes0 % 12) + 12) % 12 + 1)}-01`;
  const prox = mes0 + 1;
  const fimExclusivo = `${ano + Math.floor(prox / 12)}-${pad(((prox % 12) + 12) % 12 + 1)}-01`;
  return { inicio, fimExclusivo };
}

export function faixaMesRelativo(deltaMeses: number, agora = new Date()) {
  const [a, m] = hojeSP(agora).split('-').map(Number);
  return faixaMes(a, m - 1 + deltaMeses);
}

export const naFaixa = (v: any, inicio: string, fimExclusivo: string) => {
  const c = chaveData(v);
  return !!c && c >= inicio && c < fimExclusivo;
};

// Período inclusivo [inicio, fim] em chaves; sem datas = todos (sem filtro).
export function noPeriodo(v: any, inicio?: string | null, fim?: string | null) {
  if (!inicio || !fim) return true;
  const c = chaveData(v);
  return !!c && c >= inicio && c <= fim;
}

export const diaSemanaChave = (chave: string) => {
  const [a, m, d] = chave.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
};

const DIAS_SEMANA_CURTO = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.'];

// Exibição sem fuso: "2026-12-21" -> "21/12/2026" (nunca volta um dia em BRT).
export function formatarDataBR(v: any): string {
  const c = chaveData(v);
  if (!c) return v ? String(v) : '';
  const [a, m, d] = c.split('-');
  return `${d}/${m}/${a}`;
}

export function formatarDataCurtaBR(v: any): string {
  const c = chaveData(v);
  if (!c) return v ? String(v) : '';
  const [, m, d] = c.split('-');
  return `${DIAS_SEMANA_CURTO[diaSemanaChave(c)]}, ${d}/${m}`;
}

// ---------- Resumos ----------
export interface ResumoPeriodo {
  recebido: number;
  contratado: number;
  aReceber: number;
  numeroLocacoes: number;
  ticketMedio: number;
  gastos: number;
  cuidadores: number;
  perdas: number;
  perdasCaixa: number;
  investimentos: number;
  investimentosCaixa: number;
  injecaoBruta: number;
  devolucaoCapital: number;
  injecaoLiquida: number;
  lucro: number;
  margemLucro: number;
}

// locacoesPeriodo/transacoesPeriodo já filtradas pelo período;
// locações inválidas (cancelada/orçamento) são descartadas aqui de novo.
export function resumoPeriodo(locacoesPeriodo: any[], transacoesPeriodo: any[]): ResumoPeriodo {
  const validas = (locacoesPeriodo || []).filter(isLocacaoValida);
  const recebido = validas.reduce((s, l) => s + recebidoLocacao(l), 0);
  const contratado = validas.reduce((s, l) => s + valorTotal(l), 0);
  const aReceber = validas.reduce((s, l) => s + aReceberLocacao(l), 0);
  const cuidadores = validas.reduce((s, l) => s + cuidadorValor(l), 0);
  const gastos = somaTransacoes(transacoesPeriodo, 'gasto');
  const perdas = somaTransacoes(transacoesPeriodo, 'perda');
  const perdasCaixa = somaTransacoes(transacoesPeriodo, 'perda', 'caixa');
  const investimentos = somaTransacoes(transacoesPeriodo, 'investimento');
  const investimentosCaixa = somaTransacoes(transacoesPeriodo, 'investimento', 'caixa');
  const injecaoBruta = somaTransacoes(transacoesPeriodo, 'injecao_capital');
  const devolucaoCapital = somaTransacoes(transacoesPeriodo, 'devolucao_capital');
  const lucro = recebido - gastos - cuidadores - perdasCaixa;
  return {
    recebido,
    contratado,
    aReceber,
    numeroLocacoes: validas.length,
    ticketMedio: validas.length > 0 ? recebido / validas.length : 0,
    gastos,
    cuidadores,
    perdas,
    perdasCaixa,
    investimentos,
    investimentosCaixa,
    injecaoBruta,
    devolucaoCapital,
    injecaoLiquida: injecaoBruta - devolucaoCapital,
    lucro,
    margemLucro: recebido > 0 ? (lucro / recebido) * 100 : 0,
  };
}

export interface CaixaAcumulado {
  saldoEmCaixa: number;
  injecaoLiquida: number;
  injecaoBruta: number;
  devolucaoCapital: number;
  recebidoLocacoes: number;
  gastos: number;
  cuidadores: number;
  investimentosCaixa: number;
  vendaInvestimento: number;
  perdasCaixa: number;
  investimentos: number;
  perdas: number;
  patrimonioInvestidoLiquido: number;
}

// Saldo em caixa acumulado geral (sem filtro de período).
export function caixaAcumulado(locacoes: any[], transacoes: any[]): CaixaAcumulado {
  const validas = (locacoes || []).filter(isLocacaoValida);
  const recebidoLocacoes = validas.reduce((s, l) => s + recebidoLocacao(l), 0);
  const cuidadores = validas.reduce((s, l) => s + cuidadorValor(l), 0);
  const gastos = somaTransacoes(transacoes, 'gasto');
  const investimentosCaixa = somaTransacoes(transacoes, 'investimento', 'caixa');
  const vendaInvestimento = somaTransacoes(transacoes, 'venda_investimento');
  const perdasCaixa = somaTransacoes(transacoes, 'perda', 'caixa');
  const investimentos = somaTransacoes(transacoes, 'investimento');
  const perdas = somaTransacoes(transacoes, 'perda');
  const injecaoBruta = somaTransacoes(transacoes, 'injecao_capital');
  const devolucaoCapital = somaTransacoes(transacoes, 'devolucao_capital');
  const injLiq = injecaoBruta - devolucaoCapital;
  return {
    saldoEmCaixa:
      recebidoLocacoes + injecaoBruta + vendaInvestimento - gastos - cuidadores - perdasCaixa - devolucaoCapital - investimentos,
    injecaoLiquida: injLiq,
    injecaoBruta,
    devolucaoCapital,
    recebidoLocacoes,
    gastos,
    cuidadores,
    investimentosCaixa,
    vendaInvestimento,
    perdasCaixa,
    investimentos,
    perdas,
    // Patrimônio investido líquido: tudo que foi investido menos perdas.
    patrimonioInvestidoLiquido: investimentos - perdas - vendaInvestimento,
  };
}

// ---------- Validação de lançamento financeiro ----------
export const TIPOS_FINANCEIRO = [
  'injecao_capital',
  'devolucao_capital',
  'gasto',
  'investimento',
  'venda_investimento',
  'perda',
] as const;

export function validarTransacao(
  body: any,
  opts: { permitirEntradaLegada?: boolean } = {}
): { erro: string } | { dados: any } {
  const tipo = norm(body?.tipo);
  const tiposValidos: string[] = [...TIPOS_FINANCEIRO];
  if (opts.permitirEntradaLegada) tiposValidos.push('entrada_locacao');
  if (!tiposValidos.includes(tipo)) {
    return { erro: 'Tipo de lançamento inválido.' };
  }
  const valor = Number(body?.valor);
  if (!Number.isFinite(valor) || valor <= 0) {
    return { erro: 'Valor deve ser maior que zero.' };
  }
  const data = chaveData(body?.data);
  if (!data || !dataValida(data)) {
    return { erro: 'Data inválida.' };
  }
  const origem = body?.origem ? norm(body.origem) : 'caixa_empresa';
  if (!['caixa_empresa', 'capital_externo'].includes(origem)) {
    return { erro: 'Origem inválida.' };
  }
  return {
    dados: {
      // Preserva a grafia legada da ENTRADA_LOCACAO ao editar uma existente.
      tipo: tipo === 'entrada_locacao' ? 'ENTRADA_LOCACAO' : tipo,
      valor,
      data,
      descricao: typeof body?.descricao === 'string' ? body.descricao : '',
      categoria: body?.categoria || null,
      origem,
    },
  };
}

function dataValida(chave: string): boolean {
  const [a, m, d] = chave.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
