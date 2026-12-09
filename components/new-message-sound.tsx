"use client";

import { useEffect, useSyncExternalStore } from "react";
import { BellIcon, BellOffIcon } from "@/components/ui/icons";
import { createClient } from "@/lib/supabase/client";

// Sinal sonoro de mensagem nova do cliente (WhatsApp, Instagram e Messenger), em qualquer tela da empresa.
// O som é gerado no próprio navegador (três toques), sem arquivo de áudio. Cada pessoa ouve só o que o banco
// deixa ela ver (RLS): a vendedora, as conversas dela; gestor e administrador, as da empresa.
//
// Três camadas, para o aviso não depender de uma só coisa:
//   1. Tempo real (Realtime): toca na hora.
//   2. Consulta a cada 12 s (e ao voltar para a aba): pega o que o tempo real tenha perdido (conexão caída, aba parada).
//   3. Se o navegador bloquear o áudio, aparece um aviso para tocar uma vez; com a aba escondida, o título mostra "(n)".
// Preferência (ligado/silenciado) por aparelho, em localStorage.

const SOUND_KEY = "orvya-som";
const POLL_MS = 12_000;
const listeners = new Set<() => void>();

const soundOn = () => {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
};

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === SOUND_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function setSoundOn(on: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    // Sem armazenamento (aba anônima): vale só até recarregar.
  }
  listeners.forEach((l) => l());
}

// ---------------------------------------------------------------------
// Estado do áudio (para o sino e o aviso na tela)
// ---------------------------------------------------------------------
type Status = { audio: "ok" | "locked"; missed: boolean };
const SERVER_STATUS: Status = { audio: "locked", missed: false };
let status: Status = SERVER_STATUS;
const statusListeners = new Set<() => void>();

function setStatus(patch: Partial<Status>) {
  const next = { ...status, ...patch };
  if (next.audio === status.audio && next.missed === status.missed) return;
  status = next;
  statusListeners.forEach((l) => l());
}

function subscribeStatus(onChange: () => void) {
  statusListeners.add(onChange);
  return () => {
    statusListeners.delete(onChange);
  };
}

const getStatus = () => status;
const getServerStatus = () => SERVER_STATUS;

// ---------------------------------------------------------------------
// Som
// ---------------------------------------------------------------------
let audioCtx: AudioContext | null = null;

