import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const spy = (loadEnv(mode, process.cwd(), "").VITE_SPY_URL || "https://www.spycrm.com.br").replace(/\/+$/, "");
  // Em desenvolvimento, /api vai para o SPY (em produção quem faz isso é o vercel.json).
  return { plugins: [react()], server: { port: 5180, proxy: { "/api": { target: spy, changeOrigin: true } } } };
});
