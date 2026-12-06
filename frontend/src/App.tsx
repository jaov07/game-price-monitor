import { useEffect, useState } from "react"
import { Route, Routes } from "react-router-dom"

type ApiHealthState =
  | { status: "loading" }
  | { status: "ok"; message: string }
  | { status: "error"; message: string }

function InitialStatusPage() {
  const [health, setHealth] = useState<ApiHealthState>({ status: "loading" })

  useEffect(() => {
    const controller = new AbortController()

    async function checkBackendHealth() {
      try {
        const response = await fetch("/health", { signal: controller.signal })

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }

        const payload = (await response.json()) as {
          status: string
          message: string
        }

        setHealth({
          status: "ok",
          message: payload.message || "API conectada",
        })
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return
        }

        setHealth({
          status: "error",
          message: "Não foi possível conectar ao backend",
        })
      }
    }

    void checkBackendHealth()

    return () => controller.abort()
  }, [])

  return (
    <main className="container">
      <section className="status-card">
        <h1>GamePrice Monitor</h1>
        <p style={{ color: "var(--text-secondary)" }}>
          Plataforma de monitoramento e histórico de preços de jogos para PC.
        </p>

        {health.status === "loading" && (
          <span className="status-badge status-badge--loading">
            Verificando conexão com a API...
          </span>
        )}

        {health.status === "ok" && (
          <span className="status-badge status-badge--ok">
            API online — {health.message}
          </span>
        )}

        {health.status === "error" && (
          <span className="status-badge status-badge--error">
            {health.message}
          </span>
        )}
      </section>
    </main>
  )
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<InitialStatusPage />} />
    </Routes>
  )
}
