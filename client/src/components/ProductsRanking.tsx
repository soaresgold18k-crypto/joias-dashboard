import { Loader2, TrendingUp } from "lucide-react";
import { Card } from "@/components/ui/card";

interface ProductRanking {
  productId: number;
  productName: string;
  quantity: number;
  totalSales: number;
  totalCost: number;
  totalProfit: number;
  lastSaleDate: string;
}

interface ProductsRankingProps {
  data: ProductRanking[];
  isLoading: boolean;
}

export function ProductsRanking({ data, isLoading }: ProductsRankingProps) {
  if (isLoading) {
    return (
      <Card className="bg-card border-border p-6">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-accent" />
        </div>
      </Card>
    );
  }

  if (data.length === 0) {
    return (
      <Card className="bg-card border-border p-6">
        <p className="text-foreground/60 text-center py-8">Nenhum produto vendido neste período</p>
      </Card>
    );
  }

  return (
    <Card className="bg-card border-border p-6">
      <div className="flex items-center gap-2 mb-6">
        <TrendingUp className="w-5 h-5 text-accent" />
        <h3 className="text-lg font-bold text-foreground">Top 10 Produtos Mais Vendidos</h3>
      </div>
      
      <div className="space-y-3">
        {data.map((product, index) => {
          const profitMargin = product.totalSales > 0 
            ? ((product.totalProfit / product.totalSales) * 100).toFixed(1)
            : '0';

          return (
            <div key={product.productId} className="flex items-start gap-4 p-4 bg-background/50 rounded-lg hover:bg-background border border-border/50">
              <div className="flex items-center justify-center w-8 h-8 rounded-full bg-accent/20 text-accent font-bold text-sm">
                #{index + 1}
              </div>
              
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-foreground truncate">{product.productName}</p>
                <p className="text-xs text-foreground/60 mt-1">
                  Última venda: {new Date(product.lastSaleDate).toLocaleDateString('pt-BR')}
                </p>
              </div>

              <div className="grid grid-cols-4 gap-4 text-right">
                <div>
                  <p className="text-xs text-foreground/60">Qtd</p>
                  <p className="font-semibold text-foreground">{product.quantity}</p>
                </div>
                <div>
                  <p className="text-xs text-foreground/60">Faturamento</p>
                  <p className="font-semibold text-blue-500">R$ {(product.totalSales / 100).toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-xs text-foreground/60">Lucro</p>
                  <p className="font-semibold text-green-500">R$ {(product.totalProfit / 100).toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-xs text-foreground/60">Margem</p>
                  <p className="font-semibold text-orange-500">{profitMargin}%</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
