import { AIChatBox, type Message } from "@/components/AIChatBox";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { Sparkles } from "lucide-react";

export default function Chat() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Olá! Sou o assistente inteligente da Soares Gold 18k. Como posso ajudar você hoje com os dados do seu dashboard?",
    },
  ]);

  const chatMutation = trpc.ai.chat.useMutation({
    onSuccess: (response: string) => {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: response,
        },
      ]);
    },
    onError: (error: any) => {
      console.error("Erro no chat:", error);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Desculpe, ocorreu um erro ao processar sua solicitação. Por favor, tente novamente.",
        },
      ]);
    },
  });

  const handleSendMessage = (content: string) => {
    const newMessages = [...messages, { role: "user" as const, content }];
    setMessages(newMessages);
    chatMutation.mutate({ messages: newMessages });
  };

  return (
    <div className="flex flex-col h-[calc(100vh-120px)]">
      <div className="flex items-center gap-2 mb-4">
        <div className="p-2 bg-primary/10 rounded-lg">
          <Sparkles className="size-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Chat Inteligente</h1>
          <p className="text-sm text-muted-foreground">
            Analise seus dados, ROI e vendas conversando com a IA.
          </p>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        <AIChatBox
          messages={messages}
          onSendMessage={handleSendMessage}
          isLoading={chatMutation.isPending}
          height="100%"
          placeholder="Pergunte sobre seu lucro, ROI ou produtos mais vendidos..."
          suggestedPrompts={[
            "Qual foi o meu lucro no último mês?",
            "Como está o meu ROI no Facebook Ads?",
            "Quais são os 5 produtos mais vendidos?",
            "Análise de trocas e devoluções",
          ]}
        />
      </div>
    </div>
  );
}
