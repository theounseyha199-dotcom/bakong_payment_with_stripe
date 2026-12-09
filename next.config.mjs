import { fileURLToPath } from "node:url";

const backend = process.env.BAKONG_BACKEND_URL || "http://127.0.0.1:8001";

const config = {
  ...(process.env.NEXT_STANDALONE === "1" ? { output: "standalone" } : {}),
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
  experimental: { useTypeScriptCli: false },
  async rewrites() {
    return [
      { source: "/uploads/products/:key", destination: `${backend}/uploads/products/:key` },
      { source: "/api/v1/:path*", destination: `${backend}/api/v1/:path*` },
      { source: "/api/health/bakong", destination: `${backend}/health/bakong` },
    ];
  },
};

export default config;
