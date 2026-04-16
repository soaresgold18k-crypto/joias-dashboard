import { Loader2, TrendingUp, AlertCircle } from "lucide-react";
import { Card } from "@/components/ui/card";

interface CampaignProduct {
  campaignId: string;
  campaignName: string;
  campaignSpend: number;
  campaignImpressions: number;
  campaignClicks: number;
  campaignConversions: number;
  productId: number | null | undefined;
  productName: string | null | undefined;
  productCost: number | null | undefined;
  matchScore: number;
  productSales: number;
  productCostTotal: number;
  productProfit: number;
  productQuantity: number;
}

interface AdvertisedProductsAnalysisProps {
  data: CampaignProduct[];
  isLoading: boolean;
  trackedProducts?: string[];
}

export function AdvertisedProductsAnalysis({ data, isLoading, trackedProducts = [] }: AdvertisedProductsAnalysisProps) {
  // Filter data to show only tracked products if provided
  const filteredData = trackedProducts.length > 0 
    ? data.filter(item => 
        trackedProducts.some(product => 
          item.campaignName?.includes(product) || product.includes(item.campaignName)
        )
      )
    : data;
  if (isLoading) {
    return (
      <Card className="bg-card border-border p-6">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-accent" />
        </div>
      </Card>
    );
  }

  if (filteredData.length === 0) {
    return (
      <Card className="bg-card border-border p-6">
        <p className="text-foreground/60 text-center py-8">Nenhuma campanha encontrada neste período</p>
      </Card>
    );
  }

  return (
    <Card className="bg-card border-border p-6">
      <div className="flex items-center gap-2 mb-6">
        <TrendingUp className="w-5 h-5 text-accent" />
        <h3 className="text-lg font-bold text-foreground">Análise de Produtos Anunciados</h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left py-3 px-4 font-semibold text-foreground/80">Campanha</th>
              <th className="text-left py-3 px-4 font-semibold text-foreground/80">Produto</th>
              <th className="text-right py-3 px-4 font-semibold text-foreground/80">Custo Unit.</th>
              <th className="text-right py-3 px-4 font-semibold text-foreground/80">Gasto FB</th>
              <th className="text-right py-3 px-4 font-semibold text-foreground/80">Qtd Vendida</th>
              <th className="text-right py-3 px-4 font-semibold text-foreground/80">Faturamento</th>
              <th className="text-right py-3 px-4 font-semibold text-foreground/80">Lucro</th>
              <th className="text-right py-3 px-4 font-semibold text-foreground/80">ROI</th>
              <th className="text-center py-3 px-4 font-semibold text-foreground/80">Match</th>
            </tr>
          </thead>
          <tbody>
            {filteredData.map((campaign) => {
              const campaignSpendInReais = campaign.campaignSpend;
              const productCostInReais = (campaign.productCost || 0) / 100;
              const productSalesInReais = campaign.productSales / 100;
              const productCostTotalInReais = campaign.productCostTotal / 100;
              const productProfitInReais = campaign.productProfit / 100;
              
              // Lucro total = Faturamento - Custo dos produtos - Gasto Facebook
              const totalProfit = productSalesInReais - productCostTotalInReais - campaignSpendInReais;
              
              // ROI = (Lucro / Gasto Facebook) * 100
              const roi = campaignSpendInReais > 0 
                ? ((totalProfit / campaignSpendInReais) * 100).toFixed(2)
                : "0.00";

              const isMatched = campaign.matchScore >= 60;
              const matchColor = campaign.matchScore >= 80 ? "text-green-500" : campaign.matchScore >= 60 ? "text-yellow-500" : "text-red-500";

              return (
                <tr key={campaign.campaignId} className="border-b border-border/50 hover:bg-background/50">
                  <td className="py-3 px-4 text-foreground font-medium">{campaign.campaignName}</td>
                  <td className="py-3 px-4 text-foreground">
                    {campaign.productName ? (
                      <span>{campaign.productName}</span>
                    ) : (
                      <span className="text-foreground/50 italic">Não mapeado</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right text-foreground">
                    {campaign.productCost ? `R$ ${productCostInReais.toFixed(2)}` : "-"}
                  </td>
                  <td className="py-3 px-4 text-right text-orange-500 font-semibold">
                    R$ {campaignSpendInReais.toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-right text-foreground">
                    {campaign.productQuantity}
                  </td>
                  <td className="py-3 px-4 text-right text-blue-500 font-semibold">
                    R$ {productSalesInReais.toFixed(2)}
                  </td>
                  <td className={`py-3 px-4 text-right font-semibold ${totalProfit >= 0 ? "text-green-500" : "text-red-500"}`}>
                    R$ {totalProfit.toFixed(2)}
                  </td>
                  <td className={`py-3 px-4 text-right font-semibold ${parseFloat(roi) >= 0 ? "text-green-500" : "text-red-500"}`}>
                    {roi}%
                  </td>
                  <td className={`py-3 px-4 text-center ${matchColor}`}>
                    {isMatched ? (
                      <span className="font-semibold">{campaign.matchScore}%</span>
                    ) : (
                      <AlertCircle className="w-4 h-4 inline" />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-4 p-4 bg-background/50 rounded-lg border border-border/50">
        <p className="text-xs text-foreground/60">
          <strong>Legenda:</strong> Match Score indica o nível de correspondência automática entre campanha e produto.
          <br />
          Verde (≥80%) = Match perfeito | Amarelo (60-79%) = Match parcial | Vermelho (&lt;60%) = Sem match
        </p>
      </div>
    </Card>
  );
}
