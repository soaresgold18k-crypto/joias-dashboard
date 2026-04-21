# 🔌 Guia de Integrações — Soares Gold 18k Dashboard

> Documentação técnica de todas as integrações ativas e planejadas.

---

## ✅ Integrações Ativas

### Bling ERP v3

**Status:** ✅ Ativo

**Autenticação:** OAuth 2.0 com refresh automático a cada 4 horas

**Endpoints utilizados:**
- `GET /pedidos` — Lista pedidos com status `atendido`
- `GET /produtos` — Catálogo de produtos
- `POST /oauth/token` — Refresh de token

**Configuração:**
```env
BLING_API_KEY=seu_client_id
BLING_CLIENT_SECRET=seu_client_secret
```

**Arquivos:**
- `server/bling-v3.service.ts` — Chamadas à API
- `server/bling-oauth.service.ts` — Gerenciamento de tokens
- `server/bling-sales.service.ts` — Sincronização de vendas

**Observações:**
- Processar somente pedidos com status `atendido`
- Valores retornados em reais (não em centavos)
- Token expira em 6 horas; refresh automático implementado

---

### Meta / Facebook Ads API

**Status:** ✅ Ativo

**Autenticação:** Access Token de longa duração

**Endpoints utilizados:**
- `GET /{ad_account_id}/insights` — Gastos e métricas por dia
- `GET /{ad_account_id}/campaigns` — Lista de campanhas

**Configuração:**
```env
FACEBOOK_AD_ACCOUNT_ID=act_XXXXXXXXXX
FACEBOOK_CLIENT_TOKEN=seu_token
FACEBOOK_PIXEL_ID=seu_pixel_id
```

**Arquivos:**
- `server/facebook.service.ts` — Chamadas à API
- `server/facebook-token-refresh.service.ts` — Refresh de token

**Observações:**
- Token de longa duração válido por 60 dias
- Dados de insights disponíveis com delay de ~24h
- Rate limit: 200 chamadas por hora por token

---

## 🔄 Integrações Planejadas

### TikTok Ads API

**Status:** 🔄 Planejado — Alta Prioridade

**Por que integrar:** TikTok é uma das principais plataformas de anúncios para joias, especialmente para o público jovem.

**O que vai trazer:**
- Gastos diários por campanha TikTok
- ROAS e ROI de campanhas TikTok
- Comparativo de performance: Facebook vs TikTok
- Análise de criativos com melhor performance

