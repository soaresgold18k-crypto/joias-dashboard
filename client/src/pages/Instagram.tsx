import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2, Sparkles, Plus, Edit2, Trash2, Calendar, Clock } from "lucide-react";
import { useState } from "react";

const DAYS_OF_WEEK = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];

const STORY_SCHEDULE: Record<string, Array<{ time: string; type: string; copy: string; cta: string }>> = {
  "Segunda": [
    { time: "8:00 AM", type: "Bom dia + Novo produto", copy: "Acordou? 🌅 Vem conhecer a CORRENTE ESCAMA 68cm banhada a ouro 18k. Presença que se impõe, não se explica ✨", cta: "Confira no link da bio 👆" },
    { time: "10:00 AM", type: "Educacional", copy: "Sabia que ouro 18k dura 1 ANO DE GARANTIA? 💎 Aqui na Soares Gold você tem qualidade certificada", cta: "Clica no link 👆" },
    { time: "12:30 PM", type: "Promoção + Urgência", copy: "⏰ SEGUNDA LOUCA! Corrente + Pulseira = R$ 299,90 (economize R$ 80!) Últimas 5 unidades 🔥", cta: "Chama no WhatsApp 👇 ou clica no link" },
    { time: "3:00 PM", type: "Social Proof", copy: "Clientes Soares Gold 💯 'Chegou rápido, qualidade excelente!' - João, São Paulo", cta: "Seja o próximo satisfeito! Link na bio 👆" },
    { time: "5:30 PM", type: "Lifestyle/Uso", copy: "Corrente escama: perfeita para qualquer ocasião 🎩 Trabalho, encontro, balada... você escolhe", cta: "Clica no link 👆" },
    { time: "7:00 PM", type: "Combo/Brinde", copy: "Compre HOJE e ganhe: Pulseira veneziana GRÁTIS + Caixa de presente 🎁", cta: "Aproveita! Chama no WhatsApp 👇" },
    { time: "9:00 PM", type: "Urgência Final", copy: "Últimas horas da SEGUNDA LOUCA! 🔥 Corrente + Pulseira por R$ 299,90", cta: "Compra agora! Link na bio 👆" },
    { time: "10:30 PM", type: "Teaser", copy: "Amanhã tem SURPRESA! 🎁 Anel de ouro 18k com desconto ESPECIAL. Ativa as notificações! 🔔", cta: "Ativa as notificações 🔔" },
  ],
  "Terça": [
    { time: "8:00 AM", type: "Bom dia + Destaque do dia", copy: "Bom dia! 🌅 Hoje é dia de ANEL OURO 18K! Peça que completa qualquer look 💍", cta: "Confira no link 👆" },
    { time: "10:00 AM", type: "Educacional", copy: "Diferença entre ouro 18k e 24k? 🤔 18k é mais resistente e mantém brilho por MAIS TEMPO! Saiba mais 👇", cta: "Clica no link 👆" },
    { time: "12:30 PM", type: "Promoção Relâmpago", copy: "⚡ PROMOÇÃO RELÂMPAGO (até 13h) Anel ouro 18k por R$ 149,90! Aproveita 🔥", cta: "Chama no WhatsApp 👇" },
    { time: "2:00 PM", type: "Combo Inteligente", copy: "Anel + Corrente = COMBO PERFEITO 💎 R$ 399,90 (economize R$ 100!)", cta: "Clica no link 👆" },
    { time: "4:30 PM", type: "Lifestyle", copy: "Anel que combina com TUDO! Trabalho, balada, encontro... seu estilo, sua regra 👑", cta: "Clica no link 👆" },
    { time: "6:30 PM", type: "Social Proof", copy: "Mais de 500 clientes satisfeitos! ⭐ 'Qualidade de ouro de verdade' - Marcus, RJ", cta: "Seja o próximo! Link na bio 👆" },
    { time: "8:00 PM", type: "Urgência + Brinde", copy: "Últimas 7 unidades do ANEL OURO 18K! 🔥 Compre hoje e ganhe: Pulseira veneziana + Caixa de presente", cta: "Chama no WhatsApp 👇" },
    { time: "10:00 PM", type: "Teaser", copy: "Amanhã: PULSEIRA GRUMET com desconto ESPECIAL! 🔗 Ativa as notificações 🔔", cta: "Ativa as notificações 🔔" },
  ],
  "Quarta": [
    { time: "8:00 AM", type: "Bom dia + Destaque", copy: "Bom dia! 🌅 Hoje é dia de PULSEIRA GRUMET! A peça que todo homem precisa ter 🔗", cta: "Confira no link 👆" },
    { time: "10:00 AM", type: "Educacional", copy: "Pulseira Grumet: O clássico que nunca sai de moda! ✨ Combina com tudo e dura 1 ANO DE GARANTIA", cta: "Clica no link 👆" },
    { time: "12:30 PM", type: "Promoção + Urgência", copy: "⏰ QUARTA ESPECIAL! Pulseira Grumet por R$ 129,90 (era R$ 189,90!) 🔥 Últimas 10 unidades", cta: "Chama no WhatsApp 👇" },
    { time: "2:00 PM", type: "Combo", copy: "Pulseira + Anel = LOOK COMPLETO! R$ 249,90 (economize R$ 70!)", cta: "Clica no link 👆" },
    { time: "4:30 PM", type: "Lifestyle", copy: "Pulseira Grumet: Discreta mas marcante! Perfeita para trabalho, encontro, academia 💪", cta: "Clica no link 👆" },
    { time: "6:30 PM", type: "Social Proof", copy: "Clientes Soares Gold amam! ⭐ 'Chegou em 2 dias, qualidade perfeita!' - Felipe, MG", cta: "Seja o próximo! Link na bio 👆" },
    { time: "8:00 PM", type: "Brinde + Urgência", copy: "Compre HOJE e ganhe: Anel grátis + Caixa de presente 🎁 Pulseira Grumet R$ 129,90", cta: "Chama no WhatsApp 👇" },
    { time: "10:00 PM", type: "Teaser", copy: "Amanhã: PINGENTE OURO 18K com desconto ESPECIAL! 🎯 Ativa as notificações 🔔", cta: "Ativa as notificações 🔔" },
  ],
  "Quinta": [
    { time: "8:00 AM", type: "Bom dia + Destaque", copy: "Bom dia! 🌅 Hoje é dia de PINGENTE OURO 18K! A peça que completa seu estilo 🎯", cta: "Confira no link 👆" },
    { time: "10:00 AM", type: "Educacional", copy: "Pingente ouro 18k: Símbolo de estilo e personalidade! ✨ Escolha o seu e mostre quem você é", cta: "Clica no link 👆" },
    { time: "12:30 PM", type: "Promoção Relâmpago", copy: "⚡ QUINTA RELÂMPAGO! Pingente ouro 18k por R$ 99,90! Aproveita 🔥", cta: "Chama no WhatsApp 👇" },
    { time: "2:00 PM", type: "Combo Premium", copy: "Pingente + Corrente = COMBO PREMIUM! R$ 349,90 (economize R$ 130!)", cta: "Clica no link 👆" },
    { time: "4:30 PM", type: "Lifestyle", copy: "Pingente que faz diferença! Trabalho, balada, encontro... seu estilo, sua regra 👑", cta: "Clica no link 👆" },
    { time: "6:30 PM", type: "Social Proof", copy: "Mais de 1000 clientes satisfeitos! ⭐ 'Melhor compra que fiz!' - Lucas, SP", cta: "Seja o próximo! Link na bio 👆" },
    { time: "8:00 PM", type: "Urgência + Brinde", copy: "Últimas 8 unidades do PINGENTE OURO 18K! 🔥 Compre hoje e ganhe: Pulseira + Anel grátis", cta: "Chama no WhatsApp 👇" },
    { time: "10:00 PM", type: "Teaser", copy: "Amanhã: MEGA SEXTA! Tudo com desconto ESPECIAL! 🎉 Ativa as notificações 🔔", cta: "Ativa as notificações 🔔" },
  ],
  "Sexta": [
    { time: "8:00 AM", type: "Bom dia + Mega Promoção", copy: "🎉 MEGA SEXTA CHEGOU! Tudo com DESCONTO ESPECIAL! Corrente, anel, pulseira, pingente... tudo em promoção!", cta: "Confira no link 👆" },
    { time: "10:00 AM", type: "Educacional + Promoção", copy: "Sexta é dia de INVESTIR em estilo! Ouro 18k com 1 ANO DE GARANTIA e PREÇO ESPECIAL 💎", cta: "Clica no link 👆" },
    { time: "12:30 PM", type: "Promoção Relâmpago", copy: "⚡ PROMOÇÃO RELÂMPAGO (até 13h) TUDO 30% OFF! Corrente, anel, pulseira, pingente... TUDO! 🔥", cta: "Chama no WhatsApp 👇" },
    { time: "2:00 PM", type: "Combo Mega", copy: "COMBO MEGA SEXTA: Corrente + Anel + Pulseira + Pingente = R$ 699,90 (economize R$ 300!) 💎", cta: "Clica no link 👆" },
    { time: "4:30 PM", type: "Lifestyle", copy: "Sexta é dia de se sentir poderoso! 💪 Combine nossas peças e mostre seu estilo", cta: "Clica no link 👆" },
    { time: "6:30 PM", type: "Social Proof", copy: "Clientes comprando AGORA! ⭐ 'Chegou em 24h, perfeito!' - Rafael, RJ", cta: "Seja o próximo! Link na bio 👆" },
    { time: "8:00 PM", type: "Urgência Máxima", copy: "🔥 ÚLTIMAS HORAS da MEGA SEXTA! Estoque limitado! Compre agora e ganhe: Caixa de presente + Pulseira grátis", cta: "Chama no WhatsApp 👇" },
    { time: "10:00 PM", type: "Teaser", copy: "Amanhã: SÁBADO DE ESTILO! Dicas de como combinar suas peças + PROMOÇÃO ESPECIAL 🎯", cta: "Ativa as notificações 🔔" },
  ],
  "Sábado": [
    { time: "9:00 AM", type: "Bom dia + Dica", copy: "Bom dia! 🌅 Sábado é dia de ESTILO! Como combinar corrente + anel + pulseira? Vem que eu te ensino!", cta: "Confira no link 👆" },
    { time: "11:00 AM", type: "Educacional", copy: "Dica de estilo: Ouro 18k combina com TUDO! Casual, formal, esportivo... você escolhe o seu look 💎", cta: "Clica no link 👆" },
    { time: "1:00 PM", type: "Promoção", copy: "☀️ SÁBADO ENSOLARADO! Corrente + Pulseira por R$ 279,90 (economize R$ 100!) 🔥", cta: "Chama no WhatsApp 👇" },
    { time: "3:00 PM", type: "Lifestyle", copy: "Sábado é dia de aproveitar! 🎉 Combine nossas peças e se sinta confiante", cta: "Clica no link 👆" },
    { time: "5:00 PM", type: "Social Proof", copy: "Clientes Soares Gold curtindo o fim de semana! ⭐ 'Qualidade que dura!' - Anderson, SP", cta: "Seja o próximo! Link na bio 👆" },
    { time: "7:00 PM", type: "Brinde + Promoção", copy: "Sábado especial! Compre qualquer peça e ganhe: Pulseira veneziana GRÁTIS + Caixa de presente 🎁", cta: "Chama no WhatsApp 👇" },
    { time: "9:00 PM", type: "Urgência", copy: "Fim de semana é curto! 🔥 Últimas peças disponíveis! Corrente, anel, pulseira, pingente... escolha a sua!", cta: "Chama no WhatsApp 👇" },
    { time: "11:00 PM", type: "Teaser", copy: "Amanhã: DOMINGO ESPECIAL! Tudo com desconto FINAL! 🎯 Ativa as notificações 🔔", cta: "Ativa as notificações 🔔" },
  ],
  "Domingo": [
    { time: "10:00 AM", type: "Bom dia + Última chance", copy: "Bom dia! 🌅 DOMINGO ESPECIAL! Última chance da semana para aproveitar os descontos! 🔥", cta: "Confira no link 👆" },
    { time: "12:00 PM", type: "Educacional", copy: "Domingo é dia de reflexão! 🤔 Investir em estilo é investir em você mesmo! Ouro 18k com garantia de 1 ano", cta: "Clica no link 👆" },
    { time: "2:00 PM", type: "Promoção Final", copy: "⏰ ÚLTIMA PROMOÇÃO DO DOMINGO! Tudo com desconto ESPECIAL até 18h! 🔥", cta: "Chama no WhatsApp 👇" },
    { time: "4:00 PM", type: "Combo Final", copy: "COMBO FINAL: Corrente + Anel + Pulseira = R$ 399,90 (economize R$ 150!)", cta: "Clica no link 👆" },
    { time: "6:00 PM", type: "Lifestyle", copy: "Domingo é dia de se sentir bem! 💎 Nossas peças vão com você para qualquer lugar", cta: "Clica no link 👆" },
    { time: "8:00 PM", type: "Social Proof", copy: "Semana incrível! Mais de 50 clientes satisfeitos! ⭐ Obrigado por confiar em nós!", cta: "Seja o próximo! Link na bio 👆" },
    { time: "9:30 PM", type: "Urgência Máxima", copy: "🔥 ÚLTIMAS HORAS! Promoção encerra às 23h! Corrente, anel, pulseira, pingente... tudo em promoção!", cta: "Chama no WhatsApp 👇" },
    { time: "11:00 PM", type: "Teaser + Planejamento", copy: "Obrigado pela semana incrível! 🙏 Segunda-feira tem SURPRESA ESPECIAL! 🎁 Ativa as notificações 🔔", cta: "Ativa as notificações 🔔" },
  ],
};

