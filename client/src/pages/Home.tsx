import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2, Sparkles, TrendingUp, Zap, DollarSign, Target, Link as LinkIcon } from "lucide-react";
import { getLoginUrl } from "@/const";
import { trpc } from "@/lib/trpc";
import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { ProductsRanking } from "@/components/ProductsRanking";
import { ProductsSoldTable } from "@/components/ProductsSoldTable";

function BlingAuthorizationCard() {
  const { data: tokenData, refetch: refetchToken } = trpc.bling.getToken.useQuery();
  const { data: authUrlData } = trpc.bling.getAuthorizationUrl.useQuery({ redirectUri: `${window.location.origin}/bling-callback` });
  const [isTokenExpired, setIsTokenExpired] = useState(false);

  const handleBlingAuthorization = async () => {
    try {
      if (authUrlData?.authUrl) {
        window.location.href = authUrlData.authUrl;
      }
    } catch (error) {
      alert("❌ Erro ao obter URL de autorização");
    }
  };

  const isAuthorized = !!tokenData?.token?.accessToken;
  const { mutate: disconnectBling } = trpc.bling.disconnect.useMutation({
    onSuccess: () => {
      alert("✅ Desconectado do Bling");
      window.location.reload();
    },
    onError: (error: any) => {
      alert(`❌ Erro ao desconectar: ${error.message}`);
    },
  });

  // Detectar se token expirou e mostrar botão de reconexão
  useEffect(() => {
    if (tokenData?.token?.expiresAt) {
      const expiresAt = new Date(tokenData.token.expiresAt).getTime();
      const now = Date.now();
      setIsTokenExpired(now > expiresAt);
    }
  }, [tokenData]);

  if (!authUrlData) {
    return null;
  }

  return (
    <div className={`cinema-card ${isTokenExpired ? 'border-red-500/50 bg-red-500/5' : ''}`}>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground mb-1">Autorização Bling</h2>
          <p className="text-sm text-foreground/60">
            {isTokenExpired ? "⚠️ Token expirado - Reconecte para continuar" : isAuthorized ? "✅ Conectado ao Bling" : "Conecte sua conta do Bling para sincronizar produtos"}
          </p>
        </div>
        {isTokenExpired ? (
          <button onClick={handleBlingAuthorization} className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded">
            <LinkIcon className="w-4 h-4 mr-2 inline" />
            Reconectar Bling
          </button>
        ) : isAuthorized ? (
          <button onClick={() => disconnectBling()} className="px-4 py-2 border border-red-500/30 text-red-500 hover:bg-red-500/10 rounded font-bold">
            <LinkIcon className="w-4 h-4 mr-2 inline" />
            Desconectar Bling
          </button>
        ) : (
          <button onClick={handleBlingAuthorization} className="px-4 py-2 bg-accent hover:bg-accent/90 text-accent-foreground font-bold rounded">
            <LinkIcon className="w-4 h-4 mr-2 inline" />
            Conectar Bling
          </button>
        )}
      </div>
    </div>
  );
}

const getPeriods = () => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
  return {
    hoje:       { startDate: today.getTime(),            endDate: now.getTime(),            label: "Hoje" },
    semana:     { startDate: startOfWeek.getTime(),      endDate: now.getTime(),            label: "Esta Semana" },
    mes:        { startDate: startOfMonth.getTime(),     endDate: now.getTime(),            label: "Este Mês" },
    mesPassado: { startDate: startOfLastMonth.getTime(), endDate: endOfLastMonth.getTime(), label: "Mês Passado" },
  };
};

