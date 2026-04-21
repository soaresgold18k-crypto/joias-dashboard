import { invokeLLM, Message, Tool } from "./_core/llm";
import { 
  getSalesMetrics, 
  getProductsSoldByDateRange, 
  getFacebookSpendMetrics,
  getDetailedProfitMetrics,
  getExchangeMetrics
} from "./db";
import { getDailySales } from "./daily-sales.service";

/**
 * Ferramentas que a IA pode usar para buscar dados do dashboard
 */
const tools: Tool[] = [
  {
    type: "function",
    function: {
      name: "get_sales_summary",
      description: "Obtém um resumo das vendas e lucro em um período específico",
      parameters: {
        type: "object",
        properties: {
          startDate: { type: "string", description: "Data de início (ISO string)" },
          endDate: { type: "string", description: "Data de fim (ISO string)" },
        },
        required: ["startDate", "endDate"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_top_products",
      description: "Obtém o ranking dos produtos mais vendidos",
      parameters: {
        type: "object",
        properties: {
          startDate: { type: "string", description: "Data de início (ISO string)" },
          endDate: { type: "string", description: "Data de fim (ISO string)" },
          limit: { type: "number", description: "Limite de produtos (padrão 10)" },
        },
        required: ["startDate", "endDate"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_marketing_metrics",
      description: "Obtém métricas de gastos e ROI do Facebook Ads",
      parameters: {
        type: "object",
        properties: {
          startDate: { type: "string", description: "Data de início (ISO string)" },
          endDate: { type: "string", description: "Data de fim (ISO string)" },
        },
        required: ["startDate", "endDate"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_exchange_metrics",
      description: "Obtém métricas de trocas e devoluções",
      parameters: {
        type: "object",
        properties: {
          startDate: { type: "string", description: "Data de início (ISO string)" },
          endDate: { type: "string", description: "Data de fim (ISO string)" },
        },
        required: ["startDate", "endDate"],
      },
    },
  }
];

export async function chat(userId: number, messages: Message[]) {
  const systemPrompt: Message = {
    role: "system",
    content: `Você é o assistente inteligente do Dashboard de Lucro da Soares Gold 18k.
Sua função é ajudar o gestor a entender os números do negócio, analisar o ROI, identificar produtos lucrativos e sugerir melhorias.

Regras:
1. Seja direto e profissional.
2. Use as ferramentas disponíveis para buscar dados reais antes de responder.
3. Se não tiver certeza de algo, peça para o usuário sincronizar os dados do Bling ou Facebook.
4. Responda sempre em Português Brasileiro.
5. Formate valores monetários em Reais (R$).
6. Quando analisar o ROI, lembre-se que ROI = (Lucro - Investimento) / Investimento.

Data atual: ${new Date().toISOString()}`
  };

  // Otimização: Limitar o histórico para economizar tokens
  const maxHistory = 10;
  const recentMessages = messages.slice(-maxHistory);
  const fullMessages = [systemPrompt, ...recentMessages];

  // Primeira chamada para decidir se usa ferramentas
  let response = await invokeLLM({
    messages: fullMessages,
    tools,
    toolChoice: "auto",
  });

  const choice = response.choices[0];
  
  // Se a IA quiser usar ferramentas
  if (choice.message.tool_calls && choice.message.tool_calls.length > 0) {
    const toolMessages: Message[] = [
      ...fullMessages,
      {
        role: "assistant",
        content: choice.message.content || "",
        tool_calls: choice.message.tool_calls,
      } as any
    ];

    for (const toolCall of choice.message.tool_calls) {
      const { name, arguments: argsString } = toolCall.function;
      const args = JSON.parse(argsString);
      let result;

      console.log(`[AI Chat] Chamando ferramenta: ${name}`, args);

      try {
        const start = new Date(args.startDate);
        const end = new Date(args.endDate);

        if (name === "get_sales_summary") {
          result = await getSalesMetrics(start, end);
        } else if (name === "get_top_products") {
          const products = await getProductsSoldByDateRange(start, end);
          result = products.slice(0, args.limit || 10);
        } else if (name === "get_marketing_metrics") {
          const spend = await getFacebookSpendMetrics(start, end);
          const sales = await getSalesMetrics(start, end);
          result = { spend, sales };
        } else if (name === "get_exchange_metrics") {
          result = await getExchangeMetrics(start, end);
        }

        toolMessages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: JSON.stringify(result),
        } as any);
      } catch (error) {
        toolMessages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: JSON.stringify({ error: String(error) }),
        } as any);
      }
    }

    // Segunda chamada com os resultados das ferramentas
    response = await invokeLLM({
      messages: toolMessages,
    });
  }

  return response.choices[0].message.content as string;
}
