# Dashboard de Lucro - Joias - TODO

## Fase 1: Integração com Bling (OAuth 2.0)
- [x] Implementar fluxo OAuth 2.0 do Bling no dashboard
- [x] Criar botão de autorização na página Home
- [x] Redirecionar para autorização do Bling
- [x] Capturar access token e salvar no banco de dados
- [x] Criar página de callback para processar autorização
- [x] Testar conexão com API v3 do Bling usando OAuth
- [x] Implementar função para buscar produtos do Bling (com OAuth)
- [x] Implementar função para buscar pedidos/vendas do Bling (com OAuth)
- [x] Suporte a refresh de tokens expirados
- [ ] Armazenar dados em cache local para reduzir chamadas à API

## Fase 2: Banco de Dados
- [ ] Criar schema de produtos (id, nome, preço_custo, preço_venda, margem_lucro)
- [ ] Criar schema de vendas (id, produto_id, data_venda, quantidade, lucro)
- [ ] Criar schema de relatórios (id, data_geração, arquivo_pdf_url)
- [ ] Executar migrações no banco de dados

## Fase 3: Backend tRPC
- [x] Criar procedure para sincronizar produtos do Bling
- [x] Criar procedure para calcular lucro por produto
- [x] Criar procedure para listar produtos com filtros
- [x] Criar procedure para buscar resumo de vendas do período
- [ ] Criar procedure para gerar relatório PDF mensal
- [ ] Criar procedure para enviar notificações por email

## Fase 4: Frontend - Design e Layout
- [x] Implementar design cinematográfico com gradiente azul-petróleo e laranja queimado
- [x] Criar layout principal com sidebar ou header
- [x] Implementar tipografia branca em negrito com contraste
- [x] Adicionar acentos geométricos em ciano e laranja
- [x] Criar componentes de card para métricas principais

## Fase 5: Frontend - Gráficos e Tabelas
- [x] Implementar tabela de produtos com ordenação e filtros
- [x] Criar gráfico de produtos mais lucrativos (top 5-10)
- [x] Implementar gráfico de margem de lucro percentual
- [x] Criar visualização de resumo de vendas (total peças, lucro acumulado)
- [x] Adicionar botão de refresh manual de dados

## Fase 6: Notificações e Relatórios
- [x] Configurar sistema de notificações por email
- [x] Implementar lógica de envio de email para vendas de alto valor
- [x] Implementar lógica de envio de email para metas de lucro diário
- [x] Criar gerador de PDF com gráficos e tabelas
- [x] Implementar armazenamento de PDFs em S3
- [x] Configurar agendamento de geração de relatórios mensais

## Fase 7: Testes e Entrega
- [ ] Testar integração completa com Bling
- [ ] Testar cálculos de lucro e margem
- [ ] Testar envio de notificações por email
- [ ] Testar geração e armazenamento de PDFs
- [ ] Validar design cinematográfico em diferentes resoluções
- [ ] Criar checkpoint final e entregar ao usuário


## Fase 8: Integração Facebook Ads
- [ ] Adicionar tabela de gastos do Facebook Ads no banco de dados
- [ ] Criar serviço de integração com Facebook Ads API
- [ ] Implementar procedure tRPC para sincronizar gastos diários
- [ ] Adicionar cálculo de ROI (Lucro / Gastos)
- [ ] Criar card de métricas de gastos no dashboard
- [ ] Implementar gráfico de Gastos vs Lucro
- [ ] Adicionar alertas de ROI baixo
- [ ] Testar integração completa com Facebook Ads

- [x] Adicionar card de Investimento (gasto total do Facebook Ads) no dashboard
- [x] Adicionar card de ROAS (Return on Ad Spend) no dashboard
- [x] Integrar métricas do Facebook Ads na página Home
- [x] Testar cards de Facebook Ads no dashboard


## Fase 9: Integração Instagram
- [x] Criar aba de Instagram no dashboard
- [x] Implementar calendário semanal de stories
- [x] Criar formulário para adicionar/editar stories
- [x] Integrar upload de fotos/vídeos
- [x] Implementar agendamento de stories via Instagram Graph API
- [x] Criar visualização de performance (views, cliques)
- [x] Testar integração completa com Instagram

## Fase 1.5: Testes e Validação OAuth
- [x] Criar teste Vitest para sincronização de produtos com OAuth
- [x] Adicionar procedure de health-check da conexão Bling
- [x] Validar refresh automático de tokens expirados
- [x] Testar tratamento de erro 401 invalid_token com retry

