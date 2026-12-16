import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import {
  createAlert,
  deleteAlert,
  getGameById,
  getGamePrices,
  listGameAlerts,
  refreshGamePrices,
} from "../services/api.ts"
import type { GamePricesData, MonitoredGame, PriceAlert } from "../types/game.ts"
import { formatCurrency, formatDateTime } from "../utils/format.ts"
import { GameCover } from "../components/GameCover.tsx"
import { GameMetricCards } from "../components/GameMetricCards.tsx"
import { PriceAlertsPanel } from "../components/PriceAlertsPanel.tsx"
import { PriceHistoryChart } from "../components/PriceHistoryChart.tsx"

export function GameDetailsPage() {
  const { id = "" } = useParams<{ id: string }>()

  const [game, setGame] = useState<MonitoredGame | null>(null)
  const [pricesData, setPricesData] = useState<GamePricesData | null>(null)
  const [alerts, setAlerts] = useState<PriceAlert[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isCreatingAlert, setIsCreatingAlert] = useState(false)
  const [deletingAlertId, setDeletingAlertId] = useState<string | null>(null)
  const [refreshMessage, setRefreshMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadDetails() {
      setIsLoading(true)
      setErrorMessage(null)

      try {
        const [gameResult, pricesResult, alertsResult] = await Promise.all([
          getGameById(id, controller.signal),
          getGamePrices(id, controller.signal),
          listGameAlerts(id, controller.signal),
        ])
        setGame(gameResult)
        setPricesData(pricesResult)
        setAlerts(alertsResult)
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return
        }
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Erro ao carregar detalhes do jogo",
        )
      } finally {
        setIsLoading(false)
      }
    }

    void loadDetails()

    return () => controller.abort()
  }, [id])

  async function handleRefreshPrice() {
    if (!id) return
    setIsRefreshing(true)
    setErrorMessage(null)
    setRefreshMessage(null)

    try {
      const updatedPrices = await refreshGamePrices(id)
      const updatedAlerts = await listGameAlerts(id)
      setPricesData(updatedPrices)
      setAlerts(updatedAlerts)
      setRefreshMessage("COTACAO ATUALIZADA COM SUCESSO.")
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Erro ao atualizar preço",
      )
    } finally {
      setIsRefreshing(false)
    }
  }

  async function handleCreateAlert(targetPrice: number) {
    if (!id) return
    setIsCreatingAlert(true)
    setErrorMessage(null)

    try {
      const created = await createAlert(id, targetPrice)
      setAlerts((prev) => [created, ...prev])
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Erro ao criar alerta",
      )
    } finally {
      setIsCreatingAlert(false)
    }
  }

  async function handleDeleteAlert(alertId: string) {
    setDeletingAlertId(alertId)
    setErrorMessage(null)

    try {
      await deleteAlert(alertId)
      setAlerts((prev) => prev.filter((item) => item.id !== alertId))
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Erro ao remover alerta",
      )
    } finally {
      setDeletingAlertId(null)
    }
  }

  if (isLoading) {
    return (
      <main className="container">
        <div className="empty-box">CARREGANDO DETALHES DO JOGO...</div>
      </main>
    )
  }

  if (!game || !pricesData) {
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

  const primaryStore = pricesData.stores[0]
  const history = primaryStore?.history ?? []
  const currency = primaryStore?.currentPrice?.currency ?? "BRL"

  return (
    <main className="container">
      <nav className="breadcrumb" aria-label="Navegação estrutural">
        <Link to="/">INICIO</Link>
        <span>/</span>
        <span>JOGOS</span>
        <span>/</span>
        <span className="breadcrumb__current">{game.title}</span>
      </nav>

      {errorMessage && (
        <div className="error-banner" role="alert">
          ERRO: {errorMessage}
        </div>
      )}

      {refreshMessage && (
        <div className="success-banner" role="status">
          {refreshMessage}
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
              {primaryStore
                ? `${primaryStore.storeName.toUpperCase()} / APPID ${primaryStore.externalId}`
                : "SEM LOJA VINCULADA"}
            </p>
          </div>
        </div>

        <div className="details-header__actions">
          <button
            type="button"
            className="btn btn--primary"
            disabled={isRefreshing}
            onClick={handleRefreshPrice}
          >
            {isRefreshing ? "ATUALIZANDO..." : "ATUALIZAR PRECO"}
          </button>

          {primaryStore && (
            <a
              href={primaryStore.storeUrl}
              target="_blank"
              rel="noreferrer"
              className="btn"
            >
              ABRIR NA STEAM
            </a>
          )}
        </div>
      </header>

      {primaryStore && (
        <>
          <GameMetricCards
            currentPrice={primaryStore.currentPrice}
            stats={primaryStore.stats}
          />

          <PriceHistoryChart gameTitle={game.title} history={history} />

          <PriceAlertsPanel
            alerts={alerts}
            currency={currency}
            isCreating={isCreatingAlert}
            deletingId={deletingAlertId}
            onCreate={handleCreateAlert}
            onDelete={handleDeleteAlert}
          />

          <section className="panel">
            <div className="section-header">
              <h2 className="pixel-title">REGISTROS DE COLETA</h2>
            </div>

            {history.length === 0 ? (
              <div className="empty-box">NENHUMA COLETA REGISTRADA.</div>
            ) : (
              <div className="table-scroll">
                <table className="pixel-table">
                  <thead>
                    <tr>
                      <th>DATA</th>
                      <th>BASE</th>
                      <th>FINAL</th>
                      <th>DESCONTO</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((entry, index) => {
                      const previous = history[index + 1]
                      const priceClass = !previous
                        ? ""
                        : entry.finalPrice > previous.finalPrice
                          ? "price-up"
                          : entry.finalPrice < previous.finalPrice
                            ? "price-down"
                            : ""

                      return (
                        <tr key={entry.id}>
                          <td>{formatDateTime(entry.recordedAt)}</td>
                          <td>
                            {formatCurrency(entry.initialPrice, entry.currency)}
                          </td>
                          <td className={priceClass}>
                            {entry.finalPrice === 0
                              ? "GRATIS"
                              : formatCurrency(
                                  entry.finalPrice,
                                  entry.currency,
                                )}
                          </td>
                          <td>
                            {entry.discountPercent > 0
                              ? `-${entry.discountPercent}%`
                              : "0%"}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  )
}
