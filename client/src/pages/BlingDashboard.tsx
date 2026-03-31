import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertCircle, Loader2, TrendingUp } from 'lucide-react';

interface Order {
  numero: string;
  dataEmissao: string;
  cliente?: {
    nome: string;
  };
  total: number;
}

interface Metrics {
  totalOrders: number;
  totalValue: number;
  avgTicket: number;
  maxOrder: number;
}

export default function BlingDashboard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [metrics, setMetrics] = useState<Metrics>({
    totalOrders: 0,
    totalValue: 0,
    avgTicket: 0,
    maxOrder: 0,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState<'numero' | 'data' | 'cliente' | 'total'>('data');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Definir datas padrão ao carregar
  useEffect(() => {
    const today = new Date();
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    
    setStartDate(startOfMonth.toISOString().split('T')[0]);
    setEndDate(today.toISOString().split('T')[0]);
  }, []);

  // Carregar pedidos
  const loadOrders = async () => {
    if (!startDate || !endDate) {
      setError('Selecione as datas inicial e final');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Buscar todos os pedidos atendidos do período
      const allOrders: Order[] = [];
      let page = 1;
      let hasMore = true;

      while (hasMore) {
        const response = await fetch(
          `https://www.bling.com.br/Api/v3/pedidos/vendas?` +
          `idSituacao=9&` +
          `dataInicial=${startDate}&` +
          `dataFinal=${endDate}&` +
          `limite=100&` +
          `pagina=${page}`,
          {
            headers: {
              'Authorization': `Bearer ${localStorage.getItem('bling_access_token') || ''}`,
              'Accept': 'application/json',
            },
          }
        );

        if (!response.ok) {
          throw new Error(`Erro ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();

        if (data.data && Array.isArray(data.data)) {
          allOrders.push(...data.data);
        }

        hasMore = data.meta?.hasNextPage || false;
        page++;
      }

      setOrders(allOrders);
      updateMetrics(allOrders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar pedidos');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Atualizar métricas
  const updateMetrics = (orderList: Order[]) => {
    const total = orderList.length;
    const sum = orderList.reduce((acc, order) => acc + (order.total || 0), 0);
    const avg = total > 0 ? sum / total : 0;
    const max = total > 0 ? Math.max(...orderList.map(o => o.total || 0)) : 0;

    setMetrics({
      totalOrders: total,
      totalValue: sum,
      avgTicket: avg,
      maxOrder: max,
    });
  };

  // Ordenar pedidos
  const sortedOrders = [...orders].sort((a, b) => {
    let aVal: any, bVal: any;

    switch (sortBy) {
      case 'numero':
        aVal = parseInt(a.numero) || 0;
        bVal = parseInt(b.numero) || 0;
        break;
      case 'data':
        aVal = new Date(a.dataEmissao).getTime();
        bVal = new Date(b.dataEmissao).getTime();
        break;
      case 'cliente':
        aVal = (a.cliente?.nome || '').toLowerCase();
        bVal = (b.cliente?.nome || '').toLowerCase();
        break;
      case 'total':
        aVal = a.total || 0;
        bVal = b.total || 0;
        break;
      default:
        return 0;
    }

    if (sortOrder === 'asc') {
      return aVal > bVal ? 1 : aVal < bVal ? -1 : 0;
    } else {
      return aVal < bVal ? 1 : aVal > bVal ? -1 : 0;
    }
  });

  // Definir período
  const setPeriod = (type: 'today' | 'week' | 'month' | 'lastMonth') => {
    const today = new Date();
    let start, end = today;

    switch (type) {
      case 'today':
        start = today;
        break;
      case 'week':
        start = new Date(today);
        start.setDate(today.getDate() - 7);
        break;
      case 'month':
        start = new Date(today.getFullYear(), today.getMonth(), 1);
        break;
      case 'lastMonth':
        end = new Date(today.getFullYear(), today.getMonth(), 0);
        start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
        break;
    }

    setStartDate(start.toISOString().split('T')[0]);
    setEndDate(end.toISOString().split('T')[0]);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('pt-BR');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">📊 Pedidos Bling</h1>
        <p className="text-gray-400">Acompanhe seus pedidos atendidos em tempo real</p>
      </div>

      {/* Erro */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/50 rounded-lg p-4 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-500" />
          <span className="text-red-400">{error}</span>
        </div>
      )}

      {/* Filtros */}
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-lg">Filtros</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Período rápido */}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPeriod('today')}
              className="text-xs"
            >
              Hoje
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPeriod('week')}
              className="text-xs"
            >
              Semana
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPeriod('month')}
              className="text-xs"
            >
              Mês
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPeriod('lastMonth')}
              className="text-xs"
            >
              Mês Passado
            </Button>
          </div>

          {/* Datas */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-gray-400 block mb-2">Data Inicial</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded text-white text-sm"
              />
            </div>
            <div>
              <label className="text-sm text-gray-400 block mb-2">Data Final</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded text-white text-sm"
              />
            </div>
          </div>

          {/* Botão atualizar */}
          <Button
            onClick={loadOrders}
            disabled={loading}
            className="w-full bg-green-600 hover:bg-green-700 text-white"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Carregando...
              </>
            ) : (
              <>
                <TrendingUp className="w-4 h-4 mr-2" />
                Atualizar
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Métricas */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="pt-6">
            <div className="text-sm text-gray-400 mb-2">Total de Pedidos</div>
            <div className="text-3xl font-bold text-green-500">
              {metrics.totalOrders}
            </div>
            <div className="text-xs text-gray-500 mt-2">Atendidos no período</div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="pt-6">
            <div className="text-sm text-gray-400 mb-2">Valor Total</div>
            <div className="text-3xl font-bold text-green-500">
              {formatCurrency(metrics.totalValue)}
            </div>
            <div className="text-xs text-gray-500 mt-2">Vendas do período</div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="pt-6">
            <div className="text-sm text-gray-400 mb-2">Ticket Médio</div>
            <div className="text-3xl font-bold text-green-500">
              {formatCurrency(metrics.avgTicket)}
            </div>
            <div className="text-xs text-gray-500 mt-2">Média por pedido</div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="pt-6">
            <div className="text-sm text-gray-400 mb-2">Maior Venda</div>
            <div className="text-3xl font-bold text-green-500">
              {formatCurrency(metrics.maxOrder)}
            </div>
            <div className="text-xs text-gray-500 mt-2">Pedido mais alto</div>
          </CardContent>
        </Card>
      </div>

      {/* Tabela */}
      <Card className="bg-slate-900 border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-800 border-b border-slate-700">
              <tr>
                <th
                  className="px-6 py-3 text-left text-xs font-semibold text-green-500 cursor-pointer hover:bg-slate-700"
                  onClick={() => {
                    if (sortBy === 'numero') {
                      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                    } else {
                      setSortBy('numero');
                      setSortOrder('desc');
                    }
                  }}
                >
                  Número ↕️
                </th>
                <th
                  className="px-6 py-3 text-left text-xs font-semibold text-green-500 cursor-pointer hover:bg-slate-700"
                  onClick={() => {
                    if (sortBy === 'data') {
                      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                    } else {
                      setSortBy('data');
                      setSortOrder('desc');
                    }
                  }}
                >
                  Data ↕️
                </th>
                <th
                  className="px-6 py-3 text-left text-xs font-semibold text-green-500 cursor-pointer hover:bg-slate-700"
                  onClick={() => {
                    if (sortBy === 'cliente') {
                      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                    } else {
                      setSortBy('cliente');
                      setSortOrder('desc');
                    }
                  }}
                >
                  Cliente
                </th>
                <th
                  className="px-6 py-3 text-left text-xs font-semibold text-green-500 cursor-pointer hover:bg-slate-700"
                  onClick={() => {
                    if (sortBy === 'total') {
                      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                    } else {
                      setSortBy('total');
                      setSortOrder('desc');
                    }
                  }}
                >
                  Total ↕️
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700">
              {sortedOrders.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-gray-400">
                    {loading ? 'Carregando...' : 'Nenhum pedido encontrado'}
                  </td>
                </tr>
              ) : (
                sortedOrders.map((order) => (
                  <tr key={order.numero} className="hover:bg-slate-800/50 transition">
                    <td className="px-6 py-4 text-sm font-semibold text-green-500">
                      #{order.numero}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-400">
                      {formatDate(order.dataEmissao)}
                    </td>
                    <td className="px-6 py-4 text-sm text-white">
                      {order.cliente?.nome || 'N/A'}
                    </td>
                    <td className="px-6 py-4 text-sm font-semibold text-green-500">
                      {formatCurrency(order.total)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
