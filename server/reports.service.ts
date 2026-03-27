import { getSalesByDateRange } from "./db";
import { notifyOwner } from "./_core/notification";

interface ReportData {
  month: string;
  totalSales: number;
  totalCost: number;
  totalProfit: number;
  totalItems: number;
  topProducts: Array<{
    name: string;
    profit: number;
    margin: number;
  }>;
}

/**
 * Gera dados para relatório de um mês específico
 */
export async function generateMonthlyReportData(year: number, month: number): Promise<ReportData | null> {
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0);

  const sales = await getSalesByDateRange(startDate, endDate);

  if (!sales || sales.length === 0) {
    return null;
  }

  const totalSales = sales.reduce((sum, s) => sum + s.salePrice, 0);
  const totalCost = sales.reduce((sum, s) => sum + s.costPrice, 0);
  const totalProfit = sales.reduce((sum, s) => sum + s.profit, 0);
  const totalItems = sales.length;

  // Agrupar por produto para encontrar top products
  const productMap = new Map<number, { name: string; profit: number; margin: number }>();

  sales.forEach((sale) => {
    const existing = productMap.get(sale.productId);
    if (existing) {
      existing.profit += sale.profit;
    } else {
      productMap.set(sale.productId, {
        name: "", // Será preenchido depois
        profit: sale.profit,
        margin: sale.profitMargin || 0,
      });
    }
  });

  const topProducts = Array.from(productMap.values())
    .sort((a, b) => b.profit - a.profit)
    .slice(0, 5);

  const monthStr = `${year}-${String(month).padStart(2, "0")}`;

  return {
    month: monthStr,
    totalSales,
    totalCost,
    totalProfit,
    totalItems,
    topProducts,
  };
}

/**
 * Formata dados para HTML do relatório
 */
export function formatReportHTML(data: ReportData): string {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value / 100);
  };

  const topProductsHTML = data.topProducts
    .map(
      (p, i) => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #ddd;">${i + 1}</td>
      <td style="padding: 12px; border-bottom: 1px solid #ddd;">${p.name}</td>
      <td style="padding: 12px; border-bottom: 1px solid #ddd; text-align: right;">${formatCurrency(p.profit)}</td>
      <td style="padding: 12px; border-bottom: 1px solid #ddd; text-align: right;">${p.margin}%</td>
    </tr>
  `
    )
    .join("");

  return `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Relatório de Lucro - ${data.month}</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      background-color: #f5f5f5;
      color: #333;
    }
    .container {
      max-width: 900px;
      margin: 0 auto;
      background-color: white;
      padding: 40px;
      border-radius: 8px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.1);
    }
    .header {
      text-align: center;
      margin-bottom: 40px;
      border-bottom: 3px solid #0066cc;
      padding-bottom: 20px;
    }
    .header h1 {
      margin: 0;
      color: #0066cc;
      font-size: 32px;
    }
    .header p {
      margin: 5px 0 0 0;
      color: #666;
    }
    .metrics {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 20px;
      margin-bottom: 40px;
    }
    .metric-card {
      background: linear-gradient(135deg, #0066cc 0%, #ff8c00 100%);
      color: white;
      padding: 20px;
      border-radius: 8px;
      text-align: center;
    }
    .metric-label {
      font-size: 12px;
      opacity: 0.9;
      margin-bottom: 10px;
    }
    .metric-value {
      font-size: 24px;
      font-weight: bold;
    }
    .section {
      margin-bottom: 40px;
    }
    .section h2 {
      color: #0066cc;
      border-bottom: 2px solid #0066cc;
      padding-bottom: 10px;
      margin-bottom: 20px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 20px;
    }
    table th {
      background-color: #0066cc;
      color: white;
      padding: 12px;
      text-align: left;
      font-weight: bold;
    }
    table td {
      padding: 12px;
      border-bottom: 1px solid #ddd;
    }
    .footer {
      text-align: center;
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #ddd;
      color: #666;
      font-size: 12px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Relatório de Lucro</h1>
      <p>Período: ${data.month}</p>
    </div>

    <div class="metrics">
      <div class="metric-card">
        <div class="metric-label">Total de Vendas</div>
        <div class="metric-value">${formatCurrency(data.totalSales)}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Custo Total</div>
        <div class="metric-value">${formatCurrency(data.totalCost)}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Lucro Total</div>
        <div class="metric-value">${formatCurrency(data.totalProfit)}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Total de Itens</div>
        <div class="metric-value">${data.totalItems}</div>
      </div>
    </div>

    <div class="section">
      <h2>Top 5 Produtos Mais Lucrativos</h2>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Produto</th>
            <th style="text-align: right;">Lucro</th>
            <th style="text-align: right;">Margem</th>
          </tr>
        </thead>
        <tbody>
          ${topProductsHTML}
        </tbody>
      </table>
    </div>

    <div class="footer">
      <p>Este relatório foi gerado automaticamente pelo Dashboard de Lucro.</p>
      <p>Data de Geração: ${new Date().toLocaleString("pt-BR")}</p>
    </div>
  </div>
</body>
</html>
  `;
}

/**
 * Envia notificação de venda de alto valor
 */
export async function notifyHighValueSale(productName: string, saleAmount: number, profit: number): Promise<void> {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value / 100);
  };

  await notifyOwner({
    title: "🎉 Venda de Alto Valor Registrada",
    content: `Produto: ${productName}\nValor: ${formatCurrency(saleAmount)}\nLucro: ${formatCurrency(profit)}`,
  });
}

/**
 * Envia notificação de meta de lucro atingida
 */
export async function notifyDailyProfitTarget(dailyProfit: number, target: number): Promise<void> {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value / 100);
  };

  await notifyOwner({
    title: "🎯 Meta de Lucro Diário Atingida!",
    content: `Lucro do dia: ${formatCurrency(dailyProfit)}\nMeta: ${formatCurrency(target)}\nResultado: ${formatCurrency(dailyProfit - target)} acima da meta`,
  });
}