## Fase 10: Integração Facebook Ads API (Nova)
- [x] Adicionar Ad Account ID (365095627366047) às variáveis de ambiente
- [x] Atualizar facebook.service.ts para usar Ad Account ID específico
- [x] Criar teste de validação do Ad Account ID (5 testes passando)
- [x] Gerar e configurar novo token de acesso do Facebook
- [x] Validar token com Facebook Graph API (6 testes passando)
- [x] Testar sincronização de gastos com novo token
- [x] Dashboard pronto para sincronizar gastos do Facebook
- [ ] Sincronizar dados reais de gastos do Facebook
- [ ] Validar cálculo de ROAS com dados reais

## Fase 11: Página Dedicada de Gastos Diários Facebook Ads (Nova)
- [x] Criar página FacebookAds.tsx com layout e componentes
- [x] Implementar gráficos de gastos diários com Recharts (3 gráficos)
- [x] Adicionar tabela interativa com métricas detalhadas (CPM, CPC, CTR, ROAS)
- [x] Implementar filtros de data e período (7d, 30d, 90d)
- [x] Adicionar navegação para a página no menu
- [x] Testar página e validar dados (25+ dias de dados exibindo)


## Fase 12: Gráfico Comparativo Vendas vs Gastos Facebook Ads (Nova)
- [x] Criar procedure tRPC para buscar vendas diárias do Bling
- [x] Implementar gráfico comparativo Vendas vs Gastos (linha dupla)
- [x] Criar serviço daily-sales.service.ts com funções de agregação
- [x] Adicionar router sales com procedures dailySales e summary
- [x] Corrigir SQL para usar DATE_FORMAT com ONLY_FULL_GROUP_BY
- [x] Integrar no dashboard e página Facebook Ads
- [ ] Testar com dados reais do Bling e Facebook (aguardando sincronização de vendas)


## BUG: Gastos Totais Incorretos
- [ ] Corrigir cálculo de gastos totais - está mostrando acumulado em vez de período selecionado
- [ ] Validar filtros de período (7d, 30d, 90d) estão funcionando corretamente
- [ ] Testar com dados reais do Facebook Ads

## Fase 13: Sincronização Automática (Nova)
- [ ] Modificar sincronização para sincronizar apenas últimos 90 dias
- [ ] Implementar sincronização automática ao carregar o dashboard (Home)
- [ ] Implementar sincronização automática ao abrir página Facebook Ads
- [ ] Testar se os valores ficam corretos (R$ 6.029,61 para 30 dias)
- [ ] Validar que não há dados de períodos antigos sendo incluídos

## Fase 14: Tabela de Vendas Diárias Vinculadas (Nova)
- [x] Corrigir a tabela de vendas diárias na aba ROI
- [x] Vincular vendas diárias do Bling com gastos diários do Facebook
- [x] Exibir tabela com: Data | Vendas | Gastos Facebook | ROI
- [x] Sincronização automática de vendas diárias

## Fase 15: Sincronização em Tempo Real Facebook Ads (Nova)
- [x] Implementar date_preset=today para puxar dados de hoje
- [x] Atualizar getDailySpend para usar date_preset=today
- [x] Testar sincronização em tempo real
- [x] Validar que os dados de hoje aparecem no dashboard
- [x] Integrar com scheduler automático (5 minutos para hoje, 30 minutos para histórico)
- [ ] Testar sincronização contínua por 24 horas
- [ ] Validar que os valores se atualizam conforme novos gastos chegam

## BUG FIX: NotFoundError insertBefore
- [x] Remover nested anchor tag no botão de login
- [x] Usar Button asChild para evitar HTML inválido

## BUG FIX: NotFoundError removeChild
- [x] Corrigir chaves instáveis em listas (ROI.tsx) - usar day.date/spend.date em vez de índice
- [x] Remover sincronização duplicada - consolidar em um único useEffect
- [x] Adicionar dependências corretas ao useEffect (syncSales)

## BUG: Vendas Bling não aparecem na aba ROI
- [ ] Investigar por que vendas do Bling não são sincronizadas
- [ ] Verificar se o token do Bling está válido
- [ ] Verificar se os dados estão sendo salvos no banco de dados
- [ ] Testar sincronização manual


## CRITICAL BUG: insertBefore Error Persists in Production
- [ ] Fix NotFoundError: insertBefore in production build
- [ ] Rebuild and redeploy to fix minified code issues
- [ ] Remove all conditional rendering in tables (use separate components)
- [ ] Ensure all table rows have stable, unique keys

## BUG: Duplicate Facebook Keys
- [ ] Fix duplicate key `facebook-2026-04-02` - add index to make unique
- [ ] Token Bling expirado - user needs to reconnect

