import { ENV } from "./_core/env";

/**
 * Tipos de categoria de pesquisa
 */
export type ResearchCategory = 
  | "market_trends"
  | "competitor_analysis"
  | "content_ideas"
  | "pricing_strategy"
  | "customer_insights";

/**
 * Resposta de pesquisa do Perplexity
 */
export interface MarketResearchResponse {
  query: string;
  category: ResearchCategory;
  response: string;
  sources?: string[];
  timestamp: Date;
}

/**
 * Configuração de contexto para pesquisas de joias
 */
const JEWELRY_CONTEXT = {
  market: "Semi-joias masculinas banhadas a ouro 18k",
  targetAudience: "Homens de 18 a 50 anos",
  ticketMedio: "R$ 190-200",
  guarantee: "1 ano de garantia no banho",
  mainObjection: "Durabilidade do banho (desbota?)",
  competitors: "Shein, AliExpress, lojas locais",
};

/**
 * Prompts contextualizados para diferentes categorias de pesquisa
 */
const RESEARCH_PROMPTS: Record<ResearchCategory, (query: string) => string> = {
  market_trends: (query) => `
Você é um especialista em marketing de e-commerce de joias. Pesquise e analise:
${query}

Contexto:
- Produto: ${JEWELRY_CONTEXT.market}
- Público: ${JEWELRY_CONTEXT.targetAudience}
- Ticket Médio: ${JEWELRY_CONTEXT.ticketMedio}
- Principal objeção: ${JEWELRY_CONTEXT.mainObjection}

Forneça insights acionáveis focados em escala de leads frios em 2026.
Cite fontes e dados específicos.
`,

  competitor_analysis: (query) => `
Você é um analista de concorrência. Pesquise e compare:
${query}

Contexto:
- Mercado: ${JEWELRY_CONTEXT.market}
- Concorrentes principais: ${JEWELRY_CONTEXT.competitors}

Analise:
1. Posicionamento de preço
2. Estratégia de conteúdo (Instagram/TikTok)
3. Propostas de valor diferenciadas
4. Pontos fracos exploráveis

Forneça dados específicos e recomendações de diferenciação.
`,

  content_ideas: (query) => `
Você é um especialista em criação de conteúdo para e-commerce. Gere ideias de conteúdo:
${query}

Contexto:
- Produto: ${JEWELRY_CONTEXT.market}
- Público: ${JEWELRY_CONTEXT.targetAudience}
- Principal objeção a quebrar: ${JEWELRY_CONTEXT.mainObjection}

Para cada ideia, forneça:
1. Tipo de conteúdo (Reel, Carrossel, Story, etc)
2. Ângulo de abordagem
3. Copywriting sugerido
4. CTA recomendada
5. Segmentação de público

Foco em leads frios e conversão.
`,

  pricing_strategy: (query) => `
Você é um especialista em precificação de e-commerce. Analise:
${query}

Contexto:
- Ticket Médio Atual: ${JEWELRY_CONTEXT.ticketMedio}
- Garantia: ${JEWELRY_CONTEXT.guarantee}
- Mercado: ${JEWELRY_CONTEXT.market}

Forneça recomendações sobre:
1. Faixa de preço competitiva
2. Estratégia de descontos e promoções
3. Psicologia de preço para leads frios
4. Oportunidades de upsell/cross-sell

Cite dados de mercado.
`,

  customer_insights: (query) => `
Você é um especialista em comportamento do consumidor. Analise:
${query}

Contexto:
- Público-alvo: ${JEWELRY_CONTEXT.targetAudience}
- Produto: ${JEWELRY_CONTEXT.market}
- Garantia: ${JEWELRY_CONTEXT.guarantee}

Forneça insights sobre:
1. Motivações de compra
2. Objeções comuns
3. Canais de descoberta preferidos
4. Padrões de compra (sazonalidade, eventos)
5. Oportunidades de retenção

Foco em conversão de leads frios.
`,
};

/**
 * Chama a API do Perplexity para análise de mercado
 * Usa o wrapper genérico dataApi.ts para manter consistência com a arquitetura
 */
export async function performMarketResearch(
  query: string,
  category: ResearchCategory = "market_trends"
): Promise<MarketResearchResponse> {
  try {
    // Construir o prompt contextualizado
    const systemPrompt = RESEARCH_PROMPTS[category](query);

    // Chamar a API do Perplexity via dataApi wrapper
    // Nota: Isso assume que o forge API suporta Perplexity
    // Se não, precisaremos fazer a chamada diretamente
    const response = await callPerplexityAPI(systemPrompt);

    return {
      query,
      category,
      response,
      timestamp: new Date(),
    };
  } catch (error) {
    console.error("[Perplexity] Error performing market research:", error);
    throw error;
  }
}

/**
 * Chama a API do Perplexity diretamente
 * Usa compatibilidade com OpenAI para simplificar integração
 */
async function callPerplexityAPI(prompt: string): Promise<string> {
  try {
    // Endpoint do Perplexity (compatível com OpenAI)
    const response = await fetch("https://api.perplexity.ai/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY || ""}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "sonar-reasoning-pro",
        messages: [
          {
            role: "system",
            content: "Você é um especialista em e-commerce e marketing digital. Forneça respostas detalhadas, acionáveis e baseadas em dados.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        max_tokens: 2000,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`Perplexity API error: ${JSON.stringify(errorData)}`);
    }

    const data = await response.json();
    return data.choices[0]?.message?.content || "Nenhuma resposta recebida";
  } catch (error) {
    console.error("[Perplexity API] Error:", error);
    throw error;
  }
}

/**
 * Gera ideias de conteúdo para quebra de objeções
 * Caso de uso específico: leads frios questionando durabilidade
 */
export async function generateObjectionBreakingContent(): Promise<string> {
  const query = `
Gere 5 ideias de conteúdo (vídeos curtos, carrosséis, stories) que quebrem a objeção:
"Será que o banho desbota? Quanto tempo dura?"

Para cada ideia:
1. Formato (Reel, Carrossel, Story)
2. Ângulo (Prova social, Educação, Garantia)
3. Copywriting sugerido
4. Elementos visuais recomendados
5. CTA

Foco em leads frios que nunca compraram antes.
`;

  return performMarketResearch(query, "content_ideas").then(r => r.response);
}

/**
 * Analisa a estratégia de concorrentes específicos
 */
export async function analyzeCompetitorStrategy(competitorName: string): Promise<string> {
  const query = `
Pesquise e analise a estratégia de marketing de ${competitorName} no mercado de semi-joias masculinas:
1. Posicionamento de preço
2. Principais canais (Instagram, TikTok, Google Ads)
3. Tipo de conteúdo que publicam
4. Propostas de valor
5. Pontos fracos que podemos explorar

Forneça dados específicos e recomendações de como nos diferenciar.
`;

  return performMarketResearch(query, "competitor_analysis").then(r => r.response);
}

/**
 * Gera recomendações de precificação baseadas em mercado
 */
export async function generatePricingRecommendations(): Promise<string> {
  const query = `
Baseado em pesquisa de mercado atual (2026), qual é a faixa de preço ideal para:
- Correntes banhadas a ouro 18k (homens)
- Pulseiras banhadas a ouro 18k (homens)
- Anéis banhados a ouro 18k (homens)

Considere:
1. Custo de produção estimado
2. Margem de lucro esperada (30-50%)
3. Preço dos concorrentes
4. Psicologia de preço para leads frios
5. Oportunidades de bundle/promoção

Forneça faixa de preço recomendada com justificativa.
`;

  return performMarketResearch(query, "pricing_strategy").then(r => r.response);
}
