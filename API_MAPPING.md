# Mapeamento Técnico de APIs e Inteligência de Dados 🛠️

Este documento define como integraremos as fontes de dados externas ao **Joias Dashboard** para escala de leads frios e análise de concorrência.

---

## 1. Perplexity API (Inteligência de Mercado)
Usaremos a Perplexity como motor de pesquisa em tempo real para o setor de joias banhadas a ouro 18k.

- **Endpoint**: `https://api.perplexity.ai/chat/completions` (Compatível com OpenAI)
- **Modelo Sugerido**: `sonar-reasoning-pro` (Para análises profundas de mercado)
- **Casos de Uso**:
    - "Quais são as tendências de design para correntes masculinas banhadas a ouro em 2026?"
    - "Analise o posicionamento de preço dos 5 maiores concorrentes de semi-joias masculinas no Brasil."
    - "Gere 10 ideias de criativos focados em quebra de objeção para leads frios (durabilidade do banho)."

## 2. Meta Graph API (Instagram & Ads Library)
Integração direta para trazer dados reais do Instagram e monitorar a concorrência.

### Instagram Insights (Orgânico)
- **Métricas Chave**: `accounts_engaged`, `views`, `total_interactions`, `follower_demographics`.
- **Objetivo**: Entender o perfil do público que engaja organicamente para ajustar a segmentação dos anúncios.

### Meta Ads Library API (Concorrência)
- **Endpoint**: `graph.facebook.com/v25.0/ads_archive`
- **Filtros**: `search_terms='joias masculinas'`, `ad_type='POLITICAL_AND_ISSUE_ADS'` (Nota: A API oficial tem restrições para anúncios comerciais, usaremos o **Business Discovery** para analisar perfis de concorrentes).
- **Business Discovery**: Puxar `media_count`, `follower_count` e `media` de perfis concorrentes para analisar frequência de postagem e engajamento.

## 3. Estrutura de Dados (Banco de Dados)
Precisamos expandir o `schema.ts` para suportar essas novas inteligências:

| Tabela | Campos Principais | Finalidade |
| :--- | :--- | :--- |
| `market_research` | `query`, `response`, `sources`, `category` | Cache de pesquisas do Perplexity para economizar tokens. |
| `competitor_insights` | `username`, `followers`, `engagement_rate`, `top_posts` | Monitoramento de perfis concorrentes no Instagram. |
| `content_ideas` | `title`, `briefing`, `target_audience`, `status` | Ideias de conteúdo geradas por IA baseadas em dados. |

---

## Fluxo de Implementação "Hoje"
1. **Backend**: Criar `perplexity.service.ts` usando o wrapper de `dataApi.ts`.
2. **Backend**: Expandir `facebook.service.ts` para incluir `getInstagramInsights` e `getBusinessDiscovery`.
3. **Frontend**: Criar a página `MarketIntelligence.tsx` para interface com o Perplexity.
4. **Frontend**: Atualizar `Instagram.tsx` para exibir métricas reais em vez de apenas o calendário estático.
