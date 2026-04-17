# Decisões de Arquitetura e Regras de Negócio - Dashboard de Lucro Joias

## Visão Geral
Este documento registra todas as decisões arquiteturais, padrões de código e regras de negócio do Dashboard de Lucro da Soares Gold 18k.

---

## Unidades e Conversões

### Centavos vs Reais
- **Banco de dados:** Todos os valores monetários são armazenados em **centavos** (1/100 de real)
- **API/Frontend:** Valores são convertidos para **reais** antes de serem exibidos
- **Helpers:** Use `centavosToReais()` e `reaisToCentavos()` do arquivo `server/_core/helpers.ts`

**Exemplo:**
```typescript
// Banco: 100000 centavos
// Frontend: R$ 1.000,00
const reais = centavosToReais(100000); // 1000
```

---

## Métricas de Negócio

### Custos Padrão
- **Entrega Média:** R$ 40,00
- **Taxa de Pagamento:** 10%
- **CAC (Custo de Aquisição):** Gasto Facebook / Número de Pedidos

### Cálculos de Lucro
1. **Lucro Bruto:** Preço de Venda - Custo do Produto
2. **Lucro Líquido:** Lucro Bruto - Entrega - Taxas - Gasto Facebook
3. **Margem de Lucro:** (Lucro Líquido / Preço de Venda) × 100
4. **ROI:** (Lucro Líquido / Gasto Facebook) × 100
5. **ROAS:** Faturamento Total / Gasto Facebook

**Todos os cálculos devem usar helpers centralizados em `server/_core/helpers.ts`**

---

## Integração com Bling

### Autorização
- OAuth 2.0 com refresh automático a cada 4 horas
- Token armazenado em banco com `expiresAt`
- Reconexão manual disponível se token expirar

### Dados Sincronizados
- **Produtos:** Nome, preço de custo, preço de venda
- **Vendas:** Data, quantidade, preço unitário, produto
- **Sincronização:** Automática via backend scheduler, não frontend

---

## Integração com Facebook Ads

### Dados Coletados
- **Campanhas:** Nome, ID, gasto diário
- **Métricas:** Impressões, cliques, conversões, CPM, CPC, CTR
- **Período:** Últimos 90 dias por padrão, hoje em tempo real

### Matching Automático
- Campanhas são automaticamente mapeadas a produtos pelo nome
- Algoritmo: Levenshtein distance com threshold de 60% de similaridade
- Função: `calculateSimilarity()` em `server/_core/helpers.ts`

---

## Sincronização de Dados

### Backend Scheduler
- **Bling:** Refresh de token a cada 4 horas
- **Bling:** Sincronização de produtos/vendas (sem intervalo fixo, sob demanda)
- **Facebook:** Sincronização de gastos a cada 5 minutos (hoje) e 30 minutos (histórico)

### Frontend
- Apenas invalida cache ao montar
- Não faz sync automático (evita duplicação)
- Sync manual via botões "Sincronizar Agora"

---

## Produtos Rastreados

### Lista Atual
1. **CORRENTE + PULSEIRA IMPERADOR 4MM ( OFERTAS )**
2. **CORRENTE CARTIER + PINGENTE CRUZ TRANÇADA ( OFERTAS )**

### Como Adicionar
1. Editar lista em `client/src/pages/ROI.tsx`
2. Adicionar nome exato do produto
3. Restart do servidor

---

## Segurança

### Variáveis de Ambiente
- **Nunca** commitar secrets em código
- **Sempre** usar `process.env.VARIABLE_NAME`
- Secrets disponíveis em `server/_core/env.ts`

### Tokens
- Facebook: `FACEBOOK_CLIENT_TOKEN`
- Bling: `BLING_CLIENT_SECRET`, `BLING_API_KEY`
- App: `VITE_APP_ID`

---

## Performance e Otimização

### Redução de Créditos
1. ✅ Removido sync duplicado do frontend (5 min)
2. ✅ Removido hardcoded secrets
3. ✅ Centralizado cálculos em helpers
4. ✅ Implementado refresh automático de token

### Próximas Melhorias
- [ ] Cache de 1 hora para produtos/campanhas
- [ ] Batch requests para Facebook API
- [ ] Compressão de respostas JSON

---

## Estrutura de Código

### Backend
- `server/routers.ts` - Definição de procedures tRPC
- `server/db.ts` - Queries do banco de dados
- `server/*.service.ts` - Lógica de integração (Bling, Facebook, etc)
- `server/_core/helpers.ts` - Helpers centralizados

### Frontend
- `client/src/pages/` - Páginas principais
- `client/src/components/` - Componentes reutilizáveis
- `client/src/contexts/` - React contexts (Auth, Sync, Theme)
- `client/src/lib/trpc.ts` - Configuração tRPC

---

## Próximas Funcionalidades

### Análise de Concorrentes
- [ ] Integração com Facebook Ad Library API
- [ ] Análise de anúncios de concorrentes
- [ ] Análise de perfis Instagram do nicho

### Painel Central de Inteligência
- [ ] Dashboard unificado com todas as métricas
- [ ] Alertas inteligentes (ROI baixo, estoque baixo)
- [ ] Tendências do mercado de joias
- [ ] Projeção de lucro baseada em tendências

---

## Contato e Suporte
Para dúvidas sobre decisões arquiteturais, consulte este documento ou o arquivo `todo.md`.
