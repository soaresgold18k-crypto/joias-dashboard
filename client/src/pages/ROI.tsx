import { Card } from "@/components/ui/card";
import { TrendingUp, DollarSign, Target, BarChart3, Loader2 } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ComposedChart, Bar, Area, AreaChart } from "recharts";
import { trpc } from "@/lib/trpc";
import { useState, useMemo, useEffect } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { AdvertisedProductsAnalysis } from "@/components/AdvertisedProductsAnalysis";

// Products to track in ROI
const TRACKED_PRODUCTS = [
  "CORRENTE + PULSEIRA IMPERADOR 4MM ( OFERTAS )",
  "CORRENTE CARTIER + PINGENTE CRUZ TRANÇADA ( OFERTAS )"
];

// Custom Tooltip Component with Brazilian Currency Formatting
const CustomChartTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const formatValue = (value: any, name: string) => {
      // Handle null, undefined, or non-number values
      if (value === null || value === undefined || typeof value !== 'number') {
        return 'N/A';
      }
      
      // Format as currency for sales values
      if (name.includes('Vendas')) {
        return new Intl.NumberFormat('pt-BR', {
          style: 'currency',
          currency: 'BRL',
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(value);
      }
      
      // Format as percentage for ROI
      if (name.includes('ROI')) {
        return `${value.toFixed(1)}%`;
      }
      
      return value.toFixed(2);
    };
    
    return (
      <div className="bg-slate-900 border border-slate-700 rounded-lg p-3 shadow-lg">
        <p className="text-slate-200 text-sm font-semibold mb-2">{label}</p>
        {payload.map((entry: any, index: number) => {
          // Skip entries without name or color
          if (!entry || !entry.name || !entry.color) return null;
          return (
            <div key={index} className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full" style={{ backgroundColor: entry.color }} />
              <span className="text-xs" style={{ color: entry.color }}>
                {entry.name}: {formatValue(entry.value, entry.name)}
              </span>
            </div>
          );
        })}
      </div>
    );
  }
  return null;
};

