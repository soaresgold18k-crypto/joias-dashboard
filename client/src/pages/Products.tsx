import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Loader2, Search, TrendingUp, Filter } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

type SortField = "name" | "profit" | "margin" | "salePrice";
type SortOrder = "asc" | "desc";

export default function Products() {
  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<SortField>("profit");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  const { data: products, isLoading } = trpc.products.list.useQuery();

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value / 100);
  };

  const filteredAndSortedProducts = useMemo(() => {
    if (!products) return [];

    let filtered = products.filter((p) =>
      p.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    filtered.sort((a, b) => {
      let aValue: number;
      let bValue: number;

      switch (sortField) {
        case "name":
          return sortOrder === "asc"
            ? a.name.localeCompare(b.name)
            : b.name.localeCompare(a.name);
        case "profit":
          aValue = a.salePrice - a.costPrice;
          bValue = b.salePrice - b.costPrice;
          break;
        case "margin":
          aValue = a.profitMargin || 0;
          bValue = b.profitMargin || 0;
          break;
        case "salePrice":
          aValue = a.salePrice;
          bValue = b.salePrice;
          break;
        default:
          return 0;
      }

      return sortOrder === "asc" ? aValue - bValue : bValue - aValue;
    });

    return filtered;
  }, [products, searchTerm, sortField, sortOrder]);

  const chartData = useMemo(() => {
    return filteredAndSortedProducts.slice(0, 10).map((p) => ({
      name: p.name.substring(0, 20),
      profit: (p.salePrice - p.costPrice) / 100,
      margin: p.profitMargin || 0,
    }));
  }, [filteredAndSortedProducts]);

  const marginDistribution = useMemo(() => {
    const ranges = [
      { range: "0-20%", count: 0, color: "#ff6b6b" },
      { range: "20-40%", count: 0, color: "#ffa500" },
      { range: "40-60%", count: 0, color: "#55c8ff" },
      { range: "60-80%", count: 0, color: "#00d4ff" },
      { range: "80%+", count: 0, color: "#00ff00" },
    ];

    filteredAndSortedProducts.forEach((p) => {
      const margin = p.profitMargin || 0;
      if (margin < 20) ranges[0].count++;
      else if (margin < 40) ranges[1].count++;
      else if (margin < 60) ranges[2].count++;
      else if (margin < 80) ranges[3].count++;
      else ranges[4].count++;
    });

    return ranges.filter((r) => r.count > 0);
  }, [filteredAndSortedProducts]);

  const totalProfit = useMemo(() => {
    return filteredAndSortedProducts.reduce((sum, p) => sum + (p.salePrice - p.costPrice), 0);
  }, [filteredAndSortedProducts]);

  const avgMargin = useMemo(() => {
    if (filteredAndSortedProducts.length === 0) return 0;
    const sum = filteredAndSortedProducts.reduce((acc, p) => acc + (p.profitMargin || 0), 0);
    return Math.round(sum / filteredAndSortedProducts.length);
  }, [filteredAndSortedProducts]);

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="container mx-auto px-4 space-y-8">
        {/* Header */}
        <div className="space-y-2">
          <h1 className="text-4xl font-bold text-foreground flex items-center gap-3">
            <TrendingUp className="w-10 h-10 text-accent" />
            Produtos
          </h1>
          <p className="text-foreground/60">Visualize e gerencie seus produtos com análise de lucro</p>
        </div>

        {/* Search and Filters */}
        <div className="cinema-card space-y-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-3 w-5 h-5 text-accent/50" />
              <Input
                placeholder="Buscar produtos..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 bg-background/50 border-accent/20 text-foreground placeholder:text-foreground/40"
              />
            </div>
            <div className="flex gap-2">
              <select
                value={sortField}
                onChange={(e) => setSortField(e.target.value as SortField)}
                className="px-4 py-2 bg-background/50 border border-accent/20 rounded-lg text-foreground text-sm"
              >
                <option value="name">Nome</option>
                <option value="profit">Lucro</option>
                <option value="margin">Margem %</option>
                <option value="salePrice">Preço de Venda</option>
              </select>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
                className="border-accent/30 text-foreground hover:bg-accent/10"
              >
                {sortOrder === "asc" ? "↑" : "↓"}
              </Button>
            </div>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="cinema-card">
            <div className="space-y-2">
              <p className="text-sm text-foreground/60">Total de Produtos</p>
              <p className="text-3xl font-bold text-accent">{filteredAndSortedProducts.length}</p>
            </div>
          </Card>
          <Card className="cinema-card">
            <div className="space-y-2">
              <p className="text-sm text-foreground/60">Lucro Total</p>
              <p className="text-3xl font-bold text-accent">{formatCurrency(totalProfit)}</p>
            </div>
          </Card>
          <Card className="cinema-card">
            <div className="space-y-2">
              <p className="text-sm text-foreground/60">Margem Média</p>
              <p className="text-3xl font-bold text-secondary">{avgMargin}%</p>
            </div>
          </Card>
        </div>

        {/* Charts */}
        {chartData.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Profit Chart */}
            <Card className="cinema-card">
              <h3 className="text-lg font-bold text-foreground mb-4">Lucro por Produto (Top 10)</h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(85, 200, 255, 0.1)" />
                  <XAxis dataKey="name" stroke="rgba(255, 255, 255, 0.5)" />
                  <YAxis stroke="rgba(255, 255, 255, 0.5)" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(20, 30, 50, 0.9)",
                      border: "1px solid rgba(85, 200, 255, 0.3)",
                      borderRadius: "8px",
                    }}
                    formatter={(value) => `R$ ${(value as number).toFixed(2)}`}
                  />
                  <Bar dataKey="profit" fill="#55c8ff" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>

            {/* Margin Distribution */}
            {marginDistribution.length > 0 && (
              <Card className="cinema-card">
                <h3 className="text-lg font-bold text-foreground mb-4">Distribuição de Margem</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={marginDistribution}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ range, count }) => `${range}: ${count}`}
                      outerRadius={100}
                      fill="#55c8ff"
                      dataKey="count"
                    >
                      {marginDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "rgba(20, 30, 50, 0.9)",
                        border: "1px solid rgba(85, 200, 255, 0.3)",
                        borderRadius: "8px",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </Card>
            )}
          </div>
        )}

        {/* Products Table */}
        <Card className="cinema-card overflow-hidden">
          <h3 className="text-lg font-bold text-foreground mb-4">Lista de Produtos</h3>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-accent" />
            </div>
          ) : filteredAndSortedProducts.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-foreground/60">Nenhum produto encontrado</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-accent/20">
                    <th className="text-left py-4 px-4 font-bold text-foreground/80">#</th>
                    <th className="text-left py-4 px-4 font-bold text-foreground/80">Produto</th>
                    <th className="text-right py-4 px-4 font-bold text-foreground/80">Custo</th>
                    <th className="text-right py-4 px-4 font-bold text-foreground/80">Venda</th>
                    <th className="text-right py-4 px-4 font-bold text-foreground/80">Lucro</th>
                    <th className="text-right py-4 px-4 font-bold text-foreground/80">Margem</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAndSortedProducts.map((product, index) => {
                    const profit = product.salePrice - product.costPrice;
                    return (
                      <tr
                        key={product.id}
                        className="border-b border-accent/10 hover:bg-background/50 transition-colors"
                      >
                        <td className="py-4 px-4 text-foreground/60 text-sm">{index + 1}</td>
                        <td className="py-4 px-4 text-foreground font-medium">{product.name}</td>
                        <td className="py-4 px-4 text-right text-foreground/80">{formatCurrency(product.costPrice)}</td>
                        <td className="py-4 px-4 text-right text-foreground/80">{formatCurrency(product.salePrice)}</td>
                        <td className="py-4 px-4 text-right">
                          <span className="text-accent font-bold">{formatCurrency(profit)}</span>
                        </td>
                        <td className="py-4 px-4 text-right">
                          <span className="text-secondary font-bold">{product.profitMargin || 0}%</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
