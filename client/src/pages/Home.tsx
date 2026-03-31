import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2, Sparkles, TrendingUp, Zap, DollarSign, Target, Link as LinkIcon } from "lucide-react";
import { getLoginUrl } from "@/const";
import { trpc } from "@/lib/trpc";
import { useState, useMemo, useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";

function BlingAuthorizationCard() {
  const { data: tokenData } = trpc.bling.getToken.useQuery();
  const { data: authUrlData } = trpc.bling.getAuthorizationUrl.useQuery({ redirectUri: `${window.location.origin}/bling-callback` });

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

  if (!authUrlData) {
    return null;
  }

  return (
    <div className="cinema-card">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground mb-1">Autorização Bling</h2>
          <p className="text-sm text-foreground/60">
            {isAuthorized ? "✅ Conectado ao Bling" : "Conecte sua conta do Bling para sincronizar produtos"}
          </p>
        </div>
        {isAuthorized ? (
          <Button
            onClick={() => disconnectBling()}
            variant="outline"
            className="border-red-500/30 text-red-500 hover:bg-red-500/10"
          >
            <LinkIcon className="w-4 h-4 mr-2" />
            Desconectar Bling
          </Button>
        ) : (
          <Button
            onClick={handleBlingAuthorization}
            className="bg-accent hover:bg-accent/90 text-accent-foreground font-bold"
          >
            <LinkIcon className="w-4 h-4 mr-2" />
            Conectar Bling
          </Button>
        )}
      </div>
    </div>
  );
}

export default function Home() {
  const { user, loading, isAuthenticated, logout } = useAuth();
  const [, navigate] = useLocation();
  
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

  const { mutate: syncProducts, isPending: syncPending } = trpc.products.sync.useMutation({
    onSuccess: (result) => {
      if (result.success) {
        alert(`✅ ${result.message}`);
      } else {
        alert(`❌ ${result.message}`);
      }
    },
    onError: (error) => {
      alert(`❌ Erro ao sincronizar: ${error.message}`);
    },
  });

  const { mutate: syncFacebookSpends, isPending: facebookSyncPending } = trpc.facebook.syncSpends.useMutation({
    onSuccess: (result) => {
      if (result.success) {
        console.log(`✅ ${result.message}`);
        // Recarregar página silenciosamente
        setTimeout(() => window.location.reload(), 1000);
      } else {
        console.error(`❌ ${result.message}`);
      }
    },
    onError: (error) => {
      console.error(`❌ Erro ao sincronizar gastos: ${error.message}`);
    },
  });

  const { mutate: syncSales, isPending: salesSyncPending } = trpc.products.syncSales.useMutation({
    onSuccess: (result) => {
      if (result.success) {
        console.log(`✅ ${result.message}`);
      } else {
        console.error(`❌ ${result.message}`);
      }
    },
    onError: (error) => {
      console.error(`❌ Erro ao sincronizar vendas: ${error.message}`);
    },
  });

  // Sincronização automática de Facebook ao carregar
  useEffect(() => {
    if (isAuthenticated && !facebookSyncPending) {
      syncFacebookSpends({ startDate: dateRange.startDate, endDate: dateRange.endDate });
    }
  }, [isAuthenticated]);

  // Sincronização automática de Produtos ao carregar (DESABILITADA)
  // useEffect(() => {
  //   if (isAuthenticated && !syncPending) {
  //     syncProducts();
  //   }
  // }, [isAuthenticated]);

  // Sincronização automática de Vendas ao carregar
  useEffect(() => {
    if (isAuthenticated && !salesSyncPending) {
      syncSales({ startDate: dateRange.startDate, endDate: dateRange.endDate });
    }
  }, [isAuthenticated]);

  // Atualizar dados a cada 5 minutos
  useEffect(() => {
    if (!isAuthenticated) return;

    const interval = setInterval(() => {
      syncFacebookSpends({ startDate: dateRange.startDate, endDate: dateRange.endDate });
      // syncProducts(); // DESABILITADA
      syncSales({ startDate: dateRange.startDate, endDate: dateRange.endDate });
    }, 5 * 60 * 1000); // 5 minutos

    return () => clearInterval(interval);
  }, [isAuthenticated, dateRange]);

  const { data: dailySpends } = trpc.facebook.dailySpends.useQuery(
    queryParams,
    { enabled: isAuthenticated }
  );

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value / 100);
  };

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
              <div className="relative">
                <Sparkles className="w-16 h-16 text-accent animate-cinema-pulse" />
              </div>
            </div>
            <h1 className="text-4xl font-bold text-foreground">
              Dashboard de Lucro
            </h1>
            <p className="text-lg text-foreground/70">
              Acompanhe seus lucros de joias em tempo real com integração ao Bling
            </p>
          </div>

          <div className="space-y-4">
            <a href={getLoginUrl()}>
              <Button className="w-full bg-accent hover:bg-accent/90 text-accent-foreground font-bold py-6 text-lg rounded-lg cinema-glow">
                Entrar com Manus
              </Button>
            </a>
          </div>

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
      {/* Header */}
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
            <button onClick={() => navigate('/facebook-ads')} className="text-sm text-foreground/70 hover:text-accent transition-colors cursor-pointer">Facebook Ads</button>
            <button onClick={() => navigate('/roi')} className="text-sm text-foreground/70 hover:text-accent transition-colors cursor-pointer">ROI</button>
            <button onClick={() => navigate('/bling')} className="text-sm text-foreground/70 hover:text-accent transition-colors cursor-pointer">Bling</button>
            <span className="text-sm text-foreground/70">{user?.name}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => logout()}
              className="border-accent/30 text-foreground hover:bg-accent/10"
            >
              Sair
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8 space-y-8">
        {/* Bling Authorization Section */}
        <BlingAuthorizationCard />

        {/* Sync Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="cinema-card">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-foreground mb-1">Sincronizar Produtos</h2>
                <p className="text-sm text-foreground/60">Atualize os dados do seu Bling</p>
              </div>
              <Button
                onClick={() => syncProducts()}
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
                    <Zap className="w-4 h-4 mr-2" />
                    Sincronizar Agora
                  </>
                )}
              </Button>
            </div>
          </div>

          <div className="cinema-card">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-foreground mb-1">Sincronizar Facebook Ads</h2>
                <p className="text-sm text-foreground/60">Atualize os gastos de campanhas</p>
              </div>
              <Button
                onClick={() => syncFacebookSpends({ startDate: dateRange.startDate, endDate: dateRange.endDate })}
                disabled={facebookSyncPending}
                className="bg-secondary hover:bg-secondary/90 text-secondary-foreground font-bold"
              >
                {facebookSyncPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Sincronizando...
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4 mr-2" />
                    Sincronizar Agora
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>

        {/* Metrics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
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
                {facebookLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : formatCurrency(facebookMetrics?.totalSpend || 0)}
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
        </div>

        {/* Daily Facebook Spends */}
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
                      <tr key={index} className="border-b border-accent/10 hover:bg-accent/5 transition-colors">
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

        {/* Top Products */}
        {summary?.topProducts && summary.topProducts.length > 0 && (
          <div className="cinema-card">
            <h2 className="text-xl font-bold text-foreground mb-4">Top 5 Produtos Mais Lucrativos</h2>
            <div className="space-y-3">
              {summary.topProducts.map((product, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-background/50 rounded-lg">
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
      </main>
    </div>
  );
}
