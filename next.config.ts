import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Conversor de áudio (mensagem de voz): binário fora do bundle, incluído só na rota que converte.
  serverExternalPackages: ["ffmpeg-static"],
  outputFileTracingIncludes: { "/api/audio/voz": ["./node_modules/ffmpeg-static/ffmpeg"] },
  async headers() {
    // O service worker dos avisos nunca fica em cache: uma versão nova vale na hora.
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
  experimental: {
    // Importação do catálogo envia centenas de produtos de uma vez.
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
