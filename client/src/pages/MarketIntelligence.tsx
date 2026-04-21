import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Brain, TrendingUp, Target, Lightbulb, DollarSign } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { AIChatBox } from '@/components/AIChatBox';

type ResearchCategory = 'market_trends' | 'competitor_analysis' | 'content_ideas' | 'pricing_strategy' | 'customer_insights';

interface ResearchResult {
  query: string;
  category: ResearchCategory;
  response: string;
  timestamp: Date;
}

const CATEGORY_CONFIG = {
  market_trends: {
    label: 'Tendências de Mercado',
    description: 'Analise tendências e oportunidades no setor de joias banhadas a ouro',
    color: 'text-blue-500',
  },
  competitor_analysis: {
    label: 'Análise de Concorrentes',
    description: 'Pesquise estratégias e posicionamento de concorrentes',
    color: 'text-red-500',
  },
  content_ideas: {
    label: 'Ideias de Conteúdo',
    description: 'Gere ideias de conteúdo para quebra de objeções e conversão',
    color: 'text-yellow-500',
  },
  pricing_strategy: {
    label: 'Estratégia de Preço',
    description: 'Recomendações de precificação baseadas em mercado',
    color: 'text-green-500',
  },
  customer_insights: {
    label: 'Insights do Cliente',
    description: 'Entenda comportamento e motivações do público-alvo',
    color: 'text-purple-500',
  },
};

export default function MarketIntelligence() {
  const [selectedCategory, setSelectedCategory] = useState<ResearchCategory>('market_trends');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ResearchResult[]>([]);
  const [showChat, setShowChat] = useState(false);

  const researchMutation = trpc.marketIntelligence.research.useMutation({
    onSuccess: (data) => {
      setResults([data as ResearchResult, ...results]);
      setQuery('');
    },
    onError: (error) => {
      console.error('Research error:', error);
    },
  });

  const objectionContentMutation = trpc.marketIntelligence.objectionBreakingContent.useMutation({
    onSuccess: (data) => {
      const result: ResearchResult = {
        query: 'Ideias de Quebra de Objeção (Durabilidade)',
        category: 'content_ideas',
        response: data.content,
        timestamp: new Date(),
      };
      setResults([result, ...results]);
    },
  });

  const pricingMutation = trpc.marketIntelligence.pricingRecommendations.useMutation({
    onSuccess: (data) => {
      const result: ResearchResult = {
        query: 'Recomendações de Precificação 2026',
        category: 'pricing_strategy',
        response: data.recommendations,
        timestamp: new Date(),
      };
      setResults([result, ...results]);
    },
  });

  const handleResearch = () => {
    if (!query.trim()) return;
    researchMutation.mutate({ query, category: selectedCategory });
  };

  const handleQuickAction = (action: 'objection' | 'pricing') => {
    if (action === 'objection') {
      objectionContentMutation.mutate();
    } else if (action === 'pricing') {
      pricingMutation.mutate();
    }
  };

  const isLoading = researchMutation.isPending || objectionContentMutation.isPending || pricingMutation.isPending;

  const config = CATEGORY_CONFIG[selectedCategory];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground mb-2">Inteligência de Mercado</h1>
        <p className="text-foreground/60">Pesquise tendências, analise concorrentes e gere insights com Perplexity AI</p>
      </div>

      {/* Seletor de Categoria */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
        {(Object.entries(CATEGORY_CONFIG) as Array<[ResearchCategory, typeof CATEGORY_CONFIG[ResearchCategory]]>).map(([key, cfg]) => (
          <button
            key={key}
            onClick={() => setSelectedCategory(key)}
            className={`p-4 rounded-lg border-2 transition-all ${
              selectedCategory === key
                ? 'border-primary bg-primary/10'
                : 'border-border hover:border-primary/50'
            }`}
          >
            <p className="text-sm font-medium text-foreground">{cfg.label}</p>
          </button>
        ))}
      </div>

      {/* Painel de Pesquisa */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>{config.label}</CardTitle>
            <p className="text-sm text-foreground/60 mt-1">{config.description}</p>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Digite sua pergunta sobre ${config.label.toLowerCase()}...`}
            className="min-h-24"
          />
          <div className="flex gap-2">
            <Button
              onClick={handleResearch}
              disabled={!query.trim() || isLoading}
              className="flex-1"
            >
              {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Pesquisar
            </Button>
          </div>

          {/* Ações Rápidas */}
          {selectedCategory === 'content_ideas' && (
            <Button
              onClick={() => handleQuickAction('objection')}
              variant="outline"
              className="w-full"
              disabled={isLoading}
            >
              {objectionContentMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Gerar Ideias de Quebra de Objeção
            </Button>
          )}

          {selectedCategory === 'pricing_strategy' && (
            <Button
              onClick={() => handleQuickAction('pricing')}
              variant="outline"
              className="w-full"
              disabled={isLoading}
            >
              {pricingMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Gerar Recomendações de Preço
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Resultados */}
      <div className="space-y-4">
        {results.length > 0 && (
          <h2 className="text-xl font-semibold text-foreground">Pesquisas Recentes</h2>
        )}
        {results.map((result, index) => (
          <Card key={index} className="overflow-hidden">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-base">{result.query}</CardTitle>
                  <p className="text-xs text-foreground/50 mt-1">
                    {new Date(result.timestamp).toLocaleString('pt-BR')}
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="whitespace-pre-wrap text-sm text-foreground/80 leading-relaxed">
                {result.response}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Botão de Chat */}
      {results.length > 0 && (
        <Button
          onClick={() => setShowChat(!showChat)}
          variant="outline"
          className="w-full"
        >
          {showChat ? 'Fechar Chat' : 'Aprofundar com Chat'}
        </Button>
      )}

      {/* Chat para Aprofundamento */}
      {showChat && results.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Chat de Aprofundamento</CardTitle>
            <p className="text-sm text-foreground/60 mt-2">
              Faça perguntas adicionais sobre a pesquisa realizada
            </p>
          </CardHeader>
          <CardContent>
            <AIChatBox
              messages={[]}
              onSendMessage={(content) => {
                console.log('Chat message:', content);
              }}
              placeholder="Faça uma pergunta sobre os resultados..."
              height="400px"
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
