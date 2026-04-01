import { Card } from "@/components/ui/card";
import { TrendingUp, DollarSign, Target, BarChart3, Loader2 } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { trpc } from "@/lib/trpc";
import { useState, useMemo, useEffect } from "react";
import { useAuth } from "@/_core/hooks/useAuth";

export default function ROI() {
  const { isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<'vendas' | 'gastos'>('vendas');
  
  const [dateRange, setDateRange] = useState({
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime(),
    endDate: new Date().getTime(),
  });

  const queryParams = useMemo(() => ({
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
  }), [dateRange.startDate, dateRange.endDate]);

  const { data: summary, isLoading: summaryLoading } = trpc.dashboard.summary.useQuery(
    queryParams,
    { enabled: isAuthenticated }
  );

  const { data: facebookMetrics, isLoading: facebookLoading } = trpc.facebook.metrics.useQuery(
    queryParams,
    { enabled: isAuthenticated }
  );

  // Calcular ROI
  const totalSales = summary?.totalSales || 0;
  const facebookSpend = facebookMetrics?.totalSpend || 0;
  const roi = facebookSpend > 0 ? ((totalSales - facebookSpend) / facebookSpend * 100).toFixed(2) : 0;
  const roas = facebookSpend > 0 ? (totalSales / facebookSpend).toFixed(2) : 0;
  const profit = totalSales - facebookSpend;

  const { data: dailySalesData, isLoading: dailySalesLoading, error: dailySalesError } = trpc.sales.dailySales.useQuery(
    queryParams,
    { enabled: isAuthenticated }
  );

  const { data: dailyFacebookSpends, error: dailyFacebookError } = trpc.facebook.dailySpends.useQuery(
    queryParams,
    { enabled: isAuthenticated }
  );

  // Debug logs
  useEffect(() => {
    console.log("[ROI] Query params:", queryParams);
    console.log("[ROI] Daily sales data:", dailySalesData);
    console.log("[ROI] Daily sales error:", dailySalesError);
    console.log("[ROI] Daily Facebook spends:", dailyFacebookSpends);
    console.log("[ROI] Daily Facebook error:", dailyFacebookError);
  }, [queryParams, dailySalesData, dailySalesError, dailyFacebookSpends, dailyFacebookError]);

  // Combinar dados de vendas com gastos do Facebook
  const dailySales = useMemo(() => {
    if (!dailySalesData) return [];
    
    return dailySalesData.map(sale => {
      const facebookSpend = dailyFacebookSpends?.find(spend => spend.date === sale.date)?.spend || 0;
      const dayProfit = sale.totalSales - facebookSpend;
      const dayROI = facebookSpend > 0 ? ((dayProfit / facebookSpend) * 100) : 0;
      return {
        date: sale.date,
        sales: sale.totalSales,
        facebookSpend,
        roi: dayROI,
      };
    });
  }, [dailySalesData, dailyFacebookSpends]);

  const { mutate: syncSales, isPending: syncSalesPending } = trpc.products.syncSales.useMutation({
    onSuccess: () => {
      console.log("✅ Vendas sincronizadas");
    },
    onError: (error) => {
      console.error("❌ Erro ao sincronizar vendas:", error);
    },
  });

  // Sincronização automática ao carregar
  useEffect(() => {
    if (isAuthenticated && !syncSalesPending) {
      syncSales({ startDate: dateRange.startDate, endDate: dateRange.endDate });
    }
  }, [isAuthenticated]);

  // Sincronização automática a cada 5 minutos
  useEffect(() => {
    if (!isAuthenticated) return;

    const interval = setInterval(() => {
      syncSales({ startDate: dateRange.startDate, endDate: dateRange.endDate });
    }, 5 * 60 * 1000); // 5 minutos

    return () => clearInterval(interval);
  }, [isAuthenticated, dateRange]);

  const isLoading = summaryLoading || facebookLoading || dailySalesLoading || !dailyFacebookSpends;

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-2">ROI - Retorno do Investimento</h1>
          <p className="text-foreground/60">
            Análise completa de vendas vs gastos com Facebook Ads
          </p>
        </div>

        {/* Main Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {/* Total de Vendas */}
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

          {/* Gasto Facebook */}
          <Card className="bg-card border-border p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-foreground/60 mb-2">Gasto Facebook Ads</p>
                <h2 className="text-3xl font-bold text-orange-500">
                  {isLoading ? "..." : `R$ ${(facebookSpend / 100).toFixed(2)}`}
                </h2>
              </div>
              <Target className="w-8 h-8 text-orange-500/60" />
            </div>
          </Card>

          {/* ROAS */}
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

          {/* ROI % */}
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

        {/* Gráfico de Vendas x ROI */}
        <Card className="bg-card border-border p-6 mb-8">
          <h3 className="text-xl font-bold text-foreground mb-6">Vendas Diárias x ROI</h3>
          {isLoading || !dailySales || dailySales.length === 0 ? (
            <div className="flex items-center justify-center h-80">
              <Loader2 className="w-6 h-6 animate-spin text-accent" />
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={400}>
              <LineChart data={dailySales}>
                <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                <XAxis dataKey="date" stroke="#888" />
                <YAxis yAxisId="left" stroke="#0ea5e9" />
                <YAxis yAxisId="right" orientation="right" stroke="#10b981" />
                <Tooltip 
                  contentStyle={{ backgroundColor: "#1a1a1a", border: "1px solid #333" }}
                  formatter={(value: any) => {
                    if (typeof value === 'number') {
                      return (value / 100).toFixed(2);
                    }
                    return value;
                  }}
                />
                <Legend />
                <Line 
                  yAxisId="left"
                  type="monotone" 
                  dataKey="sales" 
                  stroke="#0ea5e9" 
                  name="Vendas (R$)" 
                  strokeWidth={2}
                  dot={{ fill: "#0ea5e9", r: 4 }}
                />
                <Line 
                  yAxisId="right"
                  type="monotone" 
                  dataKey="roi" 
                  stroke="#10b981" 
                  name="ROI (%)" 
                  strokeWidth={2}
                  dot={{ fill: "#10b981", r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </Card>

        {/* Comparativo Detalhado */}
        <Card className="bg-card border-border p-6 mb-8">
          <h3 className="text-xl font-bold text-foreground mb-6">Comparativo Detalhado</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Vendas */}
            <div className="bg-background/50 rounded-lg p-4">
              <p className="text-sm text-foreground/60 mb-2">Total de Vendas</p>
              <p className="text-2xl font-bold text-accent mb-2">
                R$ {(totalSales / 100).toFixed(2)}
              </p>
              <div className="w-full bg-background rounded-full h-2">
                <div 
                  className="bg-accent h-2 rounded-full" 
                  style={{ width: '100%' }}
                ></div>
              </div>
            </div>

            {/* Facebook Spend */}
            <div className="bg-background/50 rounded-lg p-4">
              <p className="text-sm text-foreground/60 mb-2">Gasto Facebook Ads</p>
              <p className="text-2xl font-bold text-orange-500 mb-2">
                R$ {(facebookSpend / 100).toFixed(2)}
              </p>
              <div className="w-full bg-background rounded-full h-2">
                <div 
                  className="bg-orange-500 h-2 rounded-full" 
                  style={{ width: `${(facebookSpend / totalSales * 100) || 0}%` }}
                ></div>
              </div>
            </div>

            {/* Lucro */}
            <div className="bg-background/50 rounded-lg p-4">
              <p className="text-sm text-foreground/60 mb-2">Lucro Líquido</p>
              <p className="text-2xl font-bold text-green-500 mb-2">
                R$ {(profit / 100).toFixed(2)}
              </p>
              <div className="w-full bg-background rounded-full h-2">
                <div 
                  className="bg-green-500 h-2 rounded-full" 
                  style={{ width: `${(profit / totalSales * 100) || 0}%` }}
                ></div>
              </div>
            </div>
          </div>
        </Card>

        {/* Tabs */}
        <div className="flex gap-4 mb-8 border-b border-border">
          <button
            onClick={() => setActiveTab('vendas')}
            className={`px-4 py-3 font-bold border-b-2 transition-colors ${
              activeTab === 'vendas'
                ? 'border-accent text-accent'
                : 'border-transparent text-foreground/60 hover:text-foreground'
            }`}
          >
            Vendas Diárias
          </button>
          <button
            onClick={() => setActiveTab('gastos')}
            className={`px-4 py-3 font-bold border-b-2 transition-colors ${
              activeTab === 'gastos'
                ? 'border-accent text-accent'
                : 'border-transparent text-foreground/60 hover:text-foreground'
            }`}
          >
            Gastos Diários
          </button>
        </div>

        {/* Tabela de Vendas Diárias */}
        {activeTab === 'vendas' && (
        <Card className="bg-card border-border p-6 mb-8">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-bold text-foreground">Vendas Diárias - Bling</h3>
            <button
              onClick={() => syncSales({ startDate: dateRange.startDate, endDate: dateRange.endDate })}
              disabled={syncSalesPending}
              className="text-sm px-4 py-2 bg-accent hover:bg-accent/90 text-accent-foreground rounded font-bold disabled:opacity-50"
            >
              {syncSalesPending ? (
                <>
                  <Loader2 className="w-4 h-4 inline mr-2 animate-spin" />
                  Sincronizando...
                </>
              ) : (
                "Sincronizar Agora"
              )}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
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
                  <tr>
                    <td colSpan={5} className="text-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto text-accent" />
                    </td>
                  </tr>
                ) : dailySales.length > 0 ? (
                  dailySales.map((day: any, idx: number) => {
                    const dayProfit = day.sales - day.facebookSpend;
                    const dayROI = day.facebookSpend > 0 ? ((dayProfit / day.facebookSpend) * 100).toFixed(1) : 0;
                    return (
                      <tr key={idx} className="border-b border-border/50 hover:bg-background/50">
                        <td className="py-3 px-4 text-foreground">{day.date}</td>
                        <td className="text-right py-3 px-4 text-accent font-bold">R$ {(day.sales / 100).toFixed(2)}</td>
                        <td className="text-right py-3 px-4 text-orange-500">R$ {(day.facebookSpend / 100).toFixed(2)}</td>
                        <td className="text-right py-3 px-4 text-green-500 font-bold">R$ {(dayProfit / 100).toFixed(2)}</td>
                        <td className="text-right py-3 px-4 text-blue-500 font-bold">{dayROI}%</td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="text-center py-8 text-foreground/60">
                      Nenhuma venda encontrada
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
        )}

        {/* Tabela Detalhada de Vendas Individuais */}
        {activeTab === 'vendas' && (
        <Card className="bg-card border-border p-6 mb-8">
          <h3 className="text-xl font-bold text-foreground mb-6">Vendas Individuais - Bling</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-foreground/80">Data</th>
                  <th className="text-left py-3 px-4 text-foreground/80">Pedido</th>
                  <th className="text-right py-3 px-4 text-foreground/80">Valor</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={3} className="text-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto text-accent" />
                    </td>
                  </tr>
                ) : dailySalesData && dailySalesData.length > 0 ? (
                  dailySalesData.flatMap((day: any) => 
                    day.orders && day.orders.length > 0 ? day.orders.map((order: any, idx: number) => (
                      <tr key={`${day.date}-${idx}`} className="border-b border-border/50 hover:bg-background/50">
                        <td className="py-3 px-4 text-foreground">{day.date}</td>
                        <td className="py-3 px-4 text-foreground/70">{order.blingOrderId || `Pedido ${idx + 1}`}</td>
                        <td className="text-right py-3 px-4 text-accent font-bold">R$ {(order.salePrice / 100).toFixed(2)}</td>
                      </tr>
                    )) : []
                  )
                ) : (
                  <tr>
                    <td colSpan={3} className="text-center py-8 text-foreground/60">
                      Nenhuma venda encontrada
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
        )}

        {/* Tabela de Gastos Diários */}
        {activeTab === 'gastos' && (
        <Card className="bg-card border-border p-6 mb-8">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-bold text-foreground">Gastos Diários - Facebook Ads</h3>
            <div className="text-sm text-foreground/60">
              Gasto de Hoje: <span className="text-orange-500 font-bold text-lg">R$ {dailyFacebookSpends && dailyFacebookSpends.length > 0 ? ((dailyFacebookSpends[dailyFacebookSpends.length - 1]?.spend || 0) / 100).toFixed(2) : '0,00'}</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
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
                  <tr>
                    <td colSpan={5} className="text-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto text-accent" />
                    </td>
                  </tr>
                ) : dailyFacebookSpends && dailyFacebookSpends.length > 0 ? (
                  dailyFacebookSpends.map((spend: any, idx: number) => (
                    <tr key={idx} className="border-b border-border/50 hover:bg-background/50">
                      <td className="py-3 px-4 text-foreground">{spend.date}</td>
                      <td className="text-right py-3 px-4 text-orange-500 font-bold">R$ {(spend.spend / 100).toFixed(2)}</td>
                      <td className="text-right py-3 px-4 text-foreground/70">{spend.impressions?.toLocaleString('pt-BR') || '0'}</td>
                      <td className="text-right py-3 px-4 text-foreground/70">{spend.clicks?.toLocaleString('pt-BR') || '0'}</td>
                      <td className="text-right py-3 px-4 text-foreground/70">R$ {(spend.cpm / 100).toFixed(2)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="text-center py-8 text-foreground/60">
                      Nenhum gasto encontrado
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
        )}

        {/* Análise */}
        <Card className="bg-card border-border p-6">
          <h3 className="text-xl font-bold text-foreground mb-4">Análise</h3>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-4 border-b border-border">
              <span className="text-foreground/80">Proporção de Vendas vs Gastos</span>
              <span className="font-bold text-accent">
                {totalSales > 0 ? `${((totalSales / (totalSales + facebookSpend)) * 100).toFixed(1)}% vendas` : "N/A"}
              </span>
            </div>

            <div className="flex items-center justify-between pb-4 border-b border-border">
              <span className="text-foreground/80">Custo de Aquisição (CAC)</span>
              <span className="font-bold text-orange-500">
                {totalSales > 0 ? `R$ ${(facebookSpend / (totalSales / 100)).toFixed(2)}` : "N/A"}
              </span>
            </div>

            <div className="flex items-center justify-between pb-4 border-b border-border">
              <span className="text-foreground/80">Margem de Lucro</span>
              <span className="font-bold text-green-500">
                {totalSales > 0 ? `${((profit / totalSales) * 100).toFixed(1)}%` : "N/A"}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-foreground/80">Status</span>
              <span className={`font-bold ${profit > 0 ? 'text-green-500' : 'text-red-500'}`}>
                {profit > 0 ? '✅ Lucrativo' : '❌ Prejuízo'}
              </span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