**Como implementar:**
1. Criar conta de desenvolvedor em [developers.tiktok.com](https://developers.tiktok.com)
2. Solicitar acesso à TikTok Ads API
3. Obter `app_id` e `secret`
4. Implementar OAuth 2.0 similar ao Facebook

**Credenciais necessárias:**
```env
TIKTOK_APP_ID=seu_app_id
TIKTOK_SECRET=seu_secret
TIKTOK_AD_ACCOUNT_ID=seu_account_id
TIKTOK_ACCESS_TOKEN=seu_token
```

**Arquivos a criar:**
- `server/tiktok.service.ts`
- `server/tiktok-oauth.service.ts`

---

### Instagram Business API

**Status:** 🔄 Planejado — Alta Prioridade

**Por que integrar:** Instagram é a principal vitrine de joias. Métricas de engajamento são essenciais para entender o que o público quer.

**O que vai trazer:**
- Métricas de posts (alcance, impressões, engajamento)
- Análise de stories e reels
- Dados de perfil (seguidores, crescimento)
- Produtos mais visualizados no Instagram Shopping

**Como implementar:**
- Usar a mesma API Graph do Facebook (Meta)
- Requer conta Business conectada ao Facebook Business Manager
- Permissões: `instagram_basic`, `instagram_manage_insights`

**Credenciais necessárias:**
```env
INSTAGRAM_BUSINESS_ACCOUNT_ID=seu_account_id
# Reutiliza FACEBOOK_CLIENT_TOKEN
```

**Arquivos a criar:**
- `server/instagram.service.ts`

---

### Meta Ad Library API

**Status:** 🔄 Planejado — Alta Prioridade

**Por que integrar:** Permite ver os anúncios ativos dos concorrentes sem precisar de acesso às contas deles.

**O que vai trazer:**
- Anúncios ativos de concorrentes (Diamond Joias, etc.)
- Análise de criativos e textos usados pelos concorrentes
- Identificação de produtos mais anunciados no nicho
- Tendências de ofertas e promoções do mercado

**Como implementar:**
1. Usar endpoint público: `https://graph.facebook.com/ads_archive`
2. Não requer autenticação especial (dados públicos)
3. Filtrar por país (BR) e categoria (joias, bijuterias)

**Credenciais necessárias:**
```env
# Reutiliza FACEBOOK_CLIENT_TOKEN
```

**Arquivos a criar:**
- `server/ad-library.service.ts`
- `client/src/pages/Competitors.tsx`

---

### WhatsApp Business API

**Status:** 🔄 Planejado — Média Prioridade

**Por que integrar:** Rastrear conversões que chegam via WhatsApp e entender o custo por lead de cada canal.

**O que vai trazer:**
- Número de leads recebidos por dia
- Taxa de conversão lead → venda
- Custo por lead por canal (Facebook, TikTok, Instagram)
- Histórico de conversas com clientes

**Como implementar:**
- Usar WhatsApp Business Cloud API (Meta)
- Requer verificação de negócio no Meta Business Manager
- Implementar webhook para receber mensagens

**Credenciais necessárias:**
```env
WHATSAPP_PHONE_NUMBER_ID=seu_phone_id
WHATSAPP_ACCESS_TOKEN=seu_token
WHATSAPP_WEBHOOK_VERIFY_TOKEN=seu_verify_token
```

---

### Google Analytics 4

**Status:** 🔄 Planejado — Média Prioridade

**Por que integrar:** Entender de onde vêm os visitantes do site e quais campanhas geram mais tráfego qualificado.

**O que vai trazer:**
- Sessões e usuários por canal
- Taxa de conversão por origem de tráfego
- Produtos mais visualizados
- Funil de conversão completo

**Credenciais necessárias:**
```env
GA4_PROPERTY_ID=seu_property_id
GA4_SERVICE_ACCOUNT_KEY=sua_chave_json
```

---

### Mercado Livre API

**Status:** 🔄 Planejado — Média Prioridade

**O que vai trazer:**
- Vendas e faturamento no Mercado Livre
- Análise de taxas e lucro líquido
- Comparativo: Loja Própria vs Mercado Livre
- Avaliações e reputação da loja

**Credenciais necessárias:**
```env
MERCADOLIVRE_APP_ID=seu_app_id
MERCADOLIVRE_SECRET=seu_secret
MERCADOLIVRE_ACCESS_TOKEN=seu_token
```

---

## 🔐 Boas Práticas de Segurança para Integrações

Todas as integrações devem seguir estas regras:

1. **Nunca hardcodar credenciais** no código — usar sempre variáveis de ambiente
2. **Implementar refresh automático** de tokens com expiração
3. **Armazenar tokens no banco** com criptografia
4. **Implementar retry** com backoff exponencial em caso de falha
5. **Logar erros** sem expor tokens ou dados sensíveis
6. **Validar webhooks** com assinatura HMAC quando disponível

---

## 📊 Comparativo de Plataformas de Anúncios

| Plataforma | Status | Público | Custo Médio CPM | Melhor Para |
|-----------|--------|---------|----------------|-------------|
| Facebook Ads | ✅ Ativo | 25-45 anos | R$ 15-40 | Retargeting, conversão |
| Instagram Ads | 🔄 Planejado | 18-35 anos | R$ 20-50 | Awareness, engajamento |
| TikTok Ads | 🔄 Planejado | 16-30 anos | R$ 10-25 | Alcance, viralização |
| Google Ads | 🔄 Futuro | Todos | R$ 5-15 | Intenção de compra |

---

> **Última atualização:** Abril 2026
