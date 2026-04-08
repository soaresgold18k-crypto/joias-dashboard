import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2, TrendingDown, TrendingUp, DollarSign, Eye, MousePointer, Target } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useState, useMemo } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ComposedChart,
} from "recharts";

export default function FacebookAds() {
  const { isAuthenticated } = useAuth();
  const [dateRange, setDateRange] = useState({
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime(),
    endDate: new Date().getTime(),
  });

  const [period, setPeriod] = useState<"7d" | "30d" | "90d" | "custom">("30d");

  // Atualizar período
  const handlePeriodChange = (newPeriod: "7d" | "30d" | "90d") => {
    const now = new Date();
    const start = new Date();
    
    if (newPeriod === "7d") {
      start.setDate(now.getDate() - 7);
    } else if (newPeriod === "30d") {
      start.setDate(now.getDate() - 30);
    } else if (newPeriod === "90d") {
      start.setDate(now.getDate() - 90);
    }
    
    setDateRange({
      startDate: start.getTime(),
      endDate: now.getTime(),
    });
    setPeriod(newPeriod);
  };

  const queryParams = useMemo(() => ({
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
  }), [dateRange.startDate, dateRange.endDate]);

  const { data: dailySpends, isLoading: spendLoading } = trpc.facebook.dailySpends.useQuery(
    queryParams,
    { enabled: isAuthenticated }
  );

  const { data: facebookMetrics, isLoading: metricsLoading } = trpc.facebook.metrics.useQuery(
    queryParams,
    { enabled: isAuthenticated }
  );

  const { data: dailySales, isLoading: salesLoading } = trpc.sales.dailySales.useQuery(
    queryParams,
    { enabled: isAuthenticated }
  );

  const { mutate: syncSpends, isPending: syncPending } = trpc.facebook.syncSpends.useMutation({
    onSuccess: (result) => {
      if (result.success) {
        alert(`✅ ${result.message}`);
        window.location.reload();
      } else {
        alert(`❌ ${result.message}`);
      }
    },
    onError: (error) => {
      alert(`❌ Erro ao sincronizar: ${error.message}`);
    },
  });

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value / 100);
  };

  // Calcular estatísticas
  const stats = useMemo(() => {
    if (!dailySpends || dailySpends.length === 0) {
      return {
        totalSpend: 0,
        avgDailySpend: 0,
        maxDailySpend: 0,
        minDailySpend: 0,
        totalImpressions: 0,
        totalClicks: 0,
        avgCPM: 0,
        avgCPC: 0,
      };
    }

    const totalSpend = dailySpends.reduce((sum, d) => sum + d.spend, 0);
    const totalImpressions = dailySpends.reduce((sum, d) => sum + d.impressions, 0);
    const totalClicks = dailySpends.reduce((sum, d) => sum + d.clicks, 0);
    const spends = dailySpends.map(d => d.spend);

    return {
      totalSpend,
      avgDailySpend: totalSpend / dailySpends.length,
      maxDailySpend: Math.max(...spends),
      minDailySpend: Math.min(...spends),
      totalImpressions,
      totalClicks,
      avgCPM: totalImpressions > 0 ? (totalSpend / totalImpressions) * 1000 : 0,
      avgCPC: totalClicks > 0 ? totalSpend / totalClicks : 0,
    };
  }, [dailySpends]);

  // Preparar dados para gráfico
  const chartData = useMemo(() => {
    if (!dailySpends) return [];
    return dailySpends.map(spend => ({
      date: new Date(spend.date).toLocaleDateString("pt-BR", { month: "2-digit", day: "2-digit" }),
      spend: spend.spend / 100,
      impressions: spend.impressions,
      clicks: spend.clicks,
      cpm: spend.impressions > 0 ? (spend.spend / spend.impressions) * 1000 : 0,
      cpc: spend.clicks > 0 ? spend.spend / spend.clicks : 0,
    }));
  }, [dailySpends]);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-accent/20 bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <DollarSign className="w-8 h-8 text-accent" />
            <h1 className="text-2xl font-bold text-foreground">Gastos Facebook Ads</h1>
          </div>
          <div className="flex items-center gap-4">
            <a href="/" className="text-sm text-foreground/70 hover:text-accent transition-colors">Dashboard</a>
            <a href="/produtos" className="text-sm text-foreground/70 hover:text-accent transition-colors">Produtos</a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8 space-y-8">
        {/* Sync Section */}
        <div className="cinema-card">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-foreground mb-1">Sincronizar Gastos</h2>
              <p className="text-sm text-foreground/60">Atualize os dados do Facebook Ads</p>
            </div>
            <Button
              onClick={() => syncSpends({ startDate: dateRange.startDate, endDate: dateRange.endDate })}
              disabled={syncPending}
              className="bg-accent hover:bg-accent/90 text-accent-foreground font-bold"
            >
              {syncPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Sincronizando...
                </>
              ) : (
                <>
                  <TrendingUp className="w-4 h-4 mr-2" />
                  Sincronizar Agora
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Period Selector */}
        <div className="cinema-card">
          <div className="flex items-center gap-4">
            <p className="text-sm text-foreground/70">Período:</p>
            <div className="flex gap-2">
              <Button
                onClick={() => handlePeriodChange("7d")}
                variant={period === "7d" ? "default" : "outline"}
                className={period === "7d" ? "bg-accent" : ""}
              >
                7 dias
              </Button>
              <Button
                onClick={() => handlePeriodChange("30d")}
                variant={period === "30d" ? "default" : "outline"}
                className={period === "30d" ? "bg-accent" : ""}
              >
                30 dias
              </Button>
              <Button
                onClick={() => handlePeriodChange("90d")}
                variant={period === "90d" ? "default" : "outline"}
                className={period === "90d" ? "bg-accent" : ""}
              >
                90 dias
              </Button>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="cinema-card">
            <div className="space-y-2">
              <p className="text-sm text-foreground/60">Gasto Total</p>
              <p className="text-3xl font-bold text-accent">
                {spendLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : formatCurrency(stats.totalSpend * 100)}
              </p>
              <p className="text-xs text-foreground/50">Período selecionado</p>
            </div>
          </Card>

          <Card className="cinema-card">
            <div className="space-y-2">
              <p className="text-sm text-foreground/60">Gasto Médio Diário</p>
              <p className="text-3xl font-bold text-secondary">
                {spendLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : formatCurrency(stats.avgDailySpend * 100)}
              </p>
              <p className="text-xs text-foreground/50">Por dia</p>
            </div>
          </Card>

          <Card className="cinema-card">
            <div className="space-y-2">
              <Eye className="w-5 h-5 text-accent mb-1" />
              <p className="text-sm text-foreground/60">Total Impressões</p>
              <p className="text-3xl font-bold text-accent">
                {spendLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : `${(stats.totalImpressions / 1000).toFixed(1)}k`}
              </p>
              <p className="text-xs text-foreground/50">Visualizações</p>
            </div>
          </Card>

          <Card className="cinema-card">
            <div className="space-y-2">
              <MousePointer className="w-5 h-5 text-secondary mb-1" />
              <p className="text-sm text-foreground/60">Total Cliques</p>
              <p className="text-3xl font-bold text-secondary">
                {spendLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : stats.totalClicks.toLocaleString()}
              </p>
              <p className="text-xs text-foreground/50">Cliques</p>
            </div>
          </Card>
        </div>

        {/* More Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="cinema-card">
            <div className="space-y-2">
              <p className="text-sm text-foreground/60">CPM Médio</p>
              <p className="text-3xl font-bold text-accent">
                {spendLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : formatCurrency(stats.avgCPM)}
              </p>
              <p className="text-xs text-foreground/50">Custo por mil impressões</p>
            </div>
          </Card>

          <Card className="cinema-card">
            <div className="space-y-2">
              <p className="text-sm text-foreground/60">CPC Médio</p>
              <p className="text-3xl font-bold text-secondary">
                {spendLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : formatCurrency(stats.avgCPC)}
              </p>
              <p className="text-xs text-foreground/50">Custo por clique</p>
            </div>
          </Card>

          <Card className="cinema-card">
            <div className="space-y-2">
              <Target className="w-5 h-5 text-accent mb-1" />
              <p className="text-sm text-foreground/60">ROAS</p>
              <p className="text-3xl font-bold text-accent">
                {metricsLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : `${(facebookMetrics?.roi || 0).toFixed(2)}x`}
              </p>
              <p className="text-xs text-foreground/50">Retorno do investimento</p>
            </div>
          </Card>
        </div>

        {/* Gráficos */}

        {/* Gráfico Comparativo Vendas vs Gastos */}
        {chartData.length > 0 && dailySales && dailySales.length > 0 && (
          <div className="cinema-card">
            <h2 className="text-xl font-bold text-foreground mb-4">Vendas vs Gastos Facebook Ads</h2>
            <ResponsiveContainer width="100%" height={350}>
              <ComposedChart data={chartData.map((spend, idx) => {
                const sale = dailySales.find(s => s.date === spend.date);
                return {
                  ...spend,
                  sales: sale ? sale.totalSales / 100 : 0,
                  profit: sale ? sale.totalProfit / 100 : 0,
                  roas: spend.spend > 0 && sale ? (sale.totalSales / spend.spend) : 0,
                };
              })}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                <XAxis dataKey="date" stroke="rgba(255,255,255,0.5)" />
                <YAxis yAxisId="left" stroke="rgba(255,255,255,0.5)" />
                <YAxis yAxisId="right" orientation="right" stroke="rgba(255,255,255,0.5)" />
                <Tooltip contentStyle={{ backgroundColor: "rgba(0,0,0,0.8)", border: "1px solid rgba(255,255,255,0.2)" }} />
                <Legend />
                <Line yAxisId="left" type="monotone" dataKey="sales" stroke="#00d4ff" name="Vendas (R$)" strokeWidth={2} />
                <Bar yAxisId="right" dataKey="spend" fill="#ff6b35" name="Gastos (R$)" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
        {chartData.length > 0 && (
          <>
            {/* Gráfico de Gastos */}
            <div className="cinema-card">
              <h2 className="text-xl font-bold text-foreground mb-4">Gastos Diários</h2>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="date" stroke="rgba(255,255,255,0.5)" />
                  <YAxis stroke="rgba(255,255,255,0.5)" />
                  <Tooltip 
                    contentStyle={{ backgroundColor: "rgba(0,0,0,0.8)", border: "1px solid rgba(255,255,255,0.2)" }}
                    formatter={(value: any) => formatCurrency(value * 100)}
                  />
                  <Bar dataKey="spend" fill="#ff6b35" name="Gasto (R$)" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Gráfico de Impressões e Cliques */}
            <div className="cinema-card">
              <h2 className="text-xl font-bold text-foreground mb-4">Impressões vs Cliques</h2>
              <ResponsiveContainer width="100%" height={300}>
                <ComposedChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="date" stroke="rgba(255,255,255,0.5)" />
                  <YAxis yAxisId="left" stroke="rgba(255,255,255,0.5)" />
                  <YAxis yAxisId="right" orientation="right" stroke="rgba(255,255,255,0.5)" />
                  <Tooltip contentStyle={{ backgroundColor: "rgba(0,0,0,0.8)", border: "1px solid rgba(255,255,255,0.2)" }} />
                  <Legend />
                  <Line yAxisId="left" type="monotone" dataKey="impressions" stroke="#00d4ff" name="Impressões" />
                  <Bar yAxisId="right" dataKey="clicks" fill="#ff6b35" name="Cliques" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {/* Gráfico de CPM e CPC */}
            <div className="cinema-card">
              <h2 className="text-xl font-bold text-foreground mb-4">CPM e CPC Diários</h2>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="date" stroke="rgba(255,255,255,0.5)" />
                  <YAxis stroke="rgba(255,255,255,0.5)" />
                  <Tooltip 
                    contentStyle={{ backgroundColor: "rgba(0,0,0,0.8)", border: "1px solid rgba(255,255,255,0.2)" }}
                    formatter={(value: any) => formatCurrency(value)}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="cpm" stroke="#00d4ff" name="CPM (R$)" />
                  <Line type="monotone" dataKey="cpc" stroke="#ff6b35" name="CPC (R$)" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {/* Tabela de Gastos Diários */}
        {dailySpends && dailySpends.length > 0 && (
          <div className="cinema-card">
            <h2 className="text-xl font-bold text-foreground mb-4">Detalhes Diários</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-accent/20">
                    <th className="text-left py-3 px-4 text-foreground/70">Data</th>
                    <th className="text-right py-3 px-4 text-foreground/70">Gasto</th>
                    <th className="text-right py-3 px-4 text-foreground/70">Impressões</th>
                    <th className="text-right py-3 px-4 text-foreground/70">Cliques</th>
                    <th className="text-right py-3 px-4 text-foreground/70">CPM</th>
                    <th className="text-right py-3 px-4 text-foreground/70">CPC</th>
                    <th className="text-right py-3 px-4 text-foreground/70">CTR</th>
                  </tr>
                </thead>
                <tbody>
                  {dailySpends.map((spend, index) => {
                    const cpm = spend.impressions > 0 ? (spend.spend / spend.impressions) * 1000 : 0;
                    const cpc = spend.clicks > 0 ? spend.spend / spend.clicks : 0;
                    const ctr = spend.impressions > 0 ? (spend.clicks / spend.impressions) * 100 : 0;
                    return (
                      <tr key={`facebook-${spend.date}-${index}`} className="border-b border-accent/10 hover:bg-accent/5 transition-colors">
                        <td className="py-3 px-4 text-foreground">{spend.date}</td>
                        <td className="text-right py-3 px-4 text-accent font-bold">{formatCurrency(spend.spend)}</td>
                        <td className="text-right py-3 px-4 text-foreground/70">{spend.impressions.toLocaleString()}</td>
                        <td className="text-right py-3 px-4 text-foreground/70">{spend.clicks.toLocaleString()}</td>
                        <td className="text-right py-3 px-4 text-foreground/70">{formatCurrency(cpm)}</td>
                        <td className="text-right py-3 px-4 text-foreground/70">{formatCurrency(cpc)}</td>
                        <td className="text-right py-3 px-4 text-foreground/70">{ctr.toFixed(2)}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
