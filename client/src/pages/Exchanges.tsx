import { useState } from "react";
import { trpc } from "@/lib/trpc";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { ArrowLeftRight, DollarSign, Package, TrendingDown, Plus, Trash2, AlertTriangle } from "lucide-react";

type Period = "today" | "week" | "month" | "lastMonth";

const periodLabels: Record<Period, string> = {
  today: "Hoje",
  week: "Esta Semana",
  month: "Este Mês",
  lastMonth: "Mês Passado",
};

export default function Exchanges() {
  const [period, setPeriod] = useState<Period>("month");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [form, setForm] = useState({
    blingOrderId: "",
    productId: "",
    quantity: "1",
    costPrice: "",
    reason: "",
  });

  const utils = trpc.useUtils();

  const { data: metrics, isLoading: metricsLoading } = trpc.exchanges.metrics.useQuery({ period });
  const { data: exchanges, isLoading: listLoading } = trpc.exchanges.list.useQuery({ period });
  const { data: products } = trpc.products.list.useQuery();

  const addMutation = trpc.exchanges.add.useMutation({
    onSuccess: () => {
      toast.success("Troca registrada com sucesso!");
      utils.exchanges.metrics.invalidate();
      utils.exchanges.list.invalidate();
      setIsAddOpen(false);
      setForm({ blingOrderId: "", productId: "", quantity: "1", costPrice: "", reason: "" });
    },
    onError: (err) => toast.error(`Erro ao registrar troca: ${err.message}`),
  });

  const deleteMutation = trpc.exchanges.delete.useMutation({
    onSuccess: () => {
      toast.success("Troca removida!");
      utils.exchanges.metrics.invalidate();
      utils.exchanges.list.invalidate();
    },
    onError: (err) => toast.error(`Erro ao remover troca: ${err.message}`),
  });

  const handleAdd = () => {
    if (!form.blingOrderId || !form.productId || !form.costPrice) {
      toast.error("Preencha todos os campos obrigatórios");
      return;
    }
    addMutation.mutate({
      blingOrderId: form.blingOrderId,
      productId: Number(form.productId),
      quantity: Number(form.quantity),
      costPrice: Number(form.costPrice),
      reason: form.reason || undefined,
    });
  };

  const exchangeRateColor =
    (metrics?.exchangeRate ?? 0) < 5
      ? "text-green-400"
      : (metrics?.exchangeRate ?? 0) < 10
      ? "text-yellow-400"
      : "text-red-400";

  const exchangeRateStatus =
    (metrics?.exchangeRate ?? 0) < 5
      ? "Excelente"
      : (metrics?.exchangeRate ?? 0) < 10
      ? "Atenção"
      : "Crítico";

  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <ArrowLeftRight className="w-6 h-6 text-orange-400" />
              Trocas e Devoluções
            </h1>
            <p className="text-gray-400 text-sm mt-1">
              Rastreie o custo e taxa de trocas do seu negócio
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* Period selector */}
            <div className="flex gap-2">
              {(Object.keys(periodLabels) as Period[]).map((p) => (
                <Button
                  key={p}
                  variant={period === p ? "default" : "outline"}
                  size="sm"
                  onClick={() => setPeriod(p)}
                  className={period === p ? "bg-orange-500 hover:bg-orange-600" : "border-gray-600 text-gray-300 hover:bg-gray-700"}
                >
                  {periodLabels[p]}
                </Button>
              ))}
            </div>

            {/* Add exchange button */}
            <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
              <DialogTrigger asChild>
                <Button className="bg-orange-500 hover:bg-orange-600 text-white">
                  <Plus className="w-4 h-4 mr-2" />
                  Registrar Troca
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-gray-900 border-gray-700 text-white">
                <DialogHeader>
                  <DialogTitle className="text-white">Registrar Nova Troca</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label className="text-gray-300">Nº do Pedido Bling *</Label>
                    <Input
                      placeholder="Ex: 123456789"
                      value={form.blingOrderId}
                      onChange={(e) => setForm({ ...form, blingOrderId: e.target.value })}
                      className="bg-gray-800 border-gray-600 text-white mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-gray-300">Produto *</Label>
                    <Select value={form.productId} onValueChange={(v) => setForm({ ...form, productId: v })}>
                      <SelectTrigger className="bg-gray-800 border-gray-600 text-white mt-1">
                        <SelectValue placeholder="Selecione o produto" />
                      </SelectTrigger>
                      <SelectContent className="bg-gray-800 border-gray-600">
                        {(products ?? []).map((p: any) => (
                          <SelectItem key={p.id} value={String(p.id)} className="text-white hover:bg-gray-700">
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-gray-300">Quantidade *</Label>
                      <Input
                        type="number"
                        min="1"
                        value={form.quantity}
                        onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                        className="bg-gray-800 border-gray-600 text-white mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-gray-300">Custo da Troca (R$) *</Label>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="Ex: 32.00"
                        value={form.costPrice}
                        onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                        className="bg-gray-800 border-gray-600 text-white mt-1"
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="text-gray-300">Motivo da Troca</Label>
                    <Textarea
                      placeholder="Ex: Defeito de fabricação, tamanho errado, etc."
                      value={form.reason}
                      onChange={(e) => setForm({ ...form, reason: e.target.value })}
                      className="bg-gray-800 border-gray-600 text-white mt-1"
                      rows={3}
                    />
                  </div>
                  <div className="flex gap-3 pt-2">
                    <Button
                      onClick={handleAdd}
                      disabled={addMutation.isPending}
                      className="flex-1 bg-orange-500 hover:bg-orange-600"
                    >
                      {addMutation.isPending ? "Salvando..." : "Registrar Troca"}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setIsAddOpen(false)}
                      className="border-gray-600 text-gray-300"
                    >
                      Cancelar
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Metrics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="bg-gray-800 border-gray-700">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-400 text-sm">Total de Trocas</p>
                  {metricsLoading ? (
                    <div className="h-8 w-16 bg-gray-700 rounded animate-pulse mt-1" />
                  ) : (
                    <p className="text-2xl font-bold text-white mt-1">
                      {metrics?.totalExchanges ?? 0}
                    </p>
                  )}
                  <p className="text-gray-500 text-xs mt-1">{periodLabels[period]}</p>
                </div>
                <div className="w-10 h-10 rounded-full bg-orange-500/20 flex items-center justify-center">
                  <ArrowLeftRight className="w-5 h-5 text-orange-400" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gray-800 border-gray-700">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-400 text-sm">Custo Total de Trocas</p>
                  {metricsLoading ? (
                    <div className="h-8 w-24 bg-gray-700 rounded animate-pulse mt-1" />
                  ) : (
                    <p className="text-2xl font-bold text-red-400 mt-1">
                      R$ {(metrics?.totalCost ?? 0).toFixed(2)}
                    </p>
                  )}
                  <p className="text-gray-500 text-xs mt-1">Impacto no lucro</p>
                </div>
                <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center">
                  <DollarSign className="w-5 h-5 text-red-400" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gray-800 border-gray-700">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-400 text-sm">Itens Trocados</p>
                  {metricsLoading ? (
                    <div className="h-8 w-16 bg-gray-700 rounded animate-pulse mt-1" />
                  ) : (
                    <p className="text-2xl font-bold text-white mt-1">
                      {metrics?.totalQuantity ?? 0}
                    </p>
                  )}
                  <p className="text-gray-500 text-xs mt-1">Unidades</p>
                </div>
                <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center">
                  <Package className="w-5 h-5 text-blue-400" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gray-800 border-gray-700">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-400 text-sm">Taxa de Trocas</p>
                  {metricsLoading ? (
                    <div className="h-8 w-20 bg-gray-700 rounded animate-pulse mt-1" />
                  ) : (
                    <>
                      <p className={`text-2xl font-bold mt-1 ${exchangeRateColor}`}>
                        {(metrics?.exchangeRate ?? 0).toFixed(1)}%
                      </p>
                      <div className="flex items-center gap-1 mt-1">
                        <Badge
                          className={
                            exchangeRateStatus === "Excelente"
                              ? "bg-green-500/20 text-green-400 text-xs"
                              : exchangeRateStatus === "Atenção"
                              ? "bg-yellow-500/20 text-yellow-400 text-xs"
                              : "bg-red-500/20 text-red-400 text-xs"
                          }
                        >
                          {exchangeRateStatus}
                        </Badge>
                        <span className="text-gray-500 text-xs">
                          {metrics?.totalExchanges ?? 0}/{metrics?.totalSales ?? 0} pedidos
                        </span>
                      </div>
                    </>
                  )}
                </div>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  exchangeRateStatus === "Excelente" ? "bg-green-500/20" :
                  exchangeRateStatus === "Atenção" ? "bg-yellow-500/20" : "bg-red-500/20"
                }`}>
                  <TrendingDown className={`w-5 h-5 ${exchangeRateColor}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Alert if exchange rate is high */}
        {(metrics?.exchangeRate ?? 0) >= 10 && (
          <div className="bg-red-900/30 border border-red-700 rounded-lg p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-red-300 font-medium">Taxa de trocas crítica!</p>
              <p className="text-red-400 text-sm mt-1">
                Sua taxa de trocas está em {(metrics?.exchangeRate ?? 0).toFixed(1)}%, acima de 10%. 
                Verifique a qualidade dos produtos e o processo de envio.
              </p>
            </div>
          </div>
        )}

        {/* Exchanges Table */}
        <Card className="bg-gray-800 border-gray-700">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <ArrowLeftRight className="w-5 h-5 text-orange-400" />
              Histórico de Trocas — {periodLabels[period]}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {listLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-12 bg-gray-700 rounded animate-pulse" />
                ))}
              </div>
            ) : !exchanges || exchanges.length === 0 ? (
              <div className="text-center py-12">
                <ArrowLeftRight className="w-12 h-12 text-gray-600 mx-auto mb-3" />
                <p className="text-gray-400 font-medium">Nenhuma troca registrada</p>
                <p className="text-gray-500 text-sm mt-1">
                  Clique em "Registrar Troca" para adicionar uma troca manualmente
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-700">
                      <th className="text-left text-gray-400 pb-3 pr-4">Data</th>
                      <th className="text-left text-gray-400 pb-3 pr-4">Pedido Bling</th>
                      <th className="text-left text-gray-400 pb-3 pr-4">Produto</th>
                      <th className="text-center text-gray-400 pb-3 pr-4">Qtd</th>
                      <th className="text-right text-gray-400 pb-3 pr-4">Custo Unit.</th>
                      <th className="text-right text-gray-400 pb-3 pr-4">Custo Total</th>
                      <th className="text-left text-gray-400 pb-3 pr-4">Motivo</th>
                      <th className="text-center text-gray-400 pb-3">Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {exchanges.map((exchange: any) => (
                      <tr key={exchange.id} className="border-b border-gray-700/50 hover:bg-gray-700/30">
                        <td className="py-3 pr-4 text-gray-300">
                          {new Date(exchange.exchangeDate).toLocaleDateString("pt-BR")}
                        </td>
                        <td className="py-3 pr-4 text-gray-300 font-mono text-xs">
                          #{exchange.blingOrderId}
                        </td>
                        <td className="py-3 pr-4 text-white font-medium max-w-[200px] truncate">
                          {exchange.productName}
                        </td>
                        <td className="py-3 pr-4 text-center text-gray-300">
                          {exchange.quantity}
                        </td>
                        <td className="py-3 pr-4 text-right text-gray-300">
                          R$ {exchange.costPriceReais.toFixed(2)}
                        </td>
                        <td className="py-3 pr-4 text-right text-red-400 font-medium">
                          R$ {exchange.totalCostReais.toFixed(2)}
                        </td>
                        <td className="py-3 pr-4 text-gray-400 text-xs max-w-[150px] truncate">
                          {exchange.reason || "—"}
                        </td>
                        <td className="py-3 text-center">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteMutation.mutate({ id: exchange.id })}
                            disabled={deleteMutation.isPending}
                            className="text-red-400 hover:text-red-300 hover:bg-red-900/20 p-1 h-7 w-7"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-gray-600">
                      <td colSpan={5} className="pt-3 text-gray-400 text-sm font-medium">
                        Total ({exchanges.length} trocas)
                      </td>
                      <td className="pt-3 text-right text-red-400 font-bold">
                        R$ {exchanges.reduce((sum: number, e: any) => sum + e.totalCostReais, 0).toFixed(2)}
                      </td>
                      <td colSpan={2} />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Info card */}
        <Card className="bg-gray-800/50 border-gray-700">
          <CardContent className="p-4">
            <p className="text-gray-400 text-sm">
              <span className="text-orange-400 font-medium">💡 Como usar:</span> Registre cada troca manualmente com o número do pedido do Bling, o produto trocado e o custo da troca (frete de retorno + produto novo). 
              A taxa de trocas é calculada automaticamente em relação ao total de vendas do período.
            </p>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
