import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2, Sparkles, TrendingUp, Zap, DollarSign, Target } from "lucide-react";
import { getLoginUrl } from "@/const";
import { trpc } from "@/lib/trpc";
import { useState } from "react";

export default function Home() {
  const { user, loading, isAuthenticated, logout } = useAuth();
  const [dateRange, setDateRange] = useState({
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    endDate: new Date(),
  });

  const { data: summary, isLoading: summaryLoading } = trpc.dashboard.summary.useQuery(
    {
      startDate: dateRange.startDate,
      endDate: dateRange.endDate,
    },
    { enabled: isAuthenticated }
  );

  const { data: facebookMetrics, isLoading: facebookLoading } = trpc.facebook.metrics.useQuery(
    {
      startDate: dateRange.startDate,
      endDate: dateRange.endDate,
    },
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
  });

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
            <a href="/produtos" className="text-sm text-foreground/70 hover:text-accent transition-colors">Produtos</a>
            <a href="/instagram" className="text-sm text-foreground/70 hover:text-accent transition-colors">Instagram</a>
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
        {/* Sync Section */}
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

        {/* Summary Cards */}
        {summaryLoading || facebookLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-accent" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
            {/* Total de Vendas */}
            <Card className="cinema-card">
              <div className="space-y-2">
                <p className="text-sm text-foreground/60 font-medium">Total de Vendas</p>
                <p className="text-2xl font-bold text-accent">
                  {formatCurrency(summary?.totalSales || 0)}
                </p>
                <p className="text-xs text-foreground/50">Período selecionado</p>
              </div>
            </Card>

            {/* Total de Custo */}
            <Card className="cinema-card">
              <div className="space-y-2">
                <p className="text-sm text-foreground/60 font-medium">Custo Total</p>
                <p className="text-2xl font-bold text-foreground/80">
                  {formatCurrency(summary?.totalCost || 0)}
                </p>
                <p className="text-xs text-foreground/50">Custo dos produtos</p>
              </div>
            </Card>

            {/* Lucro Total */}
            <Card className="cinema-card cinema-glow">
              <div className="space-y-2">
                <p className="text-sm text-foreground/60 font-medium">Lucro Total</p>
                <p className="text-2xl font-bold text-accent">
                  {formatCurrency(summary?.totalProfit || 0)}
                </p>
                <p className="text-xs text-foreground/50">Lucro líquido</p>
              </div>
            </Card>

            {/* Margem Média */}
            <Card className="cinema-card">
              <div className="space-y-2">
                <p className="text-sm text-foreground/60 font-medium">Margem Média</p>
                <p className="text-2xl font-bold text-secondary">
                  {summary?.averageProfitMargin || 0}%
                </p>
                <p className="text-xs text-foreground/50">Percentual de lucro</p>
              </div>
            </Card>

            {/* Investimento Facebook Ads */}
            <Card className="cinema-card">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-orange-400" />
                  <p className="text-sm text-foreground/60 font-medium">Investimento</p>
                </div>
                <p className="text-2xl font-bold text-orange-400">
                  {formatCurrency(facebookMetrics?.totalSpend || 0)}
                </p>
                <p className="text-xs text-foreground/50">Gasto Facebook Ads</p>
              </div>
            </Card>

            {/* ROAS */}
            <Card className="cinema-card cinema-glow">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-cyan-400" />
                  <p className="text-sm text-foreground/60 font-medium">ROAS</p>
                </div>
                <p className="text-2xl font-bold text-cyan-400">
                  {(facebookMetrics?.roi || 0).toFixed(2)}%
                </p>
                <p className="text-xs text-foreground/50">Retorno do investimento</p>
              </div>
            </Card>
          </div>
        )}

        {/* Top Products Section */}
        {summary?.topProducts && summary.topProducts.length > 0 && (
          <div className="cinema-card">
            <h2 className="text-xl font-bold text-foreground mb-4">Top 5 Produtos Mais Lucrativos</h2>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {summary.topProducts.map((product) => (
                <div key={product.id} className="bg-card/50 rounded-lg p-4 border border-accent/20">
                  <h3 className="font-bold text-foreground text-sm mb-2 truncate">{product.name}</h3>
                  <div className="space-y-1 text-xs">
                    <p className="text-foreground/60">Lucro: <span className="text-accent font-bold">{formatCurrency(product.profit)}</span></p>
                    <p className="text-foreground/60">Margem: <span className="text-secondary font-bold">{product.profitMargin || 0}%</span></p>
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
