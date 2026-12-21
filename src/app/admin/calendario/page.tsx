'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { X, Clock, User, Package, DollarSign, Edit2, Check, AlertCircle, Trash2 } from 'lucide-react';
import { chaveData } from '@/lib/financeiro';

interface Locacao {
  id: string;
  data_evento: string;
  horario_inicio: string;
  horario_fim: string;
  status_locacao: string;
  status_pagamento: string;
  valor_total: number;
  recebido?: number;
  aReceber?: number;
  endereco: string;
  cliente_nome?: string;
  cliente?: {
    nome: string;
  };
  locacao_item?: Array<{
    brinquedo?: {
      nome: string;
    };
    brinquedo_nome?: string;
  }>;
}

export default function AdminCalendario() {
  const router = useRouter();
  const [locacoes, setLocacoes] = useState<Locacao[]>([]);
  const [loading, setLoading] = useState(true);
  const [mesAtual, setMesAtual] = useState(new Date());
  const [diaSelecionado, setDiaSelecionado] = useState<Date | null>(null);
  const [view, setView] = useState<'mes' | 'semana'>('mes');
  
  // Drawer state
  const [mostrarDrawer, setMostrarDrawer] = useState(false);
  const [locacaoSelecionada, setLocacaoSelecionada] = useState<Locacao | null>(null);
  
  // Modal de edição state
  const [mostrarModalEdicao, setMostrarModalEdicao] = useState(false);
  const [editFormData, setEditFormData] = useState({
    status_pagamento: '',
    status_locacao: '',
  });

  // Cache para evitar recarregar
  const [ultimaBusca, setUltimaBusca] = useState<number>(0);
  const CACHE_TTL = 30000; // 30 segundos

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    // Verificar cache
    const agora = Date.now();
    if (agora - ultimaBusca < CACHE_TTL && locacoes.length > 0) {
      setLoading(false);
      return;
    }

    try {
      const response = await fetch('/api/admin/locacoes-calendario');
      const data = await response.json();
      setLocacoes(data);
      setUltimaBusca(agora);
    } catch (error) {
      console.error('Erro ao buscar locações:', error);
    } finally {
      setLoading(false);
    }
  };

  const getDiasDoMes = (data: Date) => {
    const ano = data.getFullYear();
    const mes = data.getMonth();
    const primeiroDia = new Date(ano, mes, 1);
    const ultimoDia = new Date(ano, mes + 1, 0);
    const dias = [];

    for (let i = 0; i < primeiroDia.getDay(); i++) {
      dias.push(null);
    }

    for (let i = 1; i <= ultimoDia.getDate(); i++) {
      dias.push(new Date(ano, mes, i));
    }

    return dias;
  };

  const getLocacoesDoDia = (data: Date) => {
    // Chave por componentes locais (toISOString é UTC e pode trocar o dia)
    const pad = (n: number) => String(n).padStart(2, '0');
    const dataStr = `${data.getFullYear()}-${pad(data.getMonth() + 1)}-${pad(data.getDate())}`;
    return locacoes.filter(l => chaveData(l.data_evento) === dataStr);
  };

  const getStatusColor = (status: string) => {
    switch ((status || '').toLowerCase()) {
      case 'confirmada': return 'bg-blue-500';
      case 'em_andamento': return 'bg-yellow-500';
      case 'concluida': return 'bg-green-500';
      case 'cancelada': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const getPagamentoColor = (status: string) => {
    switch ((status || '').toLowerCase()) {
      case 'pago': return 'bg-green-500';
      case 'parcial':
      case 'parcialmente_pago': return 'bg-yellow-500';
      case 'pendente': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const mesAnterior = () => {
    setMesAtual(new Date(mesAtual.getFullYear(), mesAtual.getMonth() - 1, 1));
  };

  const proximoMes = () => {
    setMesAtual(new Date(mesAtual.getFullYear(), mesAtual.getMonth() + 1, 1));
  };

  const selecionarMesAno = (mes: number, ano: number) => {
    setMesAtual(new Date(ano, mes, 1));
  };

  const formatarData = (data: Date) => {
    return data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  };

  const abrirModalEdicao = (locacao: Locacao) => {
    setLocacaoSelecionada(locacao);
    setEditFormData({
      status_pagamento: locacao.status_pagamento,
      status_locacao: locacao.status_locacao,
    });
    setMostrarModalEdicao(true);
  };

  const fecharModalEdicao = () => {
    setMostrarModalEdicao(false);
    setLocacaoSelecionada(null);
    setEditFormData({
      status_pagamento: '',
      status_locacao: '',
    });
  };

  const salvarEdicao = async () => {
    if (!locacaoSelecionada) return;

    try {
      const response = await fetch(`/api/admin/locacoes/${locacaoSelecionada.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(editFormData),
      });

      if (response.ok) {
        await fetchData();
        fecharModalEdicao();
      } else {
        console.error('Erro ao salvar edição');
      }
    } catch (error) {
      console.error('Erro ao salvar edição:', error);
    }
  };

  const cancelarLocacao = async (id: string) => {
    if (!confirm('Tem certeza que deseja cancelar esta locação?')) return;

    try {
      const response = await fetch(`/api/admin/locacoes/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status_locacao: 'cancelada' }),
      });

      if (response.ok) {
        await fetchData();
      } else {
        console.error('Erro ao cancelar locação');
      }
    } catch (error) {
      console.error('Erro ao cancelar locação:', error);
    }
  };

  if (loading) {
    return <div className="p-8">Carregando...</div>;
  }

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
            <h1 className="text-xl font-bold text-gray-900">Agenda de Locações</h1>
            <div></div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto py-2 md:py-6 sm:px-6 lg:px-8">
        {/* Controles do Calendário */}
        <div className="bg-white rounded-lg shadow p-2 md:p-4 mb-4 md:mb-6">
          <div className="flex justify-between items-center gap-2">
            <button
              onClick={mesAnterior}
              className="px-2 py-1 md:px-4 md:py-2 bg-gray-300 rounded hover:bg-gray-400 text-gray-900 text-xs md:text-sm"
            >
              ← Anterior
            </button>
            <div className="flex items-center gap-2">
              <select
                value={mesAtual.getMonth()}
                onChange={(e) => selecionarMesAno(parseInt(e.target.value), mesAtual.getFullYear())}
                className="px-2 py-1 md:px-3 md:py-2 border border-gray-300 rounded text-xs md:text-sm text-gray-900"
              >
                {['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'].map((mes, index) => (
                  <option key={index} value={index}>{mes}</option>
                ))}
              </select>
              <select
                value={mesAtual.getFullYear()}
                onChange={(e) => selecionarMesAno(mesAtual.getMonth(), parseInt(e.target.value))}
                className="px-2 py-1 md:px-3 md:py-2 border border-gray-300 rounded text-xs md:text-sm text-gray-900"
              >
                {[2024, 2025, 2026, 2027, 2028].map((ano) => (
                  <option key={ano} value={ano}>{ano}</option>
                ))}
              </select>
            </div>
            <button
              onClick={proximoMes}
              className="px-2 py-1 md:px-4 md:py-2 bg-gray-300 rounded hover:bg-gray-400 text-gray-900 text-xs md:text-sm"
            >
              Próximo →
            </button>
          </div>
        </div>

        {/* Visualização Mensal */}
        {view === 'mes' && (
          <div className="bg-white rounded-lg shadow p-2 md:p-6">
            <div className="grid grid-cols-7 gap-1 md:gap-2 mb-2 md:mb-4">
              {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((dia) => (
                <div key={dia} className="text-center font-semibold text-[10px] md:text-sm text-gray-900">
                  {dia}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {getDiasDoMes(mesAtual).map((dia, index) => {
                if (!dia) {
                  return <div key={index} className="h-24 bg-gray-100 rounded" />;
                }

                const locacoesDoDia = getLocacoesDoDia(dia);
                const hoje = new Date();
                const isHoje = dia.toDateString() === hoje.toDateString();

                return (
                  <div
                    key={index}
                    onClick={() => setDiaSelecionado(dia)}
                    className={`h-24 border rounded p-2 cursor-pointer hover:bg-gray-100 ${
                      isHoje ? 'border-emerald-500 border-2' : 'border-gray-300'
                    }`}
                  >
                    <div className="font-semibold text-sm mb-1 text-gray-900">{dia.getDate()}</div>
                    <div className="space-y-1">
                      {locacoesDoDia.slice(0, 3).map((locacao) => (
                        <div
                          key={locacao.id}
                          className="flex items-center gap-1"
                        >
                          <div
                            className={`text-xs px-1 py-0.5 rounded text-white truncate flex-1 ${getStatusColor(locacao.status_locacao)}`}
                          >
                            {locacao.cliente_nome || (locacao.cliente?.nome) || 'Cliente'}
                          </div>
                          <div
                            className={`w-2 h-2 rounded-full ${getPagamentoColor(locacao.status_pagamento)}`}
                            title={`Pagamento: ${locacao.status_pagamento}`}
                          />
                        </div>
                      ))}
                      {locacoesDoDia.length > 3 && (
                        <div className="text-xs text-gray-900">+{locacoesDoDia.length - 3}</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Detalhes do Dia Selecionado */}
        {diaSelecionado && (
          <div className="bg-white rounded-lg shadow p-6 mt-6">
            <h3 className="text-lg font-semibold mb-4 text-gray-900">
              Locações em {formatarData(diaSelecionado)}
            </h3>

            {getLocacoesDoDia(diaSelecionado).length === 0 ? (
              <p className="text-gray-900">Nenhuma locação neste dia.</p>
            ) : (
              <div className="space-y-4">
                {getLocacoesDoDia(diaSelecionado).map((locacao) => (
                  <div key={locacao.id} className="border-l-4 pl-4 py-2" style={{ borderLeftColor: getStatusColor(locacao.status_locacao).replace('bg-', '') }}>
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-semibold text-gray-900">
                          {locacao.horario_inicio} - {locacao.horario_fim}
                        </p>
                        <p className="text-sm text-gray-900">
                          {locacao.cliente_nome || (locacao.cliente?.nome) || 'Cliente não informado'}
                        </p>
                        <p className="text-xs text-gray-900">
                          {locacao.locacao_item && locacao.locacao_item.length > 0
                            ? locacao.locacao_item.map(item => 
                                item.brinquedo_nome || item.brinquedo?.nome || 'Brinquedo não informado'
                              ).join(', ')
                            : 'Nenhum brinquedo'
                          }
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                          <span className="text-xs text-gray-600">Pagamento:</span>
                          <span className={`px-2 py-1 rounded text-xs text-white ${getPagamentoColor(locacao.status_pagamento)}`}>
                            {locacao.status_pagamento}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs text-gray-600">Valor:</span>
                          <span className="text-xs font-semibold text-gray-900">
                            R$ {locacao.valor_total?.toFixed(2) || '0.00'}
                            {(locacao.aReceber ?? 0) > 0
                              ? <span className="text-amber-600"> · falta R$ {(locacao.aReceber ?? 0).toFixed(2)}</span>
                              : <span className="text-emerald-600"> · pago</span>}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-1 rounded text-xs text-white ${getStatusColor(locacao.status_locacao)}`}>
                          {locacao.status_locacao}
                        </span>
                        <button
                          onClick={() => abrirModalEdicao(locacao)}
                          className="p-2 hover:bg-gray-100 rounded text-blue-600"
                          title="Editar"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={() => cancelarLocacao(locacao.id)}
                          className="p-2 hover:bg-gray-100 rounded text-red-600"
                          title="Cancelar"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            
            <button
              onClick={() => setDiaSelecionado(null)}
              className="mt-4 text-gray-600 hover:text-gray-800"
            >
              Fechar
            </button>
          </div>
        )}

        {/* Modal de Edição */}
        {mostrarModalEdicao && locacaoSelecionada && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-md">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Editar Locação</h3>
                <button
                  onClick={fecharModalEdicao}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Status da Locação
                  </label>
                  <select
                    value={editFormData.status_locacao}
                    onChange={(e) => setEditFormData({ ...editFormData, status_locacao: e.target.value })}
                    className="w-full border border-gray-300 rounded-md px-3 py-2 text-gray-900"
                  >
                    <option value="orcamento">Orçamento</option>
                    <option value="confirmada">Confirmada</option>
                    <option value="em_andamento">Em Andamento</option>
                    <option value="concluida">Concluída</option>
                    <option value="cancelada">Cancelada</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Status do Pagamento
                  </label>
                  <select
                    value={editFormData.status_pagamento}
                    onChange={(e) => setEditFormData({ ...editFormData, status_pagamento: e.target.value })}
                    className="w-full border border-gray-300 rounded-md px-3 py-2 text-gray-900"
                  >
                    <option value="pendente">Pendente</option>
                    <option value="parcial">Parcial (Sinal)</option>
                    <option value="pago">Pago</option>
                  </select>
                </div>

                <div className="flex justify-end gap-2 mt-6">
                  <button
                    onClick={fecharModalEdicao}
                    className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={salvarEdicao}
                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                  >
                    Salvar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Legenda */}
        <div className="bg-white rounded-lg shadow p-4 mt-6">
          <h4 className="font-semibold mb-2">Legenda de Status</h4>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm font-medium mb-2">Status da Locação:</p>
              <div className="flex flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-blue-500 rounded"></div>
                  <span className="text-sm">Confirmada</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-yellow-500 rounded"></div>
                  <span className="text-sm">Em Andamento</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-green-500 rounded"></div>
                  <span className="text-sm">Concluída</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-red-500 rounded"></div>
                  <span className="text-sm">Cancelada</span>
                </div>
              </div>
            </div>
            <div>
              <p className="text-sm font-medium mb-2">Status do Pagamento:</p>
              <div className="flex flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-green-500 rounded"></div>
                  <span className="text-sm">Pago</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-yellow-500 rounded"></div>
                  <span className="text-sm">Parcial (Sinal)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-red-500 rounded"></div>
                  <span className="text-sm">Pendente</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