export default function Instagram() {
  const { user, isAuthenticated } = useAuth();
  const [selectedDay, setSelectedDay] = useState<string>("Segunda");

  const stories = STORY_SCHEDULE[selectedDay] || [];

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-foreground">Você precisa estar autenticado para acessar esta página.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-accent/20 bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Sparkles className="w-8 h-8 text-accent" />
            <h1 className="text-2xl font-bold text-foreground">Instagram Stories</h1>
          </div>
          <div className="flex items-center gap-4">
            <a href="/" className="text-sm text-foreground/70 hover:text-accent transition-colors">Dashboard</a>
            <a href="/produtos" className="text-sm text-foreground/70 hover:text-accent transition-colors">Produtos</a>
            <span className="text-sm text-foreground/70">{user?.name}</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8 space-y-8">
        {/* Info Card */}
        <div className="cinema-card">
          <div className="flex items-center gap-3 mb-2">
            <Calendar className="w-5 h-5 text-accent" />
            <h2 className="text-xl font-bold text-foreground">Calendário Semanal de Stories</h2>
          </div>
          <p className="text-sm text-foreground/60">Planejamento estratégico com 8-9 stories por dia para máxima conversão</p>
        </div>

        {/* Days Selector */}
        <div className="grid grid-cols-7 gap-2">
          {DAYS_OF_WEEK.map((day) => (
            <button
              key={`day-${day}`}
              onClick={() => setSelectedDay(day)}
              className={`py-3 px-2 rounded-lg font-bold transition-all ${
                selectedDay === day
                  ? "bg-accent text-accent-foreground cinema-glow"
                  : "bg-card/50 text-foreground/70 hover:bg-card border border-accent/20"
              }`}
            >
              {day.slice(0, 3)}
            </button>
          ))}
        </div>

        {/* Stories List */}
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-foreground">{selectedDay} - {stories.length} Stories</h3>
            <Button className="bg-accent hover:bg-accent/90 text-accent-foreground font-bold">
              <Plus className="w-4 h-4 mr-2" />
              Novo Story
            </Button>
          </div>

          {stories && stories.length > 0 ? (
            stories.map((story, index) => (
              <Card key={`story-${selectedDay}-${index}`} className="cinema-card">
                <div className="space-y-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <Clock className="w-5 h-5 text-accent flex-shrink-0" />
                      <div>
                        <p className="font-bold text-foreground text-lg">{story.time}</p>
                        <p className="text-sm text-accent">{story.type}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button className="p-2 hover:bg-accent/10 rounded-lg transition-colors">
                        <Edit2 className="w-4 h-4 text-foreground/60 hover:text-accent" />
                      </button>
                      <button className="p-2 hover:bg-red-500/10 rounded-lg transition-colors">
                        <Trash2 className="w-4 h-4 text-foreground/60 hover:text-red-500" />
                      </button>
                    </div>
                  </div>

                  <div className="bg-background/50 rounded-lg p-4 space-y-3">
                    <div>
                      <p className="text-xs text-foreground/50 uppercase font-bold mb-1">Copy</p>
                      <p className="text-foreground">{story.copy}</p>
                    </div>
                    <div>
                      <p className="text-xs text-foreground/50 uppercase font-bold mb-1">Call-to-Action</p>
                      <p className="text-accent">{story.cta}</p>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="flex-1 border-accent/30 text-foreground hover:bg-accent/10">
                      📸 Upload Foto/Vídeo
                    </Button>
                    <Button size="sm" className="flex-1 bg-accent hover:bg-accent/90 text-accent-foreground font-bold">
                      🔔 Agendar
                    </Button>
                  </div>
                </div>
              </Card>
            ))
          ) : (
            <p className="text-foreground/60 text-center py-8">Nenhum story disponível para este dia.</p>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="cinema-card">
            <div className="space-y-2">
              <p className="text-sm text-foreground/60">Total de Stories/Semana</p>
              <p className="text-3xl font-bold text-accent">64</p>
              <p className="text-xs text-foreground/50">8-9 stories por dia</p>
            </div>
          </Card>
          <Card className="cinema-card">
            <div className="space-y-2">
              <p className="text-sm text-foreground/60">Tipos de Conteúdo</p>
              <p className="text-3xl font-bold text-accent">8</p>
              <p className="text-xs text-foreground/50">Educacional, Promoção, Lifestyle, Social Proof, Combo, Urgência, Teaser, Bom dia</p>
            </div>
          </Card>
          <Card className="cinema-card">
            <div className="space-y-2">
              <p className="text-sm text-foreground/60">Conversão Esperada</p>
              <p className="text-3xl font-bold text-accent">+30%</p>
              <p className="text-xs text-foreground/50">Aumento em vendas com estratégia</p>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