export default function ROI() {
  const { isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<'vendas' | 'gastos'>('vendas');
  const [filterPeriod, setFilterPeriod] = useState<'1' | '7' | '14' | '30' | 'custom'>('30');
  const [customStartDate, setCustomStartDate] = useState<string>(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
  const [isTokenExpired, setIsTokenExpired] = useState(false);
  const { data: tokenData } = trpc.bling.getToken.useQuery();

  // Check if Bling token is expired
  useEffect(() => {
    if (tokenData?.token?.expiresAt) {
      const expiresAt = new Date(tokenData.token.expiresAt).getTime();
      const now = Date.now();
      setIsTokenExpired(now > expiresAt);
    }
  }, [tokenData]);
  const [customEndDate, setCustomEndDate] = useState<string>(new Date().toISOString().split('T')[0]);

  const [dateRange, setDateRange] = useState({
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime(),
    endDate: new Date().getTime(),
  });

  const handlePeriodChange = (period: '1' | '7' | '14' | '30' | 'custom') => {
    setFilterPeriod(period);
    if (period !== 'custom') {
      const days = parseInt(period);
      const endDate = new Date();
      const startDate = new Date(endDate.getTime() - days * 24 * 60 * 60 * 1000);
      setDateRange({
        startDate: startDate.getTime(),
        endDate: endDate.getTime(),
      });
    }
  };

  const handleCustomDateChange = () => {
    const startDate = new Date(customStartDate);
    const endDate = new Date(customEndDate);
    setDateRange({
      startDate: startDate.getTime(),
      endDate: endDate.getTime(),
    });
  };

  const queryParams = useMemo(() => ({
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
  }), [dateRange.startDate, dateRange.endDate]);

 // Filter sales data for tracked products only
const filterSalesByTrackedProducts = (sales: any[]) => {
  return sales.filter(sale => 
    TRACKED_PRODUCTS.some(product => 
      sale.productName?.includes(product) || product.includes(sale.productName)
    )
  );
};

const { data: summary, isLoading: summaryLoading } = trpc.dashboard.summary.useQuery(
    queryParams,
    { enabled: isAuthenticated }
  );

  const { data: facebookMetrics, isLoading: facebookLoading } = trpc.facebook.metrics.useQuery(
    queryParams,
    { enabled: isAuthenticated }
  );

  const totalSales = summary?.totalSales || 0;
  const totalOrders = summary?.totalItems || 0;
  const facebookSpend = facebookMetrics?.totalSpend || 0;
  const roi = facebookSpend > 0 ? ((totalSales - facebookSpend) / facebookSpend * 100).toFixed(2) : 0;
  const roas = facebookSpend > 0 ? (totalSales / facebookSpend).toFixed(2) : 0;
  const profit = totalSales - facebookSpend;

  const { data: dailySalesData, isLoading: dailySalesLoading } = trpc.dashboard.dailySales.useQuery(
    queryParams,
    { enabled: isAuthenticated }
  );

  // facebookSpend is in reais from metrics, convert to centavos for backend
  const { data: detailedProfit } = trpc.dashboard.detailedProfitMetrics.useQuery(
    { ...queryParams, facebookSpend: Math.round(facebookSpend * 100) },
    { enabled: isAuthenticated && facebookSpend > 0 }
  );

  const { data: campaignsData, isLoading: campaignsLoading } = trpc.facebook.campaigns.useQuery(
    queryParams,
    { enabled: isAuthenticated }
  );

  const { data: dailyFacebookSpends } = trpc.facebook.dailySpends.useQuery(
    queryParams,
    { enabled: isAuthenticated }
  );

  const dailySales = useMemo(() => {
    if (!dailySalesData) return [];
    return dailySalesData.map(sale => {
      const spend = dailyFacebookSpends?.find(s => s.date === sale.date)?.spend || 0;
      const dayProfit = sale.total - spend;
      const dayROI = spend > 0 ? ((dayProfit / spend) * 100) : 0;
      return {
        date: sale.date,
        sales: sale.total,
        facebookSpend: spend,
        roi: dayROI,
      };
    });
  }, [dailySalesData, dailyFacebookSpends]);

  const { mutate: syncSales, isPending: syncSalesPending } = trpc.products.syncSales.useMutation({
    onSuccess: (result) => {
      if (result.success) {
        console.log('[ROI Sync] Vendas sincronizadas com sucesso');
      } else {
        console.error(`❌ ${result.message}`);
      }
    },
    onError: (error) => {
      console.error(`❌ Erro ao sincronizar vendas: ${error.message}`);
    },
  });

  const isLoading = summaryLoading || facebookLoading || dailySalesLoading || !dailyFacebookSpends;

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto">
        {isTokenExpired && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/50 rounded-lg">
            <p className="text-red-500 font-bold">Token do Bling expirado</p>
            <p className="text-red-500/80 text-sm">Por favor, volte ao Dashboard e clique em Reconectar Bling para continuar sincronizando vendas.</p>
          </div>
        )}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-2">ROI - Retorno do Investimento</h1>
          <p className="text-foreground/60">Análise completa de vendas vs gastos com Facebook Ads</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card className="bg-card border-border p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-foreground/60 mb-2">Total de Vendas (Mês)</p>
                <h2 className="text-3xl font-bold text-accent">
                  {isLoading ? "..." : `R$ ${(totalSales / 100).toFixed(2)}`}
                </h2>
              </div>
              <DollarSign className="w-8 h-8 text-accent/60" />
            </div>
          </Card>

          <Card className="bg-card border-border p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-foreground/60 mb-2">Gasto Facebook Ads</p>
                <h2 className="text-3xl font-bold text-orange-500">
                  {isLoading ? "..." : `R$ ${(facebookSpend).toFixed(2)}`}
                </h2>
              </div>
              <Target className="w-8 h-8 text-orange-500/60" />
            </div>
          </Card>

          <Card className="bg-card border-border p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-foreground/60 mb-2">ROAS</p>
                <h2 className="text-3xl font-bold text-blue-500">
                  {isLoading ? "..." : `${roas}x`}
                </h2>
                <p className="text-xs text-foreground/40 mt-1">Retorno por real gasto</p>
              </div>
              <BarChart3 className="w-8 h-8 text-blue-500/60" />
            </div>
          </Card>

          <Card className="bg-card border-border p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-foreground/60 mb-2">ROI</p>
                <h2 className="text-3xl font-bold text-green-500">
                  {isLoading ? "..." : `${roi}%`}
                </h2>
                <p className="text-xs text-foreground/40 mt-1">Lucro sobre investimento</p>
              </div>
              <TrendingUp className="w-8 h-8 text-green-500/60" />
            </div>
          </Card>
        </div>

        <Card className="bg-card border-border p-6 mb-8 overflow-hidden">
          <div className="mb-6">
            <h3 className="text-xl font-bold text-foreground mb-2">Vendas Diárias x ROI</h3>
            <p className="text-sm text-foreground/60">Análise comparativa de vendas e retorno sobre investimento</p>
          </div>
          <div className="relative rounded-lg p-2 md:p-4 w-full md:w-[600px] mx-auto" style={{ 
            height: dailySales.length === 0 ? 'auto' : '500px',
            background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.8) 0%, rgba(30, 27, 75, 0.6) 25%, rgba(88, 28, 135, 0.5) 50%, rgba(139, 92, 246, 0.4) 75%, rgba(59, 130, 246, 0.3) 100%)',
            border: '1px solid rgba(139, 92, 246, 0.3)',
            boxShadow: '0 0 40px rgba(139, 92, 246, 0.15), inset 0 0 40px rgba(139, 92, 246, 0.05)'
          }}>
            {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center z-10 bg-card/60 rounded-lg">
                <Loader2 className="w-6 h-6 animate-spin text-accent" />
              </div>
            )}
            {!isLoading && dailySales.length === 0 && (
              <div className="flex items-center justify-center h-64 text-foreground/60">
                <p>Nenhum dado disponível para o período selecionado</p>
              </div>
            )}
            {!isLoading && dailySales.length > 0 && (
            <ResponsiveContainer width="100%" height={450}>
              <ComposedChart data={dailySales} margin={{ top: 10, right: 30, left: 0, bottom: 30 }}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#a855f7" stopOpacity={0.4} />
                    <stop offset="50%" stopColor="#7c3aed" stopOpacity={0.2} />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" stroke="#334155" opacity={0.5} />
                <XAxis 
                  dataKey="date" 
                  stroke="#94a3b8" 
                  style={{ fontSize: '11px' }}
                  tick={{ fill: '#cbd5e1' }}
                  angle={-45}
                  textAnchor="end"
                  height={80}
                />
                <YAxis 
                  yAxisId="left" 
                  stroke="#a855f7" 
                  style={{ fontSize: '12px' }}
                  tick={{ fill: '#cbd5e1' }}
                  label={{ value: 'Vendas (R$)', angle: -90, position: 'insideLeft', offset: 10, fill: '#a855f7' }}
                />
                <YAxis 
                  yAxisId="right" 
                  orientation="right" 
                  stroke="#3b82f6" 
                  style={{ fontSize: '12px' }}
                  tick={{ fill: '#cbd5e1' }}
                  label={{ value: 'ROI (%)', angle: 90, position: 'insideRight', offset: 10, fill: '#3b82f6' }}
                />
                <Tooltip content={<CustomChartTooltip />} />
                <Legend 
                  wrapperStyle={{ paddingTop: '20px' }}
                  iconType="line"
                />
                <Area 
                  yAxisId="left" 
                  type="monotone" 
                  dataKey="sales" 
                  fill="url(#colorSales)" 
                  stroke="#a855f7" 
                  strokeWidth={3}
                  name="Vendas (R$)"
                  isAnimationActive={true}
                  animationDuration={800}
                />
                <Bar 
                  yAxisId="right" 
                  dataKey="roi" 
                  fill="#3b82f6" 
                  name="ROI (%)"
                  radius={[8, 8, 0, 0]}
                  isAnimationActive={true}
                  animationDuration={800}
                  opacity={0.8}
                />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
          {dailySales.length > 0 && (
            <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-400">
                <div className="w-3 h-3 rounded-full bg-cyan-500" />
                <span>Vendas em Reais</span>
              </div>
              <div className="flex items-center gap-2 text-slate-400">
                <div className="w-3 h-3 rounded-full bg-emerald-500" />
                <span>ROI em Percentual</span>
              </div>
              <div className="flex items-center gap-2 text-slate-400">
                <span className="text-cyan-500 font-bold">▬</span>
                <span>Área sombreada</span>
              </div>
              <div className="flex items-center gap-2 text-slate-400">
                <span className="text-emerald-500 font-bold">●</span>
                <span>Pontos de dados</span>
              </div>
            </div>
          )}
        </Card>

        <Card className="bg-card border-border p-6 mb-8">
          <div className="mb-6">
            <h3 className="text-xl font-bold text-foreground mb-4">Vendas vs Gastos - Comparativo Diário</h3>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => handlePeriodChange('1')} className={`px-4 py-2 rounded font-semibold transition-all ${filterPeriod === '1' ? 'bg-accent text-accent-foreground' : 'bg-background border border-border text-foreground hover:bg-background/80'}`}>Diário</button>
              <button onClick={() => handlePeriodChange('7')} className={`px-4 py-2 rounded font-semibold transition-all ${filterPeriod === '7' ? 'bg-accent text-accent-foreground' : 'bg-background border border-border text-foreground hover:bg-background/80'}`}>7 dias</button>
              <button onClick={() => handlePeriodChange('14')} className={`px-4 py-2 rounded font-semibold transition-all ${filterPeriod === '14' ? 'bg-accent text-accent-foreground' : 'bg-background border border-border text-foreground hover:bg-background/80'}`}>14 dias</button>
              <button onClick={() => handlePeriodChange('30')} className={`px-4 py-2 rounded font-semibold transition-all ${filterPeriod === '30' ? 'bg-accent text-accent-foreground' : 'bg-background border border-border text-foreground hover:bg-background/80'}`}>30 dias</button>
              <button onClick={() => handlePeriodChange('custom')} className={`px-4 py-2 rounded font-semibold transition-all ${filterPeriod === 'custom' ? 'bg-accent text-accent-foreground' : 'bg-background border border-border text-foreground hover:bg-background/80'}`}>Personalizado</button>
            </div>
            {filterPeriod === 'custom' && (
              <div className="mt-4 flex gap-4 flex-wrap">
                <div>
                  <label className="text-sm text-foreground/60 block mb-1">Data Inicial</label>
                  <input type="date" value={customStartDate} onChange={(e) => setCustomStartDate(e.target.value)} className="px-3 py-2 bg-background border border-border rounded text-foreground" />
                </div>
                <div>
                  <label className="text-sm text-foreground/60 block mb-1">Data Final</label>
                  <input type="date" value={customEndDate} onChange={(e) => setCustomEndDate(e.target.value)} className="px-3 py-2 bg-background border border-border rounded text-foreground" />
                </div>
                <div className="flex items-end">
                  <button onClick={handleCustomDateChange} className="px-4 py-2 bg-accent text-accent-foreground rounded font-semibold hover:bg-accent/90">Aplicar</button>
                </div>
              </div>
            )}
          </div>
          <div className="relative rounded-lg p-4 w-full" style={{ 
            height: dailySales.length === 0 ? 'auto' : '500px',
            background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.8) 0%, rgba(30, 27, 75, 0.6) 25%, rgba(20, 83, 45, 0.3) 50%, rgba(15, 23, 42, 0.8) 100%)',
            border: '1px solid rgba(34, 197, 94, 0.2)',
            boxShadow: '0 0 30px rgba(34, 197, 94, 0.1)'
          }}>
            {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center z-10 bg-card/60 rounded-lg">
                <Loader2 className="w-6 h-6 animate-spin text-accent" />
              </div>
            )}
            {!isLoading && dailySales.length === 0 && (
              <div className="flex items-center justify-center h-64 text-foreground/60">
                <p>Nenhum dado disponível para o período selecionado</p>
              </div>
            )}
            {!isLoading && dailySales.length > 0 && (
            <ResponsiveContainer width="100%" height={450}>
              <ComposedChart data={dailySales} margin={{ top: 10, right: 30, left: 0, bottom: 30 }}>
                <CartesianGrid strokeDasharray="4 4" stroke="#334155" opacity={0.5} />
                <XAxis 
                  dataKey="date" 
                  stroke="#94a3b8" 
                  style={{ fontSize: '11px' }}
                  tick={{ fill: '#cbd5e1' }}
                  angle={-45}
                  textAnchor="end"
                  height={80}
                />
                <YAxis 
                  stroke="#22c55e" 
                  style={{ fontSize: '12px' }}
                  tick={{ fill: '#cbd5e1' }}
                  label={{ value: 'Valor (R$)', angle: -90, position: 'insideLeft', offset: 10, fill: '#22c55e' }}
                />
                <Tooltip content={<CustomChartTooltip />} />
                <Legend wrapperStyle={{ paddingTop: '20px' }} />
                <Bar dataKey="sales" fill="#22c55e" name="Vendas (R$)" radius={[8, 8, 0, 0]} isAnimationActive={true} animationDuration={800} />
                <Bar dataKey="facebookSpend" fill="#ef4444" name="Gastos (R$)" radius={[8, 8, 0, 0]} isAnimationActive={true} animationDuration={800} />
              </ComposedChart>
            </ResponsiveContainer>
            )}
          </div>
          {dailySales.length > 0 && (
            <div className="mt-4 grid grid-cols-2 md:grid-cols-2 gap-4 text-sm">
              <div className="flex items-center gap-2 text-slate-400">
                <div className="w-4 h-4 rounded bg-green-500" />
                <span>Vendas (R$) - Barra Verde</span>
              </div>
              <div className="flex items-center gap-2 text-slate-400">
                <div className="w-4 h-4 rounded bg-red-500" />
                <span>Gastos (R$) - Barra Vermelha</span>
              </div>
            </div>
          )}
        </Card>

        <Card className="bg-card border-border p-6 mb-8">
          <h3 className="text-xl font-bold text-foreground mb-6">Comparativo Detalhado</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-background/50 rounded-lg p-4">
              <p className="text-sm text-foreground/60 mb-2">Total de Vendas</p>
              <p className="text-2xl font-bold text-accent mb-2">R$ {(totalSales / 100).toFixed(2)}</p>
              <div className="w-full bg-background rounded-full h-2">
                <div className="bg-accent h-2 rounded-full" style={{ width: '100%' }} />
              </div>
            </div>
            <div className="bg-background/50 rounded-lg p-4">
              <p className="text-sm text-foreground/60 mb-2">Gasto Facebook Ads</p>
              <p className="text-2xl font-bold text-orange-500 mb-2">R$ {(facebookSpend).toFixed(2)}</p>
              <div className="w-full bg-background rounded-full h-2">
                <div className="bg-orange-500 h-2 rounded-full" style={{ width: `${totalSales > 0 ? (facebookSpend / totalSales * 100) : 0}%` }} />
              </div>
            </div>
            <div className="bg-background/50 rounded-lg p-4">
              <p className="text-sm text-foreground/60 mb-2">Lucro Líquido</p>
              <p className="text-2xl font-bold text-green-500 mb-2">R$ {(profit / 100).toFixed(2)}</p>
              <div className="w-full bg-background rounded-full h-2">
                <div className="bg-green-500 h-2 rounded-full" style={{ width: `${totalSales > 0 ? (profit / totalSales * 100) : 0}%` }} />
              </div>
            </div>
          </div>
        </Card>

        <div className="flex gap-4 mb-8 border-b border-border">
          <button onClick={() => setActiveTab('vendas')} className={`px-4 py-3 font-bold border-b-2 transition-colors ${activeTab === 'vendas' ? 'border-accent text-accent' : 'border-transparent text-foreground/60 hover:text-foreground'}`}>
            Vendas Diárias
          </button>
          <button onClick={() => setActiveTab('gastos')} className={`px-4 py-3 font-bold border-b-2 transition-colors ${activeTab === 'gastos' ? 'border-accent text-accent' : 'border-transparent text-foreground/60 hover:text-foreground'}`}>
            Gastos Diários
          </button>
        </div>

        {activeTab === 'vendas' && (
          <Card className="bg-card border-border p-6 mb-8">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-foreground">Vendas Diárias - Bling</h3>
              <button onClick={() => syncSales({ startDate: dateRange.startDate, endDate: dateRange.endDate })} disabled={syncSalesPending} className="text-sm px-4 py-2 bg-accent hover:bg-accent/90 text-accent-foreground rounded font-bold disabled:opacity-50">
                {syncSalesPending ? <><Loader2 className="w-4 h-4 inline mr-2 animate-spin" />Sincronizando...</> : "Sincronizar Agora"}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table translate="no" className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-3 px-4 text-foreground/80">Data</th>
                    <th className="text-right py-3 px-4 text-foreground/80">Vendas</th>
                    <th className="text-right py-3 px-4 text-foreground/80">Gastos Facebook</th>
                    <th className="text-right py-3 px-4 text-foreground/80">Lucro</th>
                    <th className="text-right py-3 px-4 text-foreground/80">ROI</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr><td colSpan={5} className="text-center py-8"><Loader2 className="w-6 h-6 animate-spin mx-auto text-accent" /></td></tr>
                  ) : dailySales.length > 0 ? (
                    dailySales.map((day: any) => {
                      const dayProfit = day.sales - day.facebookSpend;
                      const dayROI = day.facebookSpend > 0 ? ((dayProfit / day.facebookSpend) * 100).toFixed(1) : 0;
                      return (
                        <tr key={`sales-${day.date}`} className="border-b border-border/50 hover:bg-background/50">
                          <td className="py-3 px-4 text-foreground">{day.date}</td>
                          <td className="text-right py-3 px-4 text-accent font-bold">R$ {(day.sales / 100).toFixed(2)}</td>
                          <td className="text-right py-3 px-4 text-orange-500">R$ {(day.facebookSpend / 100).toFixed(2)}</td>
                          <td className="text-right py-3 px-4 text-green-500 font-bold">R$ {(dayProfit / 100).toFixed(2)}</td>
                          <td className="text-right py-3 px-4 text-blue-500 font-bold">{dayROI}%</td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr><td colSpan={5} className="text-center py-8 text-foreground/60">Nenhuma venda encontrada</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}



        {activeTab === 'gastos' && (
          <Card className="bg-card border-border p-6 mb-8">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-foreground">Gastos Diários - Facebook Ads</h3>
              <div className="text-sm text-foreground/60">
                Gasto de Hoje:{' '}
                <span className="text-orange-500 font-bold text-lg">
                  R$ {dailyFacebookSpends && dailyFacebookSpends.length > 0 ? ((dailyFacebookSpends[dailyFacebookSpends.length - 1]?.spend || 0) / 100).toFixed(2) : '0,00'}
                </span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table translate="no" className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-3 px-4 text-foreground/80">Data</th>
                    <th className="text-right py-3 px-4 text-foreground/80">Gasto</th>
                    <th className="text-right py-3 px-4 text-foreground/80">Impressões</th>
                    <th className="text-right py-3 px-4 text-foreground/80">Cliques</th>
                    <th className="text-right py-3 px-4 text-foreground/80">CPM</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr><td colSpan={5} className="text-center py-8"><Loader2 className="w-6 h-6 animate-spin mx-auto text-accent" /></td></tr>
                  ) : dailyFacebookSpends && dailyFacebookSpends.length > 0 ? (
                    dailyFacebookSpends.map((spend: any, index: number) => (
                      <tr key={`facebook-${spend.date}-${index}`} className="border-b border-border/50 hover:bg-background/50">
                        <td className="py-3 px-4 text-foreground">{spend.date}</td>
                        <td className="text-right py-3 px-4 text-orange-500 font-bold">R$ {(spend.spend).toFixed(2)}</td>
                        <td className="text-right py-3 px-4 text-foreground/70">{spend.impressions?.toLocaleString('pt-BR') || '0'}</td>
                        <td className="text-right py-3 px-4 text-foreground/70">{spend.clicks?.toLocaleString('pt-BR') || '0'}</td>
                        <td className="text-right py-3 px-4 text-foreground/70">R$ {(spend.cpm).toFixed(2)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan={5} className="text-center py-8 text-foreground/60">Nenhum gasto encontrado</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* Produtos Anunciados */}
        {campaignsData && (
          <AdvertisedProductsAnalysis data={campaignsData} isLoading={campaignsLoading} trackedProducts={TRACKED_PRODUCTS} />
        )}

        <Card className="bg-card border-border p-6">
          <div className="flex items-center gap-2 mb-6">
            <DollarSign className="w-5 h-5 text-accent" />
            <h3 className="text-xl font-bold text-foreground">Análise de Lucro Detalhada</h3>
          </div>

          {/* Métricas principais */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-background/50 rounded-lg p-4">
              <p className="text-xs text-foreground/60 mb-1">Ticket Médio</p>
              <p className="text-xl font-bold text-accent">R$ {detailedProfit ? (detailedProfit.averageTicket / 100).toFixed(2) : (totalOrders > 0 ? (totalSales / 100 / totalOrders).toFixed(2) : '0.00')}</p>
            </div>
            <div className="bg-background/50 rounded-lg p-4">
              <p className="text-xs text-foreground/60 mb-1">CAC</p>
              <p className="text-xl font-bold text-orange-500">R$ {totalOrders > 0 ? (facebookSpend / totalOrders).toFixed(2) : '0.00'}</p>
            </div>
            <div className="bg-background/50 rounded-lg p-4">
              <p className="text-xs text-foreground/60 mb-1">Entrega Média</p>
              <p className="text-xl font-bold text-blue-400">R$ {detailedProfit ? (detailedProfit.totalDeliveryCost / detailedProfit.totalItems / 100).toFixed(2) : '40.00'}</p>
            </div>
            <div className="bg-background/50 rounded-lg p-4">
              <p className="text-xs text-foreground/60 mb-1">Taxas (10%)</p>
              <p className="text-xl font-bold text-yellow-500">R$ {detailedProfit ? (detailedProfit.totalTaxes / 100).toFixed(2) : '0.00'}</p>
            </div>
          </div>

          {/* Cálculo detalhado */}
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <span className="text-foreground/80">Faturamento Total</span>
              <span className="font-bold text-accent">R$ {(totalSales / 100).toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <span className="text-foreground/80">(-) Taxas (10%)</span>
              <span className="font-bold text-yellow-500">- R$ {detailedProfit ? (detailedProfit.totalTaxes / 100).toFixed(2) : (totalSales * 0.1 / 100).toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <span className="text-foreground/80">(-) Entrega ({totalOrders} pedidos x R$ {detailedProfit ? (detailedProfit.totalDeliveryCost / detailedProfit.totalItems / 100).toFixed(2) : '40.00'})</span>
              <span className="font-bold text-blue-400">- R$ {detailedProfit ? (detailedProfit.totalDeliveryCost / 100).toFixed(2) : (totalOrders * 40).toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <span className="text-foreground/80">(-) Gasto Facebook Ads</span>
              <span className="font-bold text-red-500">- R$ {facebookSpend.toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-border bg-background/30 rounded-lg p-3 mt-2">
              <span className="text-lg text-foreground font-bold">= Lucro Líquido Real</span>
              <span className={`text-2xl font-bold ${detailedProfit && detailedProfit.totalProfitAfterDeductions > 0 ? 'text-green-500' : 'text-red-500'}`}>
                R$ {detailedProfit ? (detailedProfit.totalProfitAfterDeductions / 100).toFixed(2) : '0.00'}
              </span>
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <span className="text-foreground/80">Lucro por Venda</span>
              <span className={`font-bold ${detailedProfit && detailedProfit.profitPerSale > 0 ? 'text-green-500' : 'text-red-500'}`}>
                R$ {detailedProfit ? (detailedProfit.profitPerSale / 100).toFixed(2) : '0.00'}
              </span>
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <span className="text-foreground/80">Margem de Lucro Real</span>
              <span className={`font-bold ${detailedProfit && detailedProfit.marginPercentage > 0 ? 'text-green-500' : 'text-red-500'}`}>
                {detailedProfit ? detailedProfit.marginPercentage.toFixed(1) : '0.0'}%
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-foreground/80">Status</span>
              <span className={`font-bold ${detailedProfit && detailedProfit.totalProfitAfterDeductions > 0 ? 'text-green-500' : 'text-red-500'}`}>
                {detailedProfit && detailedProfit.totalProfitAfterDeductions > 0 ? '✅ Lucrativo' : '❌ Prejuízo'}
              </span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
