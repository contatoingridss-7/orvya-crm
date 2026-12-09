"use client";

import { useCallback, useEffect, useState } from "react";
import { BellIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/toast";
import { removePushSubscription, savePushSubscription, sendTestPush } from "@/lib/push/actions";

// Aviso de mensagem nova com o Orvya fechado (Web Push). Cada pessoa ativa em cada aparelho dela.
// Estados: sem suporte | iPhone sem instalar | pode ativar | ativo | bloqueado pelo navegador.

const DISMISS_KEY = "orvya-avisos-adiado";
const DISMISS_DAYS = 3;

export type PushState = "carregando" | "sem-servidor" | "sem-suporte" | "instalar-ios" | "pronto" | "ativo" | "bloqueado";

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
const supportsPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** Estado dos avisos neste aparelho e as ações de ativar e desativar. */
export function usePush(publicKey: string | null) {
  const toast = useToast();
  const [state, setState] = useState<PushState>("carregando");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!publicKey) return setState("sem-servidor");
    if (!supportsPush()) return setState(isIos() && !isStandalone() ? "instalar-ios" : "sem-suporte");
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      if (Notification.permission === "denied") return setState("bloqueado");
      if (sub && Notification.permission === "granted") {
        // Reenvia a inscrição a cada abertura: se o navegador trocou a chave do aparelho, o servidor acompanha.
        void savePushSubscription(sub.toJSON());
        return setState("ativo");
      }
      setState("pronto");
    } catch {
      setState("sem-suporte");
    }
  }, [publicKey]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const enable = useCallback(async () => {
    if (!publicKey || busy) return;
    setBusy(true);
    try {
      // O pedido de permissão precisa vir de um toque da pessoa (regra do navegador, principalmente no iPhone).
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "bloqueado" : "pronto");
        if (permission === "denied") toast("O navegador bloqueou os avisos. Libere nas configurações do site e tente de novo.", "bad");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) }));
      const saved = await savePushSubscription(sub.toJSON());
      if (!saved.ok) {
        toast(saved.error, "bad");
        return;
      }
      setState("ativo");
      const test = await sendTestPush();
      toast(test.ok ? "Avisos ativados neste aparelho. Mandamos um aviso de teste." : "Avisos ativados neste aparelho.", "ok");
    } catch {
      toast("Não foi possível ativar os avisos neste aparelho. Tente de novo.", "bad");
    } finally {
      setBusy(false);
    }
  }, [publicKey, busy, toast]);

  const disable = useCallback(async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("pronto");
      toast("Avisos desativados neste aparelho.", "ok");
    } catch {
      toast("Não foi possível desativar agora.", "bad");
    } finally {
      setBusy(false);
    }
  }, [toast]);

  return { state, busy, enable, disable };
}

/** Faixa que convida a ativar os avisos. Some quando ativos e volta depois de 3 dias se a pessoa adiar. */
export function PushBanner({ publicKey }: { publicKey: string | null }) {
  const { state, busy, enable } = usePush(publicKey);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    try {
      const until = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
      setHidden(Date.now() < until);
    } catch {
      setHidden(false);
    }
  }, []);

  if (hidden || (state !== "pronto" && state !== "instalar-ios" && state !== "bloqueado")) return null;

  const later = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now() + DISMISS_DAYS * 86_400_000));
    } catch {
      // Sem armazenamento: some só até recarregar.
    }
    setHidden(true);
  };

  return (
    <div className="push-banner" role="status">
      <BellIcon />
      <div className="push-text">
        {state === "pronto" && (
          <>
            <b>Receba o aviso de mensagem nova mesmo com o Orvya fechado.</b>
            <span>Toque em ativar e permita os avisos. Vale só para este aparelho.</span>
          </>
        )}
        {state === "instalar-ios" && (
          <>
            <b>No iPhone, instale o Orvya para receber avisos.</b>
            <span>Abra no Safari, toque em Compartilhar, depois em &quot;Adicionar à Tela de Início&quot;. Abra o Orvya por lá e ative os avisos.</span>
          </>
        )}
        {state === "bloqueado" && (
          <>
            <b>Os avisos estão bloqueados neste navegador.</b>
            <span>Toque no cadeado ao lado do endereço, libere &quot;Notificações&quot; e recarregue a página.</span>
          </>
        )}
      </div>
      {state === "pronto" && (
        <button type="button" className="push-go" disabled={busy} onClick={() => void enable()}>
          {busy ? "Ativando…" : "Ativar avisos"}
        </button>
      )}
      <button type="button" className="push-later" onClick={later}>
        Agora não
      </button>
    </div>
  );
}

/** Linha do "Meu perfil": mostra se os avisos estão ativos neste aparelho e deixa desativar ou ativar. */
export function PushSetting({ publicKey }: { publicKey: string | null }) {
  const { state, busy, enable, disable } = usePush(publicKey);
  if (state === "carregando" || state === "sem-servidor" || state === "sem-suporte") return null;
  return (
    <div className="push-setting">
      <b>Avisos com o Orvya fechado</b>
      {state === "ativo" && (
        <>
          <span>Ativos neste aparelho.</span>
          <button type="button" className="push-later" disabled={busy} onClick={() => void disable()}>
            {busy ? "Desativando…" : "Desativar neste aparelho"}
          </button>
        </>
      )}
      {state === "pronto" && (
        <>
          <span>Desativados neste aparelho.</span>
          <button type="button" className="push-go" disabled={busy} onClick={() => void enable()}>
            {busy ? "Ativando…" : "Ativar avisos"}
          </button>
        </>
      )}
      {state === "bloqueado" && <span>Bloqueados pelo navegador. Libere em Notificações, ao lado do endereço.</span>}
      {state === "instalar-ios" && <span>No iPhone, adicione o Orvya à Tela de Início e abra por lá para ativar.</span>}
    </div>
  );
}
