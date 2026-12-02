"use client";

import { useEffect, useSyncExternalStore } from "react";
import { BellIcon, BellOffIcon } from "@/components/ui/icons";
import { createClient } from "@/lib/supabase/client";

// Sinal sonoro de mensagem nova do cliente (WhatsApp, Instagram e Messenger), em qualquer tela da empresa.
// O som é gerado no próprio navegador (dois toques curtos), sem arquivo de áudio.
// Preferência (ligado/silenciado) por aparelho, em localStorage.

const SOUND_KEY = "orvya-som";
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

/** Navegadores só liberam áudio depois de um toque ou clique da pessoa na página. */
function unlockAudio() {
  const c = context();
  if (c && c.state === "suspended") void c.resume();
}

function tone(c: AudioContext, freq: number, start: number, duration: number, volume: number) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(c.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** Dois toques curtos, o segundo mais agudo. Não toca se o navegador ainda bloqueia o áudio. */
function playMessageSound() {
  const c = context();
  if (!c || c.state !== "running") return;
  const t = c.currentTime;
  tone(c, 784, t, 0.13, 0.17);
  tone(c, 1175, t + 0.11, 0.22, 0.15);
}

// ---------------------------------------------------------------------
// Componentes
// ---------------------------------------------------------------------

/** Escuta as mensagens recebidas da empresa e toca o sinal. Fica no layout da empresa (vale para todas as telas). */
export function NewMessageSound({ companyId }: { companyId: string }) {
  useEffect(() => {
    const unlock = () => {
      unlockAudio();
      if (audioCtx?.state === "running") {
        window.removeEventListener("pointerdown", unlock);
        window.removeEventListener("keydown", unlock);
      }
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);

    const supabase = createClient();
    let last = 0;
    const channel = supabase
      .channel(`som-${companyId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `company_id=eq.${companyId}` }, (payload) => {
        const row = payload.new as { direction?: string };
        if (row.direction !== "in" || !soundOn()) return;
        // Várias mensagens de uma vez (áudio + texto, por exemplo) tocam um sinal só.
        const now = Date.now();
        if (now - last < 1200) return;
        last = now;
        playMessageSound();
      })
      .subscribe();

    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      void supabase.removeChannel(channel);
    };
  }, [companyId]);

  return null;
}

/** Botão do topo: liga ou silencia o sinal. Ao ligar, toca uma amostra. */
export function SoundToggle() {
  // No servidor não sabemos a preferência; o ícone aparece depois de montar.
  const on = useSyncExternalStore<boolean | null>(subscribe, soundOn, () => null);
  const label = on ? "Silenciar o sinal de mensagem nova" : "Ligar o sinal de mensagem nova";

  return (
    <button
      type="button"
      className="icon-btn"
      onClick={() => {
        const next = !on;
        setSoundOn(next);
        if (next) {
          unlockAudio();
          playMessageSound();
        }
      }}
      aria-label={label}
      title={on ? "Sinal de mensagem: ligado" : "Sinal de mensagem: silenciado"}
    >
      {on === null ? null : on ? <BellIcon /> : <BellOffIcon />}
    </button>
  );
}
