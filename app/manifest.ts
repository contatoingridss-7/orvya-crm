import type { MetadataRoute } from "next";

/**
 * Orvya como aplicativo instalável. No iPhone, o aviso com o app fechado só funciona com o Orvya adicionado
 * à Tela de Início; no Android e no computador funciona direto no navegador (instalar é opcional).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Orvya",
    short_name: "Orvya",
    description: "CRM comercial com WhatsApp, funil de vendas e gestão.",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0B0D0F",
    theme_color: "#0B0D0F",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
