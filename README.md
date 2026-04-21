# 💎 Soares Gold 18k — Dashboard de Lucro

> Painel central de inteligência de negócios para joalherias — integrando Bling ERP, Meta Ads (Facebook/Instagram), análise de ROI, rastreamento de trocas e análise de concorrentes em tempo real.

**Live:** [joiasdash-jfjkfsd7.manus.space](https://joiasdash-jfjkfsd7.manus.space)

---

## 🎯 Visão Geral

O **Dashboard de Lucro** é um sistema web completo desenvolvido para a **Soares Gold 18k**, permitindo que o gestor acompanhe em um único painel:

- 📊 **Vendas diárias** sincronizadas do Bling ERP
- 💰 **Gastos com anúncios** do Facebook Ads em tempo real
- 📈 **ROI, ROAS e Lucro Líquido** calculados automaticamente
- 🔄 **Trocas e devoluções** com taxa percentual
- 🏆 **Ranking de produtos** mais vendidos
- 🎯 **Análise por campanha** — qual produto cada campanha está vendendo
- 🔁 **Refresh automático de token** Bling (nunca expira)

---

## 🛠️ Stack Tecnológica

| Camada | Tecnologia |
|--------|-----------|
| **Frontend** | React 19 + Tailwind CSS 4 + shadcn/ui |
| **Backend** | Node.js + Express 4 + tRPC 11 |
| **Banco de Dados** | MySQL (TiDB) via Drizzle ORM |
| **Autenticação** | Manus OAuth 2.0 |
| **Tipagem** | TypeScript end-to-end |
| **Build** | Vite 6 |
| **Gráficos** | Recharts |

---

## 🔌 Integrações Ativas

### Bling ERP (v3)
- Sincronização automática de pedidos (status: `atendido`)
- Sincronização de catálogo de produtos
- **Refresh automático de token OAuth a cada 4 horas** (nunca expira)
- Retry automático em caso de token expirado
- Botão "Reconectar Bling" visível quando token inválido

### Meta / Facebook Ads
- Sincronização de gastos diários por campanha
- Cálculo de ROAS, CPC, CPM por campanha
- Matching automático campanha ↔ produto (algoritmo de similaridade Levenshtein)
- Análise de ROI por produto anunciado
- Filtro de produtos rastreados específicos

---

## 📐 Regras de Negócio (CRÍTICAS)

### Conversão de Valores
- **Todos os valores no banco são armazenados em centavos** (inteiros)
- Conversão para reais: `valor / 100`
- Conversão para centavos: `Math.round(valor * 100)`
- ⚠️ **NUNCA dividir por 100 duas vezes** — bug crítico já corrigido

### Pedidos Bling
- Processar **somente pedidos com status `atendido`**
- Ignorar pedidos cancelados, em aberto ou em andamento

### Cálculo de Lucro
```
Lucro Líquido = Faturamento - Taxas (10%) - Entrega (R$ 40/pedido) - Gasto Facebook
Margem de Lucro = Lucro Líquido / Faturamento × 100
CAC = Gasto Facebook / Número de Pedidos
ROI = (Lucro Líquido / Gasto Facebook) × 100
ROAS = Faturamento / Gasto Facebook
Ticket Médio = Faturamento Total / Número de Pedidos
```

### Taxa de Trocas
```
Taxa de Trocas = (Total de Trocas / Total de Vendas) × 100
Status: Excelente (< 2%) | Atenção (2-5%) | Crítico (> 5%)
```

### Matching Campanha ↔ Produto
- Algoritmo de similaridade de strings (Levenshtein distance)
- Match ≥ 80%: Verde (perfeito)
- Match 60-79%: Amarelo (parcial)
- Match < 60%: Vermelho (sem match)
- **Dica:** Renomear produtos no Bling com o mesmo nome das campanhas do Facebook para match perfeito

---

## 📁 Estrutura do Projeto

```
joias-dashboard/
├── client/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Home.tsx                   ← Dashboard principal
│   │   │   ├── ROI.tsx                    ← Análise de ROI e Lucro
│   │   │   ├── Exchanges.tsx              ← Módulo de Trocas
│   │   │   ├── Products.tsx               ← Catálogo de Produtos
│   │   │   ├── FacebookAds.tsx            ← Análise de Anúncios
│   │   │   └── Instagram.tsx              ← Instagram (em desenvolvimento)
│   │   ├── components/
│   │   │   ├── DashboardLayout.tsx        ← Layout com sidebar
│   │   │   ├── AdvertisedProductsAnalysis.tsx ← ROI por produto/campanha
│   │   │   ├── ProductsRanking.tsx        ← Top 10 produtos
│   │   │   └── ProductsSoldTable.tsx      ← Tabela de vendas detalhada
│   │   └── contexts/
│   │       └── SyncContext.tsx            ← Controle de sincronização
├── server/
│   ├── routers.ts                         ← Todos os endpoints tRPC
│   ├── db.ts                              ← Helpers de banco de dados
│   ├── bling-v3.service.ts                ← Integração Bling API v3
│   ├── bling-oauth.service.ts             ← OAuth Bling
│   ├── bling-sales.service.ts             ← Sincronização de vendas
│   ├── facebook.service.ts                ← Integração Meta Ads API
│   ├── facebook-token-refresh.service.ts  ← Refresh token Facebook
│   ├── daily-sales.service.ts             ← Serviço de vendas diárias
│   └── _core/
│       ├── scheduler.ts                   ← Jobs automáticos
│       ├── helpers.ts                     ← Funções utilitárias centralizadas
│       ├── env.ts                         ← Variáveis de ambiente
│       └── llm.ts                         ← Integração LLM
├── drizzle/
│   └── schema.ts                          ← Schema do banco de dados
├── DECISIONS.md                           ← Decisões de arquitetura
├── ROADMAP.md                             ← Roadmap de funcionalidades
└── todo.md                                ← Lista de tarefas
```

---

## 🗄️ Schema do Banco de Dados

| Tabela | Descrição |
|--------|-----------|
| `users` | Usuários autenticados (admin/user) |
| `sales` | Pedidos sincronizados do Bling |
| `products` | Catálogo de produtos do Bling |
| `facebookSpends` | Gastos diários do Facebook Ads |
| `blingTokens` | Tokens OAuth do Bling por usuário |
| `exchanges` | Trocas e devoluções registradas |
| `settings` | Configurações por usuário (taxas, entrega) |
| `reports` | Relatórios gerados |

---

## ⚙️ Variáveis de Ambiente

```env
DATABASE_URL=mysql://...
JWT_SECRET=...
VITE_APP_ID=...
OAUTH_SERVER_URL=...
VITE_OAUTH_PORTAL_URL=...
FACEBOOK_AD_ACCOUNT_ID=act_...
FACEBOOK_CLIENT_TOKEN=...
FACEBOOK_PIXEL_ID=...
BLING_API_KEY=...
BLING_CLIENT_SECRET=...
BUILT_IN_FORGE_API_URL=...
BUILT_IN_FORGE_API_KEY=...
OWNER_NAME=...
OWNER_OPEN_ID=...
```

---

## 🔄 Jobs Automáticos (Scheduler)

| Job | Intervalo | Descrição |
|-----|-----------|-----------|
| Refresh Token Bling | A cada 4 horas | Renova token antes de expirar |
| Sync Vendas Bling | Manual (botão) | Sincroniza pedidos do Bling |
| Sync Facebook Ads | Manual (botão) | Sincroniza gastos do Facebook |

---

## 📊 Páginas do Dashboard

### 1. Dashboard (`/`)
- Cards: Total de Vendas, Investimento FB, ROAS, Lucro Estimado, CAC, Trocas
- Gráfico: Gastos Diários Facebook
- Gráfico: Vendas Diárias Bling
- Ranking: Top 10 Produtos Mais Vendidos
- Tabela: Produtos Vendidos com detalhes

### 2. ROI (`/roi`)
- Métricas: Ticket Médio, CAC, Entrega, Taxas
- Análise de Lucro Detalhada (Lucro Líquido Real, Margem, ROI)
- Tabela: Vendas Diárias com valores corretos
- Seção: Análise de Produtos Anunciados (matching FB ↔ Bling)
- Aviso de token expirado com link para reconectar

### 3. Trocas (`/trocas`)
- Cards: Total de Trocas, Custo Total, Itens Trocados, Taxa de Trocas
- Histórico de Trocas com filtros por período
- Formulário: Registrar Nova Troca (número pedido + produto em texto livre)
- Vinculação com total de vendas do Bling

### 4. Produtos (`/produtos`)
- Catálogo completo sincronizado do Bling
- Preço de venda, custo e margem de cada produto

### 5. Facebook Ads (`/facebook-ads`)
- Análise detalhada de campanhas
- Gastos por campanha, ROAS, ROI

---

## 🐛 Histórico de Bugs Corrigidos

| Bug | Descrição | Status |
|-----|-----------|--------|
| Valores multiplicados | Vendas Diárias mostrando 100x o valor real | ✅ Corrigido |
| CAC fracionado | CAC mostrando R$ 0,65 em vez de R$ 65 | ✅ Corrigido |
| Token Bling expirando | Token expirava sem renovação automática | ✅ Corrigido |
| Sync duplicado | Frontend sincronizava a cada 5 min desnecessariamente | ✅ Corrigido |
| Hardcoded secrets | App ID/Secret do Facebook no código | ✅ Corrigido |
| Lucro zerado | Colunas `averageDeliveryCost`/`taxRate` não existiam no banco | ✅ Corrigido |
| Produto dropdown | Campo de produto era dropdown, agora é texto livre | ✅ Corrigido |

---

## 🚀 Roadmap Futuro

Veja o arquivo [ROADMAP.md](./ROADMAP.md) para o plano completo de evolução do sistema.

### Próximas Integrações Planejadas

| Plataforma | Funcionalidade | Prioridade |
|-----------|---------------|-----------|
| **TikTok Ads** | Gastos, ROAS e análise de campanhas | Alta |
| **Instagram** | Métricas de engajamento e vendas | Alta |
| **WhatsApp Business** | Atendimento e conversões | Média |
| **Meta Ad Library** | Análise de anúncios de concorrentes | Alta |
| **Mercado Livre** | Vendas e métricas da plataforma | Média |
| **Shopee** | Vendas e métricas da plataforma | Baixa |

---

## 🔐 Segurança

- Todos os secrets são injetados via variáveis de ambiente (nunca hardcoded)
- Tokens OAuth armazenados no banco com refresh automático
- Autenticação via Manus OAuth 2.0
- Procedures protegidas com `protectedProcedure` no tRPC

---

## 🚀 Como Executar Localmente

```bash
# Instalar dependências
pnpm install

# Iniciar servidor de desenvolvimento
pnpm dev

# Gerar migração do banco
pnpm drizzle-kit generate

# Verificar tipos TypeScript
pnpm tsc --noEmit

# Rodar testes
pnpm test
```

---

## 👤 Proprietário

**Soares Gold 18k**
- Email: soaresgold18k@gmail.com
- Nicho: Joias folheadas a ouro 18k
- Plataformas: Bling ERP + Facebook/Instagram Ads

---

**Versão**: 2.0.0
**Última Atualização**: Abril 2026
**Status**: ✅ Produção