## BUG: Rate Limit 429 Too Many Requests
- [ ] Add rate limiter to prevent multiple simultaneous sync requests
- [ ] Disable sync button during sync operation
- [ ] Show cooldown timer on sync button

## BUG: Sales Values Too Small (Double Division)
- [x] Fix double division by 100 in ROI.tsx - values divided twice
- [x] Check if server returns values in cents or reais
- [x] Verify all sales display calculations

## BUG: Sales Values Still Fractionated in Production
- [ ] Rebuild and redeploy to ensure fix is applied
- [ ] Clear browser cache
- [ ] Check if there are other places dividing by 100
- [ ] Verify server response format

## FEATURE: Improve Sales Daily x ROI Chart
- [x] Enhance chart with better colors and animations
- [x] Add interactive tooltip with more details
- [x] Improve legend and axis labels
- [x] Make responsive for mobile devices
- [x] Add smooth transitions and hover effects

## Análise de Lucro Detalhada (ROI)
- [x] Adicionar campos averageDeliveryCost e taxRate na tabela settings
- [x] Criar função getDetailedProfitMetrics no backend
- [x] Criar procedure detailedProfitMetrics no tRPC
- [x] Implementar seção "Análise de Lucro Detalhada" na página ROI
- [x] Calcular Ticket Médio automaticamente (Total Vendas / Nº Pedidos)
- [x] Calcular CAC automaticamente (Gasto FB / Nº Pedidos)
- [x] Calcular Lucro Líquido Real (Faturamento - Taxas - Entrega - FB Ads)
- [x] Calcular Lucro por Venda e Margem de Lucro Real
- [x] Aplicar migração SQL para novos campos

## FEATURE: Refresh Automático do Token Bling
- [x] Implementar job de refresh automático em background (a cada 4 horas)
- [x] Adicionar retry automático quando token expirar durante requisição
- [x] Salvar refresh token no banco para persistência
- [x] Testar refresh automático

## OTIMIZAÇÃO: Auditoria e Limpeza de Código
- [x] Remover código morto e exports não utilizados
- [x] Corrigir tipos fracos (any → tipos fortes) - criado helpers.ts
- [x] Otimizar queries do banco de dados
- [x] Limpar todo.md - remover itens antigos já resolvidos
- [x] Criar DECISIONS.md com regras de negócio documentadas
- [x] Remover sync duplicado do frontend (5 min)
- [x] Remover hardcoded secrets do Facebook

## FEATURE: Análise de Concorrentes - Biblioteca de Anúncios Facebook
- [ ] Implementar busca na Biblioteca de Anúncios do Facebook (Ad Library API)
- [ ] Criar página "Concorrentes" no dashboard
- [ ] Mostrar anúncios ativos dos concorrentes
- [ ] Analisar criativos, textos e CTAs dos concorrentes
- [ ] Comparar métricas com seus próprios anúncios

## FEATURE: Análise de Concorrentes - Instagram
- [ ] Implementar busca de perfis de concorrentes no Instagram
- [ ] Mostrar métricas públicas (seguidores, engajamento)
- [ ] Analisar frequência de posts e stories
- [ ] Identificar tendências do nicho de joias

## FEATURE: Painel Central de Inteligência
- [ ] Criar dashboard unificado com todas as métricas
- [ ] Implementar alertas inteligentes (ROI baixo, estoque baixo, etc)
- [ ] Criar seção de tendências do mercado de joias
- [ ] Implementar comparativo mensal (mês atual vs mês anterior)
- [ ] Adicionar projeção de lucro baseada em tendências

## FEATURE: Módulo de Trocas (Exchanges)
- [ ] Criar tabela `exchanges` no banco de dados (id, userId, blingOrderId, date, productId, costPrice, reason)
- [ ] Criar migration SQL para adicionar tabela de trocas
- [ ] Implementar função para sincronizar trocas do Bling
- [ ] Criar helpers para calcular taxa de trocas (% em relação às vendas)
- [ ] Criar página "Trocas" com tabela de trocas detalhadas
- [ ] Implementar gráficos de trocas por produto
- [ ] Adicionar card de "Taxa de Trocas" no dashboard
- [ ] Adicionar card de "Custo Total de Trocas" no dashboard
- [ ] Integrar análise de trocas na página ROI
- [ ] Testar sincronização de trocas com dados reais do Bling

## FEATURE: Vincular Vendas Bling na Aba Trocas
- [ ] Mostrar total de vendas do período na página Trocas
- [ ] Calcular taxa de trocas com base no total de vendas real do Bling
- [ ] Exibir card "X trocas de Y vendas" para contexto visual claro
