import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertCircle, Loader2, TrendingUp } from 'lucide-react';
import { trpc } from '@/lib/trpc';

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
  const [metrics, setMetrics] = useState<Metrics>({
    totalOrders: 0,
    totalValue: 0,
    avgTicket: 0,
    maxOrder: 0,
  });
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

  const queryParams = useMemo(() => ({
    startDate: new Date(startDate).getTime(),
    endDate: new Date(endDate).getTime(),
  }), [startDate, endDate]);

  // Usar tRPC para buscar vendas diárias (que já vêm do Bling sincronizado)
  const { data: dailySales = [], isLoading } = trpc.sales.dailySales.useQuery(
    queryParams,
    { enabled: !!startDate && !!endDate }
  );

  // Converter dados de vendas diárias em pedidos para exibição
  const orders: Order[] = useMemo(() => {
    if (!dailySales || dailySales.length === 0) return [];
    
    return dailySales.map((sale: any, index: number) => {
      // date vem como timestamp (ms) do servidor
      const dateObj = new Date(sale.date);
      const dateStr = dateObj.toISOString().split('T')[0];
      return {
        numero: `VND-${dateStr}-${String(index + 1).padStart(3, '0')}`,
        dataEmissao: dateStr,
        cliente: { nome: 'Venda Sincronizada' },
        total: sale.totalSales || 0,
      };
    });
  }, [dailySales]);

  // Atualizar métricas
  useEffect(() => {
    const total = orders.length;
    const sum = orders.reduce((acc, order) => acc + (order.total || 0), 0);
    const avg = total > 0 ? sum / total : 0;
    const max = total > 0 ? Math.max(...orders.map(o => o.total || 0)) : 0;

    setMetrics({
      totalOrders: total,
      totalValue: sum,
      avgTicket: avg,
      maxOrder: max,
    });
  }, [orders]);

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
    }).format(value / 100);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('pt-BR');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground mb-2">📊 Pedidos Bling</h1>
        <p className="text-foreground/60">Acompanhe suas vendas sincronizadas em tempo real</p>
      </div>

      {/* Filtros */}
      <Card className="cinema-card">
        <CardHeader>
          <CardTitle className="text-lg text-foreground">Filtros</CardTitle>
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
              <label className="text-sm text-foreground/60 block mb-2">Data Inicial</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-accent/20 rounded text-foreground text-sm"
              />
            </div>
            <div>
              <label className="text-sm text-foreground/60 block mb-2">Data Final</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-accent/20 rounded text-foreground text-sm"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Status de sincronização */}
      {isLoading && (
        <div className="bg-accent/10 border border-accent/50 rounded-lg p-4 flex items-center gap-3">
          <Loader2 className="w-5 h-5 text-accent animate-spin" />
          <span className="text-accent">Carregando dados sincronizados do Bling...</span>
        </div>
      )}

      {/* Métricas */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="cinema-card">
          <CardContent className="pt-6">
            <div className="text-sm text-foreground/60 mb-2">Total de Vendas</div>
            <div className="text-3xl font-bold text-accent">
              {isLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : metrics.totalOrders}
            </div>
            <div className="text-xs text-foreground/50 mt-2">Período selecionado</div>
          </CardContent>
        </Card>

        <Card className="cinema-card">
          <CardContent className="pt-6">
            <div className="text-sm text-foreground/60 mb-2">Valor Total</div>
            <div className="text-3xl font-bold text-accent">
              {isLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : formatCurrency(metrics.totalValue)}
            </div>
            <div className="text-xs text-foreground/50 mt-2">Vendas do período</div>
          </CardContent>
        </Card>

        <Card className="cinema-card">
          <CardContent className="pt-6">
            <div className="text-sm text-foreground/60 mb-2">Ticket Médio</div>
            <div className="text-3xl font-bold text-accent">
              {isLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : formatCurrency(metrics.avgTicket)}
            </div>
            <div className="text-xs text-foreground/50 mt-2">Média por venda</div>
          </CardContent>
        </Card>

        <Card className="cinema-card">
          <CardContent className="pt-6">
            <div className="text-sm text-foreground/60 mb-2">Maior Venda</div>
            <div className="text-3xl font-bold text-accent">
              {isLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : formatCurrency(metrics.maxOrder)}
            </div>
            <div className="text-xs text-foreground/50 mt-2">Venda mais alta</div>
          </CardContent>
        </Card>
      </div>

      {/* Tabela */}
      <Card className="cinema-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-background border-b border-accent/20">
              <tr>
                <th
                  className="px-6 py-3 text-left text-xs font-semibold text-accent cursor-pointer hover:bg-accent/5"
                  onClick={() => {
                    if (sortBy === 'numero') {
                      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                    } else {
                      setSortBy('numero');
                      setSortOrder('asc');
                    }
                  }}
                >
                  Número ↕️
                </th>
                <th
                  className="px-6 py-3 text-left text-xs font-semibold text-accent cursor-pointer hover:bg-accent/5"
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
                  className="px-6 py-3 text-left text-xs font-semibold text-accent cursor-pointer hover:bg-accent/5"
                  onClick={() => {
                    if (sortBy === 'cliente') {
                      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                    } else {
                      setSortBy('cliente');
                      setSortOrder('asc');
                    }
                  }}
                >
                  Cliente
                </th>
                <th
                  className="px-6 py-3 text-right text-xs font-semibold text-accent cursor-pointer hover:bg-accent/5"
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
            <tbody>
              {sortedOrders.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-foreground/50">
                    {isLoading ? 'Carregando...' : 'Nenhuma venda encontrada'}
                  </td>
                </tr>
              ) : (
                sortedOrders.map((order, index) => (
                  <tr
                    key={index}
                    className="border-b border-accent/10 hover:bg-accent/5 transition-colors"
                  >
                    <td className="px-6 py-4 text-sm text-foreground">{order.numero}</td>
                    <td className="px-6 py-4 text-sm text-foreground">{formatDate(order.dataEmissao)}</td>
                    <td className="px-6 py-4 text-sm text-foreground">{order.cliente?.nome || '-'}</td>
                    <td className="px-6 py-4 text-sm text-accent font-bold text-right">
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
