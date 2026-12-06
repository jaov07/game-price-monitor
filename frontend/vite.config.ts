import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"

// Proxy redireciona chamadas /api e /health do frontend (5173) para o backend (5000) em desenvolvimento
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
      },
      "/health": {
        target: "http://localhost:5000",
        changeOrigin: true,
      },
    },
  },
})
