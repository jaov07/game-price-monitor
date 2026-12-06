import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import {
  getSteamGamePreview,
  listMonitoredGames,
  registerGame,
} from "../services/api.ts"
import type { SteamGamePreview } from "../types/game.ts"
import { formatCurrency } from "../utils/format.ts"
import { GameCover } from "../components/GameCover.tsx"

export function SteamGameDetailsPage() {
  const { appId = "" } = useParams<{ appId: string }>()
  const navigate = useNavigate()

  const [game, setGame] = useState<SteamGamePreview | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isRegistering, setIsRegistering] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadPreview() {
      setIsLoading(true)
      setErrorMessage(null)

      try {
        // Verifica se esse AppID já está monitorado no banco; se sim, vai direto para o histórico
        const monitoredGames = await listMonitoredGames(controller.signal)
        const existing = monitoredGames.find((item) =>
          item.stores.some((store) => store.externalId === appId),
        )

        if (existing) {
          navigate(`/games/${existing.id}`, { replace: true })
          return
        }

        const preview = await getSteamGamePreview(appId, controller.signal)
        setGame(preview)
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return
        }
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Erro ao consultar detalhes na Steam",
        )
      } finally {
        setIsLoading(false)
      }
    }

    void loadPreview()

    return () => controller.abort()
  }, [appId, navigate])

  async function handleMonitorGame() {
    if (!game) return
    setIsRegistering(true)
    setErrorMessage(null)

    try {
      const saved = await registerGame(game.externalId, "steam")
      navigate(`/games/${saved.id}`)
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Erro ao monitorar jogo",
      )
      setIsRegistering(false)
    }
  }

  if (isLoading) {
    return (
      <main className="container">
        <div className="empty-box">CONSULTANDO JOGO NA STEAM...</div>
      </main>
    )
  }

  if (!game) {
    return (
      <main className="container">
        {errorMessage && (
          <div className="error-banner" role="alert">
            ERRO: {errorMessage}
          </div>
        )}
        <Link to="/" className="btn">
          VOLTAR AO INICIO
        </Link>
      </main>
    )
  }

  const formattedInitial = game.isFree
    ? "GRATIS"
    : formatCurrency(game.initialPrice, game.currency)
  const formattedFinal = game.isFree
    ? "GRATIS"
    : formatCurrency(game.finalPrice, game.currency)

  return (
    <main className="container">
      <nav className="breadcrumb" aria-label="Navegação estrutural">
        <Link to="/">INICIO</Link>
        <span>/</span>
        <span>STEAM</span>
        <span>/</span>
        <span className="breadcrumb__current">{game.title}</span>
      </nav>

      {errorMessage && (
        <div className="error-banner" role="alert">
          ERRO: {errorMessage}
        </div>
      )}

      <header className="details-header panel panel--heavy">
        <div className="details-header__left">
          <div className="details-header__media">
            <GameCover src={game.imageUrl} alt={game.title} />
          </div>
          <div>
            <h1 className="pixel-title">{game.title}</h1>
            <p style={{ color: "var(--text-secondary)", marginTop: "6px" }}>
              STEAM / APPID {game.externalId}
            </p>
          </div>
        </div>

        <div className="details-header__actions">
          <button
            type="button"
            className="btn btn--primary"
            disabled={isRegistering}
            onClick={handleMonitorGame}
          >
            {isRegistering ? "SALVANDO..." : "MONITORAR JOGO"}
          </button>

          <a
            href={game.storeUrl}
            target="_blank"
            rel="noreferrer"
            className="btn"
          >
            ABRIR NA STEAM
          </a>
        </div>
      </header>

      <section className="metrics-grid" aria-label="Resumo de preço na Steam">
        <div className="metric-box">
          <div className="metric-box__head">PRECO BASE</div>
          <div className="metric-box__value">{formattedInitial}</div>
        </div>

        <div className="metric-box">
          <div className="metric-box__head">PRECO ATUAL</div>
          <div className="metric-box__value metric-box__value--accent">
            {formattedFinal}
          </div>
        </div>

        <div className="metric-box">
          <div className="metric-box__head">DESCONTO ATUAL</div>
          <div
            className={
              game.discountPercent > 0
                ? "metric-box__value metric-box__value--accent"
                : "metric-box__value"
            }
          >
            {game.discountPercent > 0 ? `-${game.discountPercent}%` : "0%"}
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="empty-box">
          ESTE JOGO AINDA NAO ESTA SENDO MONITORADO. CLIQUE EM MONITORAR JOGO
          PARA INICIAR O HISTORICO DE PRECOS.
        </div>
      </section>
    </main>
  )
}
