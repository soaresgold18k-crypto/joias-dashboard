import { useEffect, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { Loader2, AlertCircle, CheckCircle } from "lucide-react";
import { trpc } from "@/lib/trpc";

export default function BlingCallback() {
  const [, navigate] = useLocation();
  const search = useSearch();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");

  const { mutate: authorize } = trpc.bling.authorize.useMutation({
    onSuccess: (result) => {
      if (result.success) {
        setStatus("success");
        setMessage(result.message);
        setTimeout(() => {
          navigate("/");
        }, 2000);
      } else {
        setStatus("error");
        setMessage(result.message);
      }
    },
    onError: (error) => {
      setStatus("error");
      setMessage(`Erro: ${error.message}`);
    },
  });

  useEffect(() => {
    const params = new URLSearchParams(search);
    const code = params.get("code");

    if (!code) {
      setStatus("error");
      setMessage("Código de autorização não encontrado. Verifique se você autorizou o acesso.");
      return;
    }

    const redirectUri = `${window.location.origin}/bling-callback`;

    authorize({
      code,
      redirectUri,
    });
  }, [search, authorize]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="max-w-md text-center space-y-6">
        {status === "loading" && (
          <>
            <Loader2 className="w-12 h-12 animate-spin mx-auto text-accent" />
            <div>
              <h1 className="text-2xl font-bold text-foreground mb-2">Autorizando Bling</h1>
              <p className="text-foreground/70">Aguarde enquanto processamos sua autorização...</p>
            </div>
          </>
        )}

        {status === "success" && (
          <>
            <CheckCircle className="w-12 h-12 text-green-500 mx-auto" />
            <div>
              <h1 className="text-2xl font-bold text-foreground mb-2">Sucesso!</h1>
              <p className="text-foreground/70">{message}</p>
              <p className="text-sm text-foreground/50 mt-4">Redirecionando para o dashboard...</p>
            </div>
          </>
        )}

        {status === "error" && (
          <>
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto" />
            <div>
              <h1 className="text-2xl font-bold text-foreground mb-2">Erro na Autorização</h1>
              <p className="text-foreground/70">{message}</p>
              <button
                onClick={() => navigate("/")}
                className="mt-6 px-6 py-2 bg-accent hover:bg-accent/90 text-accent-foreground font-bold rounded-lg transition-colors"
              >
                Voltar para Dashboard
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