export default function Home() {
  const { user, loading, isAuthenticated, logout } = useAuth();
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const initialSyncDone = useRef(false);

  const periods = getPeriods();
  const [activePeriod, setActivePeriod] = useState("mes");
  const [dateRange, setDateRange] = useState({
    startDate: periods.mes.startDate,
    endDate: periods.mes.endDate,
  });

  const queryParams = useMemo(() => ({
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
  }), [dateRange.startDate, dateRange.endDate]);

  const { data: summary, isLoading: summaryLoading } = trpc.dashboard.summary.useQuery(queryParams, { enabled: isAuthenticated });
  const { data: facebookMetrics, isLoading: facebookLoading } = trpc.facebook.metrics.useQuery(queryParams, { enabled: isAuthenticated });
  const { data: dailySpends } = trpc.facebook.dailySpends.useQuery(queryParams, { enabled: isAuthenticated });
  const { data: dailySales } = trpc.dashboard.dailySales.useQuery(queryParams, { enabled: isAuthenticated });
  const { data: productsRanking, isLoading: productsRankingLoading } = trpc.dashboard.productsSoldRanking.useQuery(queryParams, { enabled: isAuthenticated });
  const { data: productsSoldDetail, isLoading: productsSoldDetailLoading } = trpc.dashboard.productsSoldDetail.useQuery(queryParams, { enabled: isAuthenticated });
  const { data: exchangeMetrics } = trpc.exchanges.metrics.useQuery({ period: activePeriod === 'hoje' ? 'today' : activePeriod === 'semana' ? 'week' : activePeriod === 'mes' ? 'month' : 'lastMonth' }, { enabled: isAuthenticated });

  // Cooldown para evitar rate limiting
  const lastSyncRef = useRef<number>(0);
  const SYNC_COOLDOWN_MS = 30000; // 30 segundos

  const canSync = useCallback(() => {
    const now = Date.now();
    if (now - lastSyncRef.current < SYNC_COOLDOWN_MS) {
      const remaining = Math.ceil((SYNC_COOLDOWN_MS - (now - lastSyncRef.current)) / 1000);
      alert(`⏳ Aguarde ${remaining}s antes de sincronizar novamente`);
      return false;
    }
    lastSyncRef.current = now;
    return true;
  }, []);

  const { mutate: syncProducts, isPending: syncPending } = trpc.products.sync.useMutation({
    onSuccess: (result) => {
      result.success ? alert(`✅ ${result.message}`) : alert(`❌ ${result.message}`);
    },
    onError: (error) => alert(`❌ Erro ao sincronizar: ${error.message}`),
  });

  const { mutate: syncFacebookSpends, isPending: facebookSyncPending } = trpc.facebook.syncSpends.useMutation({
    onSuccess: (result) => {
      if (result.success) {
        utils.facebook.metrics.invalidate();
        utils.facebook.dailySpends.invalidate();
      } else {
        console.error(`❌ ${result.message}`);
      }
    },
    onError: (error) => console.error(`❌ Erro ao sincronizar gastos: ${error.message}`),
  });

  const { mutate: syncSales, isPending: salesSyncPending } = trpc.products.syncSales.useMutation({
    onSuccess: (result) => {
      if (result.success) {
        utils.dashboard.summary.invalidate();
        utils.dashboard.summary.refetch();
        utils.dashboard.dailySales.invalidate();
        console.log('[Sync] Vendas sincronizadas com sucesso');
      } else {
        console.error(`❌ ${result.message}`);
      }
    },
    onError: (error) => console.error(`❌ Erro ao sincronizar vendas: ${error.message}`),
  });

  // Sincronização inicial — roda uma única vez
  useEffect(() => {
    if (isAuthenticated && !initialSyncDone.current) {
      initialSyncDone.current = true;
      syncFacebookSpends({ startDate: dateRange.startDate, endDate: dateRange.endDate });
      syncSales({ startDate: dateRange.startDate, endDate: dateRange.endDate });
    }
  }, [isAuthenticated]);

  // Intervalo de 5 minutos com dependências corretas
  const handleIntervalSync = useCallback(() => {
    syncFacebookSpends({ startDate: dateRange.startDate, endDate: dateRange.endDate });
    syncSales({ startDate: dateRange.startDate, endDate: dateRange.endDate });
  }, [syncFacebookSpends, syncSales, dateRange]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const interval = setInterval(handleIntervalSync, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [isAuthenticated, handleIntervalSync]);

  // Trocar período e re-sincronizar imediatamente
  const handlePeriodChange = (key: string) => {
    const p = periods[key as keyof typeof periods];
    setActivePeriod(key);
    setDateRange({ startDate: p.startDate, endDate: p.endDate });
    syncFacebookSpends({ startDate: p.startDate, endDate: p.endDate });
    syncSales({ startDate: p.startDate, endDate: p.endDate });
  };

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value / 100);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="w-12 h-12 animate-spin mx-auto text-accent" />
          <p className="text-foreground/80">Carregando dashboard...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4">
        <div className="max-w-md text-center space-y-8">
          <div className="space-y-4">
            <div className="flex justify-center">
              <Sparkles className="w-16 h-16 text-accent animate-cinema-pulse" />
            </div>
            <h1 className="text-4xl font-bold text-foreground">Dashboard de Lucro</h1>
            <p className="text-lg text-foreground/70">Acompanhe seus lucros de joias em tempo real com integração ao Bling</p>
          </div>
          <Button asChild className="w-full bg-accent hover:bg-accent/90 text-accent-foreground font-bold py-6 text-lg rounded-lg cinema-glow">
            <a href={getLoginUrl()}>
              Entrar com Manus
            </a>
          </Button>
          <div className="grid grid-cols-1 gap-4 pt-8">
            <div className="cinema-card">
              <TrendingUp className="w-8 h-8 text-accent mb-2" />
              <h3 className="font-bold text-foreground mb-1">Lucro em Tempo Real</h3>
              <p className="text-sm text-foreground/60">Visualize o lucro de cada joia automaticamente</p>
            </div>
            <div className="cinema-card">
              <Zap className="w-8 h-8 text-accent mb-2" />
              <h3 className="font-bold text-foreground mb-1">Sincronização Automática</h3>
              <p className="text-sm text-foreground/60">Dados sincronizados direto do seu Bling</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-accent/20 bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Sparkles className="w-8 h-8 text-accent" />
            <h1 className="text-2xl font-bold text-foreground">Dashboard de Lucro</h1>
          </div>
          <div className="flex items-center gap-4">
            <a href="/" className="text-sm text-foreground/70 hover:text-accent transition-colors">Dashboard</a>
            <button onClick={() => navigate('/produtos')} className="text-sm text-foreground/70 hover:text-accent transition-colors cursor-pointer">Produtos</button>
            <button onClick={() => navigate('/instagram')} className="text-sm text-foreground/70 hover:text-accent transition-colors cursor-pointer">Instagram</button>
            <button onClick={() => navigate('/roi')} className="text-sm text-foreground/70 hover:text-accent transition-colors cursor-pointer">ROI</button>
            <button onClick={() => navigate('/trocas')} className="text-sm text-foreground/70 hover:text-accent transition-colors cursor-pointer">Trocas</button>
            <button onClick={() => navigate('/bling')} className="text-sm text-foreground/70 hover:text-accent transition-colors cursor-pointer">Bling</button>
            <span className="text-sm text-foreground/70">{user?.name}</span>
            <Button variant="outline" size="sm" onClick={() => logout()} className="border-accent/30 text-foreground hover:bg-accent/10">
              Sair
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 space-y-8">
        <BlingAuthorizationCard />

        {/* Seletor de Período */}
        <div className="cinema-card">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h2 className="text-lg font-bold text-foreground mb-1">Período</h2>
              <p className="text-xs text-foreground/50">
                {facebookSyncPending || salesSyncPending ? "⏳ Sincronizando..." : "✅ Atualizado"}
              </p>
            </div>
            <div className="flex gap-2 flex-wrap">
              {Object.entries(periods).map(([key, p]) => (
                <button
                  key={key}
                  onClick={() => handlePeriodChange(key)}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all border ${
                    activePeriod === key
                      ? "bg-accent text-accent-foreground border-accent"
                      : "bg-transparent text-foreground/60 border-accent/20 hover:border-accent/50 hover:text-foreground"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Sync */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="cinema-card">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-foreground mb-1">Sincronizar Produtos</h2>
                <p className="text-sm text-foreground/60">Atualize os dados do seu Bling</p>
              </div>
              <Button onClick={() => canSync() && syncProducts()} disabled={syncPending} className="bg-accent hover:bg-accent/90 text-accent-foreground font-bold">
                {syncPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Sincronizando...</> : <><Zap className="w-4 h-4 mr-2" />Sincronizar Agora</>}
              </Button>
            </div>
          </div>

          <div className="cinema-card">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-foreground mb-1">Sincronizar Facebook Ads</h2>
                <p className="text-sm text-foreground/60">Atualize os gastos de campanhas</p>
              </div>
              <Button onClick={() => canSync() && syncFacebookSpends({ startDate: dateRange.startDate, endDate: dateRange.endDate })} disabled={facebookSyncPending} className="bg-secondary hover:bg-secondary/90 text-secondary-foreground font-bold">
                {facebookSyncPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Sincronizando...</> : <><Zap className="w-4 h-4 mr-2" />Sincronizar Agora</>}
              </Button>
            </div>
          </div>
        </div>

        {/* Cards de Métricas */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-4">
          <Card className="cinema-card">
            <div className="space-y-2">
              <p className="text-sm text-foreground/60">Total de Vendas</p>
              <p className="text-3xl font-bold text-accent">
                {summaryLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : formatCurrency(summary?.totalSales || 0)}
              </p>
              <p className="text-xs text-foreground/50">Período selecionado</p>
            </div>
          </Card>

          <Card className="cinema-card">
            <div className="space-y-2">
              <p className="text-sm text-foreground/60">Custo Total</p>
              <p className="text-3xl font-bold text-foreground">
                {summaryLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : formatCurrency(summary?.totalCost || 0)}
              </p>
              <p className="text-xs text-foreground/50">Custo dos produtos</p>
            </div>
          </Card>

          <Card className="cinema-card cinema-glow">
            <div className="space-y-2">
              <p className="text-sm text-foreground/60">Lucro Total</p>
              <p className="text-3xl font-bold text-accent">
                {summaryLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : formatCurrency(summary?.totalProfit || 0)}
              </p>
              <p className="text-xs text-foreground/50">Lucro líquido</p>
            </div>
          </Card>

          <Card className="cinema-card">
            <div className="space-y-2">
              <p className="text-sm text-foreground/60">Margem Média</p>
              <p className="text-3xl font-bold text-secondary">
                {summaryLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : `${(summary?.averageProfitMargin || 0).toFixed(1)}%`}
              </p>
              <p className="text-xs text-foreground/50">Percentual de lucro</p>
            </div>
          </Card>

          <Card className="cinema-card">
            <div className="space-y-2">
              <DollarSign className="w-5 h-5 text-secondary mb-1" />
              <p className="text-sm text-foreground/60">Investimento</p>
              <p className="text-3xl font-bold text-secondary">
                {facebookLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(facebookMetrics?.totalSpend || 0)}
              </p>
              <p className="text-xs text-foreground/50">Gasto Facebook Ads</p>
            </div>
          </Card>

          <Card className="cinema-card">
            <div className="space-y-2">
              <Target className="w-5 h-5 text-accent mb-1" />
              <p className="text-sm text-foreground/60">ROAS</p>
              <p className="text-3xl font-bold text-accent">
                {facebookLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : `${(facebookMetrics?.roi || 0).toFixed(2)}x`}
              </p>
              <p className="text-xs text-foreground/50">Retorno do investimento</p>
            </div>
          </Card>

          <Card className="cinema-card border-orange-500/30">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm text-foreground/60">Trocas</p>
                <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${
                  (exchangeMetrics?.exchangeRate ?? 0) < 5 ? 'bg-green-500/20 text-green-400' :
                  (exchangeMetrics?.exchangeRate ?? 0) < 10 ? 'bg-yellow-500/20 text-yellow-400' :
                  'bg-red-500/20 text-red-400'
                }`}>
                  {(exchangeMetrics?.exchangeRate ?? 0).toFixed(1)}%
                </span>
              </div>
              <p className="text-3xl font-bold text-orange-400">
                {exchangeMetrics?.totalExchanges ?? 0}
              </p>
              <p className="text-xs text-red-400">-{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(exchangeMetrics?.totalCost ?? 0)}</p>
            </div>
          </Card>
        </div>

        {/* Gastos Diários Facebook */}
        {dailySpends && dailySpends.length > 0 && (
          <div className="cinema-card">
            <h2 className="text-xl font-bold text-foreground mb-4">Gastos Diários - Facebook Ads</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-accent/20">
                    <th className="text-left py-3 px-4 text-foreground/70">Data</th>
                    <th className="text-right py-3 px-4 text-foreground/70">Gasto</th>
                    <th className="text-right py-3 px-4 text-foreground/70">Impressões</th>
                    <th className="text-right py-3 px-4 text-foreground/70">Cliques</th>
                    <th className="text-right py-3 px-4 text-foreground/70">CPM</th>
                  </tr>
                </thead>
                <tbody>
                  {dailySpends.map((spend, index) => {
                    const cpm = spend.impressions > 0 ? (spend.spend / spend.impressions) * 1000 : 0;
                    return (
                      <tr key={`facebook-${spend.date}-${index}`} className="border-b border-accent/10 hover:bg-accent/5 transition-colors">
                        <td className="py-3 px-4 text-foreground">{spend.date}</td>
                        <td className="text-right py-3 px-4 text-accent font-bold">{formatCurrency(spend.spend)}</td>
                        <td className="text-right py-3 px-4 text-foreground/70">{spend.impressions.toLocaleString()}</td>
                        <td className="text-right py-3 px-4 text-foreground/70">{spend.clicks.toLocaleString()}</td>
                        <td className="text-right py-3 px-4 text-foreground/70">{formatCurrency(cpm)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Vendas Diárias - Bling */}
        {dailySales && dailySales.length > 0 && (
          <div className="cinema-card">
            <h2 className="text-xl font-bold text-foreground mb-4">
              Vendas Diárias - Bling
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-accent/20">
                    <th className="text-left py-3 px-4 text-foreground/70">Data</th>
                    <th className="text-right py-3 px-4 text-foreground/70">Pedidos</th>
                    <th className="text-left py-3 px-4 text-foreground/70">Valores Individuais</th>
                    <th className="text-right py-3 px-4 text-foreground/70">Total do Dia</th>
                    <th className="text-right py-3 px-4 text-foreground/70">Ticket Médio</th>
                  </tr>
                </thead>
                <tbody>
                  {dailySales.map((day) => (
                    <tr key={day.date} className="border-b border-accent/10 hover:bg-accent/5 transition-colors">
                      <td className="py-3 px-4 text-foreground font-semibold">
                        {new Date(day.date).toLocaleDateString('pt-BR')}
                      </td>
                      <td className="text-right py-3 px-4 text-accent font-bold">
                        {day.count} pedidos
                      </td>
                      <td className="py-3 px-4 text-foreground/60 text-xs">
                        {day.orders.map((o) =>
                          new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(o.value)
                        ).join(' + ')}
                      </td>
                      <td className="text-right py-3 px-4 text-accent font-bold">
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(day.total)}
                      </td>
                      <td className="text-right py-3 px-4 text-foreground/70">
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(day.total / day.count)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Top Produtos */}
        {summary?.topProducts && summary.topProducts.length > 0 && (
          <div className="cinema-card">
            <h2 className="text-xl font-bold text-foreground mb-4">Top 5 Produtos Mais Lucrativos</h2>
            <div className="space-y-3">
              {summary.topProducts.map((product) => (
                <div key={product.name} className="flex items-center justify-between p-3 bg-background/50 rounded-lg">
                  <div className="flex-1">
                    <p className="font-bold text-foreground">{product.name}</p>
                    <p className="text-sm text-foreground/60">Lucro: {formatCurrency(product.profit)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-accent">{(product.profitMargin || 0).toFixed(1)}%</p>
                    <p className="text-xs text-foreground/50">margem</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Ranking de Produtos Vendidos */}
        {productsRanking && (
          <ProductsRanking data={productsRanking} isLoading={productsRankingLoading} />
        )}

        {/* Tabela de Produtos Vendidos */}
        {productsSoldDetail && (
          <ProductsSoldTable data={productsSoldDetail} isLoading={productsSoldDetailLoading} />
        )}
      </main>
    </div>
  );
}
