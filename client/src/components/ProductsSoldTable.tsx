import { Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";

interface ProductSale {
  saleId: number;
  blingOrderId: string;
  productId: number;
  productName: string;
  quantity: number;
  salePrice: number;
  costPrice: number;
  profit: number;
  profitMargin: number | null;
  saleDate: Date;
}

interface ProductsSoldTableProps {
  data: ProductSale[];
  isLoading: boolean;
}

export function ProductsSoldTable({ data, isLoading }: ProductsSoldTableProps) {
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
      <h3 className="text-lg font-bold text-foreground mb-4">Produtos Vendidos</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left py-3 px-4 font-semibold text-foreground/80">Data</th>
              <th className="text-left py-3 px-4 font-semibold text-foreground/80">Produto</th>
              <th className="text-right py-3 px-4 font-semibold text-foreground/80">Qtd</th>
              <th className="text-right py-3 px-4 font-semibold text-foreground/80">Preço Unit.</th>
              <th className="text-right py-3 px-4 font-semibold text-foreground/80">Total</th>
              <th className="text-right py-3 px-4 font-semibold text-foreground/80">Custo</th>
              <th className="text-right py-3 px-4 font-semibold text-foreground/80">Lucro</th>
              <th className="text-right py-3 px-4 font-semibold text-foreground/80">Margem</th>
            </tr>
          </thead>
          <tbody>
            {data.map((sale) => {
              const saleDate = new Date(sale.saleDate);
              const formattedDate = saleDate.toLocaleDateString('pt-BR');
              const unitPrice = sale.quantity > 0 ? sale.salePrice / sale.quantity : 0;
              const profitMarginPercent = sale.profitMargin || 0;

              return (
                <tr key={sale.saleId} className="border-b border-border/50 hover:bg-background/50">
                  <td className="py-3 px-4 text-foreground">{formattedDate}</td>
                  <td className="py-3 px-4 text-foreground">{sale.productName}</td>
                  <td className="py-3 px-4 text-right text-foreground">{sale.quantity}</td>
                  <td className="py-3 px-4 text-right text-foreground">
                    R$ {(unitPrice / 100).toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-right text-foreground font-semibold">
                    R$ {(sale.salePrice / 100).toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-right text-foreground/60">
                    R$ {(sale.costPrice / 100).toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-right text-green-500 font-semibold">
                    R$ {(sale.profit / 100).toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-right text-foreground/80">
                    {profitMarginPercent}%
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
