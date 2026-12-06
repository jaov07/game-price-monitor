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
      <section className="panel panel--heavy">
        <h1 className="pixel-title">GAMEPRICE MONITOR</h1>
        <p style={{ color: "var(--text-secondary)", margin: "12px 0 20px" }}>
          Monitoramento e histórico de preços de jogos para PC.
        </p>

        {health.status === "loading" && (
          <span className="status-tag">VERIFICANDO CONEXAO...</span>
        )}

        {health.status === "ok" && (
          <span className="status-tag status-tag--ok">
            API ONLINE - {health.message}
          </span>
        )}

        {health.status === "error" && (
          <span className="status-tag status-tag--error">{health.message}</span>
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