function context(): AudioContext | null {
  if (!audioCtx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  return audioCtx;
}

const running = () => audioCtx?.state === "running";

/** O resume() fica pendente para sempre quando o navegador ainda não deixa; por isso o limite de tempo. */
function resumeSoon(c: AudioContext): Promise<void> {
  return Promise.race([c.resume().then(() => undefined), new Promise<void>((done) => setTimeout(done, 800))]);
}

/**
 * Navegadores só liberam áudio depois de um toque, clique ou tecla da pessoa. No iPhone vale só toque ou clique
 * completos, e um som vazio tocado dentro do gesto libera de vez. Devolve se o áudio ficou liberado.
 */
async function unlockAudio(): Promise<boolean> {
  const c = context();
  if (!c) return false;
  try {
    if (!running()) await resumeSoon(c);
    if (running()) {
      const src = c.createBufferSource();
      src.buffer = c.createBuffer(1, 1, 22050);
      src.connect(c.destination);
      src.start(0);
    }
  } catch {
    // Ainda bloqueado: tenta de novo no próximo toque.
  }
  const ok = running();
  setStatus(ok ? { audio: "ok", missed: false } : { audio: "locked" });
  return ok;
}

function tone(c: AudioContext, freq: number, start: number, duration: number, volume: number) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "triangle";
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(c.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** Três toques ascendentes (cerca de 0,9 s), mais fortes que o primeiro sinal. Devolve false se o navegador ainda bloqueia o áudio. */
async function playMessageSound(): Promise<boolean> {
  const c = context();
  if (!c) return false;
  if (!running()) await resumeSoon(c).catch(() => undefined);
  if (!running()) return false;
  const t = c.currentTime;
  tone(c, 784, t, 0.2, 0.32);
  tone(c, 988, t + 0.17, 0.2, 0.32);
  tone(c, 1319, t + 0.34, 0.55, 0.3);
  setStatus({ audio: "ok", missed: false });
  return true;
}

// ---------------------------------------------------------------------
// Título da aba: "(2) Nova mensagem" enquanto a aba está escondida
// ---------------------------------------------------------------------
let hiddenCount = 0;
const TITLE_PREFIX = /^\(\d+\)\s/;

function markTitle() {
  if (typeof document === "undefined" || !document.hidden) return;
  hiddenCount += 1;
  document.title = `(${hiddenCount}) ${document.title.replace(TITLE_PREFIX, "")}`;
}

function clearTitle() {
  hiddenCount = 0;
  if (typeof document !== "undefined") document.title = document.title.replace(TITLE_PREFIX, "");
}

// ---------------------------------------------------------------------
// Componentes
// ---------------------------------------------------------------------
type InboundRow = { id: string; created_at: string };

/** Escuta as mensagens recebidas da empresa e toca o sinal. Fica no layout da empresa (vale para todas as telas). */
export function NewMessageSound({ companyId }: { companyId: string }) {
  const on = useSyncExternalStore(subscribe, soundOn, () => false);
  const st = useSyncExternalStore(subscribeStatus, getStatus, getServerStatus);

  useEffect(() => {
    const unlockEvents = ["pointerdown", "pointerup", "touchend", "click", "keydown"] as const;
    function offUnlock() {
      unlockEvents.forEach((e) => window.removeEventListener(e, unlock, true));
    }
    function unlock() {
      void unlockAudio().then((ok) => {
        if (ok) offUnlock();
      });
    }
    unlockEvents.forEach((e) => window.addEventListener(e, unlock, true));

    const supabase = createClient();
    const seen = new Set<string>();
    let cursor = Date.now();
    let lastSound = 0;
    let polling = false;
    let stopped = false;

    const remember = (id: string) => {
      seen.add(id);
      if (seen.size > 300) {
        const oldest = seen.values().next().value;
        if (oldest) seen.delete(oldest);
      }
    };

    // Uma ou várias mensagens novas de uma vez (áudio + texto, por exemplo) tocam um sinal só.
    const alertNew = (ids: string[]) => {
      const fresh = ids.filter((id) => !seen.has(id));
      fresh.forEach(remember);
      if (!fresh.length || !soundOn()) return;
      const now = Date.now();
      if (now - lastSound < 1200) return;
      lastSound = now;
      markTitle();
      void playMessageSound().then((ok) => {
        if (!ok) setStatus({ audio: "locked", missed: true });
      });
    };

    const poll = async () => {
      if (polling || stopped) return;
      polling = true;
      try {
        // Volta 30 s do último visto: uma mensagem gravada atrasada não escapa. O que já tocou fica em "seen".
        const { data, error } = await supabase
          .from("messages")
          .select("id, created_at")
          .eq("company_id", companyId)
          .eq("direction", "in")
          .gt("created_at", new Date(cursor - 30_000).toISOString())
          .order("created_at", { ascending: false })
          .limit(50)
          .returns<InboundRow[]>();
        if (error || !data || stopped) return;
        if (data[0]) cursor = Math.max(cursor, Date.parse(data[0].created_at));
        alertNew(data.map((r) => r.id));
      } finally {
        polling = false;
      }
    };

    // Ponto de partida: o que já existe ao abrir a tela não toca.
    let timer: ReturnType<typeof setInterval> | undefined;
    void supabase
      .from("messages")
      .select("id, created_at")
      .eq("company_id", companyId)
      .eq("direction", "in")
      .order("created_at", { ascending: false })
      .limit(50)
      .returns<InboundRow[]>()
      .then(({ data }) => {
        if (stopped) return;
        for (const r of data ?? []) remember(r.id);
        if (data?.[0]) cursor = Math.max(cursor, Date.parse(data[0].created_at));
      })
      .then(
        () => {
          if (!stopped) timer = setInterval(() => void poll(), POLL_MS);
        },
        () => {
          if (!stopped) timer = setInterval(() => void poll(), POLL_MS);
        },
      );

    const channel = supabase
      .channel(`som-${companyId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `company_id=eq.${companyId}` }, (payload) => {
        const row = payload.new as { id?: string; direction?: string; created_at?: string };
        if (row.direction !== "in" || !row.id) return;
        const at = row.created_at ? Date.parse(row.created_at) : NaN;
        if (Number.isFinite(at)) cursor = Math.max(cursor, at);
        alertNew([row.id]);
      })
      .subscribe((s) => {
        if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") console.info("[Orvya] Sinal sonoro: tempo real indisponível, usando a consulta periódica.", s);
      });

    const onVisible = () => {
      if (document.hidden) return;
      clearTitle();
      void poll();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    window.addEventListener("online", onVisible);

    return () => {
      stopped = true;
      if (timer) clearInterval(timer);
      offUnlock();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("online", onVisible);
      void supabase.removeChannel(channel);
    };
  }, [companyId]);

  // Chegou mensagem e o navegador não deixou tocar: um toque aqui libera o som.
  if (!on || st.audio === "ok" || !st.missed) return null;
  return (
    <button
      type="button"
      className="sound-prompt"
      onClick={() => {
        void unlockAudio().then((ok) => {
          if (ok) void playMessageSound();
        });
      }}
    >
      <BellIcon />
      <span>Chegou mensagem nova e o navegador bloqueou o som. Toque aqui para ligar.</span>
    </button>
  );
}

/** Botão do topo: liga ou silencia o sinal. Ao ligar, toca uma amostra (serve de teste do som). */
export function SoundToggle() {
  // No servidor não sabemos a preferência; o ícone aparece depois de montar.
  const on = useSyncExternalStore<boolean | null>(subscribe, soundOn, () => null);
  const st = useSyncExternalStore(subscribeStatus, getStatus, getServerStatus);
  const blocked = !!on && st.audio === "locked" && st.missed;
  const label = on ? "Silenciar o sinal de mensagem nova" : "Ligar o sinal de mensagem nova";
  const title = !on
    ? "Sinal de mensagem: silenciado"
    : blocked
      ? "Sinal ligado, mas o navegador bloqueou o som. Toque em qualquer lugar da página para liberar."
      : "Sinal de mensagem: ligado. Para testar o som, silencie e ligue de novo.";

  return (
    <button
      type="button"
      className="icon-btn"
      data-sound={blocked ? "locked" : undefined}
      onClick={() => {
        const next = !on;
        setSoundOn(next);
        if (next) {
          void unlockAudio().then((ok) => {
            if (ok) void playMessageSound();
          });
        }
      }}
      aria-label={label}
      title={title}
    >
      {on === null ? null : on ? <BellIcon /> : <BellOffIcon />}
    </button>
  );
}
