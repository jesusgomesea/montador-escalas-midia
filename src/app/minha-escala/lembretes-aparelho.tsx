"use client";
// Liga e desliga os lembretes neste aparelho (notificações do navegador).
import { useEffect, useState, useTransition } from "react";
import { Secao } from "../secao";
import { chaveLembretes, desligarLembretes, ligarLembretes, testarLembrete } from "./actions";

type Estado = "vendo" | "sem-suporte" | "bloqueado" | "desligado" | "ligado";

const paraBytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function situacao(): Promise<Estado> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "sem-suporte";
  if (Notification.permission === "denied") return "bloqueado";
  const inscricao = await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription();
  return inscricao && Notification.permission === "granted" ? "ligado" : "desligado";
}

export function LembretesAparelho() {
  const [estado, setEstado] = useState<Estado>("vendo");
  const [msg, setMsg] = useState("");
  const [pendente, iniciar] = useTransition();
  useEffect(() => {
    situacao().then(setEstado, () => setEstado("sem-suporte"));
  }, []);

  const ligar = () =>
    iniciar(async () => {
      setMsg("");
      try {
        if ((await Notification.requestPermission()) !== "granted") return setEstado(await situacao());
        await navigator.serviceWorker.register("/sw.js");
        const reg = await navigator.serviceWorker.ready;
        const antiga = await reg.pushManager.getSubscription();
        const nova = antiga ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: paraBytes(await chaveLembretes()) }));
        const r = await ligarLembretes(JSON.parse(JSON.stringify(nova)));
        if (!r.ok) {
          await nova.unsubscribe();
          setMsg(r.erro);
        }
        setEstado(await situacao());
      } catch {
        setMsg("Não deu para ligar neste navegador. Tente de novo ou use o Chrome.");
      }
    });
  const desligar = () =>
    iniciar(async () => {
      setMsg("");
      const inscricao = await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription();
      if (inscricao) {
        await desligarLembretes(inscricao.endpoint);
        await inscricao.unsubscribe();
      }
      setEstado("desligado");
    });
  const testar = () =>
    iniciar(async () => {
      const r = await testarLembrete();
      setMsg(r.ok ? "Enviado. A notificação deve aparecer em instantes." : r.erro);
    });

  return (
    <Secao titulo="Lembretes neste aparelho" apoio="Uma notificação às 9h na véspera de servir, e até 3 dias antes se você ainda não confirmou que viu.">
      {estado === "desligado" && (
        <button className="botao-secundario" disabled={pendente} onClick={ligar}>
          {pendente ? "Ligando…" : "Ligar lembretes"}
        </button>
      )}
      {estado === "ligado" && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <p className="font-semibold">✓ Lembretes ligados</p>
          <button className="botao-texto" disabled={pendente} onClick={testar}>
            Mandar um teste
          </button>
          <button className="botao-texto" disabled={pendente} onClick={desligar}>
            Desligar
          </button>
        </div>
      )}
      {estado === "bloqueado" && <p className="apoio">As notificações estão bloqueadas para este site. Libere nas configurações do navegador e volte aqui.</p>}
      {estado === "sem-suporte" && (
        <p className="apoio">Este navegador não recebe notificações. No iPhone, primeiro adicione o portal à tela de início e abra por lá.</p>
      )}
      <p role="status" className={msg ? "apoio mt-3" : ""}>
        {msg}
      </p>
    </Secao>
  );
}
