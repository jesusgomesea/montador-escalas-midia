import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Envio dos POPs: arquivo de até 4 MB (o Netlify aceita cerca de 4,5 MB) mais os campos do formulário.
  experimental: { serverActions: { bodySizeLimit: "4200kb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
