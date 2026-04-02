# 💎 Dashboard de Lucro - Joias

Um dashboard completo e inteligente para gerenciar vendas, custos e ROI de campanhas de Facebook Ads para negócios de joias.

**Live Demo:** [joiasdash-jfjkfsd7.manus.space](https://joiasdash-jfjkfsd7.manus.space)

---

## 🎯 Visão Geral

O **Dashboard de Lucro** é uma aplicação web moderna que integra dados do **Bling** (ERP) e **Facebook Ads** para fornecer análises em tempo real sobre:

- 💰 **Vendas Diárias**: Sincronização automática de pedidos do Bling
- 📊 **Gastos em Publicidade**: Métricas completas do Facebook Ads
- 📈 **ROI em Tempo Real**: Cálculo automático de retorno sobre investimento
- 🎨 **Interface Intuitiva**: Dashboard moderno com gráficos e tabelas

---

## ✨ Funcionalidades Principais

### 📱 Dashboard Principal
- **Resumo Executivo**: Total de vendas, gastos, lucro e ROAS
- **Sincronização Automática**: Atualização a cada 5 minutos
- **Período Flexível**: Filtre por Hoje, Esta Semana, Este Mês, Mês Passado

### 💳 Integração Bling
- Sincronização de todos os pedidos e vendas
- Suporte a múltiplos produtos
- Histórico completo de transações
- Autorização OAuth segura

### 📢 Integração Facebook Ads
- Gastos diários de campanhas
- Impressões, cliques e CPM
- Histórico de 25+ dias
- Sincronização automática

### 📊 Análise ROI
- **Tabela de Vendas Diárias**: Vendas vs Gastos vs Lucro vs ROI
- **Vendas Individuais**: Detalhamento de cada pedido
- **Gastos Diários**: Métricas completas de Facebook Ads
- **Gráfico de Tendência**: Visualização de vendas vs ROI
- **Análise Comparativa**: Proporção, CAC, Margem de Lucro

---

## 🛠️ Stack Tecnológico

### Frontend
- **React 19** - UI framework
- **Tailwind CSS 4** - Styling
- **tRPC** - Type-safe API calls
- **Recharts** - Data visualization
- **shadcn/ui** - Component library

### Backend
- **Express.js** - Web server
- **tRPC** - RPC framework
- **Drizzle ORM** - Database layer
- **MySQL/TiDB** - Database

### Integrações
- **Manus OAuth** - Autenticação
- **Bling API** - ERP integration
- **Facebook Graph API** - Ads data

---

## 🚀 Como Começar

### Pré-requisitos
- Node.js 22+
- pnpm
- Credenciais Bling (API Key + Client Secret)
- Credenciais Facebook Ads (Account ID + Token)

### Instalação

```bash
# Clone o repositório
git clone https://github.com/evveame-creator/joias-dashboard.git
cd joias-dashboard

# Instale as dependências
pnpm install

# Configure as variáveis de ambiente
cp .env.example .env
# Edite .env com suas credenciais

# Execute as migrações do banco de dados
pnpm drizzle-kit generate
pnpm drizzle-kit migrate

# Inicie o servidor de desenvolvimento
pnpm dev
```

### Variáveis de Ambiente Necessárias

```env
# Banco de Dados
DATABASE_URL=mysql://user:password@localhost:3306/joias_dashboard

# Manus OAuth
VITE_APP_ID=seu_app_id
OAUTH_SERVER_URL=https://api.manus.im
VITE_OAUTH_PORTAL_URL=https://oauth.manus.im

# Bling
BLING_API_KEY=sua_api_key
BLING_CLIENT_SECRET=seu_client_secret

# Facebook Ads
FACEBOOK_AD_ACCOUNT_ID=seu_account_id
FACEBOOK_CLIENT_TOKEN=seu_token
FACEBOOK_PIXEL_ID=seu_pixel_id

# JWT
JWT_SECRET=sua_chave_secreta_jwt
```

---

## 📁 Estrutura do Projeto

```
joias-dashboard/
├── client/                 # Frontend React
│   ├── src/
│   │   ├── pages/         # Páginas (Home, ROI, etc)
│   │   ├── components/    # Componentes reutilizáveis
│   │   ├── contexts/      # React contexts
│   │   ├── lib/           # Utilitários
│   │   └── App.tsx        # Roteamento
│   └── public/            # Assets estáticos
├── server/                # Backend Express
│   ├── routers.ts         # Definição de procedures tRPC
│   ├── db.ts              # Query helpers
│   └── _core/             # Infraestrutura (OAuth, LLM, etc)
├── drizzle/               # Schema do banco de dados
├── shared/                # Tipos compartilhados
└── package.json
```

---

## 🔄 Fluxo de Dados

```
┌─────────────────┐
│   Bling API     │
│  (Vendas/ERP)   │
└────────┬────────┘
         │
         ▼
┌─────────────────────────┐
│   Backend (Express)     │
│  - Sincronização        │
│  - Cálculos de ROI      │
│  - Autenticação         │
└────────┬────────────────┘
         │
         ▼
┌─────────────────────────┐
│   Frontend (React)      │
│  - Dashboard            │
│  - Gráficos             │
│  - Tabelas              │
└────────┬────────────────┘
         │
         ▼
┌─────────────────┐
│   Usuário       │
│   (Você!)       │
└─────────────────┘

┌──────────────────────┐
│ Facebook Ads API     │
│ (Gastos/Métricas)    │
└────────┬─────────────┘
         │
         ▼
    [Backend]
```

---

## 🔧 Desenvolvimento

### Adicionar Nova Funcionalidade

1. **Atualizar Schema** (`drizzle/schema.ts`)
   ```bash
   pnpm drizzle-kit generate
   ```

2. **Criar Query Helper** (`server/db.ts`)
   ```typescript
   export async function getMyData() {
     return db.select().from(myTable);
   }
   ```

3. **Adicionar Procedure** (`server/routers.ts`)
   ```typescript
   myRouter: publicProcedure
     .query(async () => {
       return await getMyData();
     }),
   ```

4. **Usar no Frontend** (`client/src/pages/*.tsx`)
   ```typescript
   const { data } = trpc.myRouter.useQuery();
   ```

5. **Testar** (`server/*.test.ts`)
   ```bash
   pnpm test
   ```

### Sincronização de Dados

A sincronização acontece automaticamente a cada 5 minutos via `SyncProvider`:

- **Bling**: Busca vendas do mês atual
- **Facebook Ads**: Busca gastos dos últimos 25 dias
- **Cálculos**: ROI, ROAS, Margem de Lucro

---

## 📊 Métricas Principais

| Métrica | Descrição | Fórmula |
|---------|-----------|---------|
| **ROI** | Retorno sobre Investimento | `(Vendas - Gastos) / Gastos * 100` |
| **ROAS** | Retorno sobre Gasto em Ads | `Vendas / Gastos` |
| **CAC** | Custo de Aquisição | `Gastos / Número de Vendas` |
| **Margem** | Percentual de Lucro | `Lucro / Vendas * 100` |

---

## 🐛 Troubleshooting

### Erro: "NotFoundError: insertBefore"
**Causa**: Chaves duplicadas em listas React
**Solução**: Usar chaves únicas e estáveis (não índices)

### Erro: "Falha ao sincronizar Bling"
**Causa**: Credenciais inválidas ou API indisponível
**Solução**: Verificar `BLING_API_KEY` e `BLING_CLIENT_SECRET`

### Erro: "Repositório não encontrado"
**Causa**: Credenciais do GitHub inválidas
**Solução**: Gerar novo token em https://github.com/settings/tokens

---

## 📝 Logs e Monitoramento

Os logs estão disponíveis em `.manus-logs/`:

```bash
# Ver logs do servidor
tail -f .manus-logs/devserver.log

# Ver logs do navegador
tail -f .manus-logs/browserConsole.log

# Ver requisições de rede
tail -f .manus-logs/networkRequests.log
```

---

## 🔐 Segurança

- ✅ Autenticação OAuth via Manus
- ✅ Variáveis de ambiente para credenciais
- ✅ JWT para sessões
- ✅ HTTPS em produção
- ✅ Validação de entrada em todas as APIs

---

## 📈 Performance

- **Sincronização**: 5 minutos (configurável)
- **Cache**: Invalidação automática após sincronização
- **Gráficos**: Renderização otimizada com Recharts
- **Tabelas**: Paginação e virtualization para grandes datasets

---

## 🤝 Contribuindo

1. Faça um fork do repositório
2. Crie uma branch para sua feature (`git checkout -b feature/AmazingFeature`)
3. Commit suas mudanças (`git commit -m 'Add some AmazingFeature'`)
4. Push para a branch (`git push origin feature/AmazingFeature`)
5. Abra um Pull Request

---

## 📄 Licença

Este projeto está sob a licença MIT. Veja o arquivo `LICENSE` para mais detalhes.

---

## 📞 Suporte

- 📧 Email: suporte@joiasdash.com
- 💬 Discord: [Comunidade Joias Dashboard]
- 📚 Documentação: [Wiki do Projeto]
- 🐛 Issues: [GitHub Issues]

---

## 🎉 Agradecimentos

Desenvolvido com ❤️ usando:
- **Manus** - Plataforma de desenvolvimento
- **React** - UI framework
- **Tailwind CSS** - Styling
- **tRPC** - Type-safe APIs
- **Bling** - ERP integration
- **Facebook** - Ads API

---

**Versão**: 1.0.0  
**Última Atualização**: Abril 2026  
**Status**: ✅ Produção
