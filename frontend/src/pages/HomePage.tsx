import { useEffect, useMemo, useState } from "react"
import {
  checkApiHealth,
  deleteGame,
  listMonitoredGames,
  registerGame,
  searchSteamGames,
} from "../services/api.ts"
import type { MonitoredGame, SteamSearchGame } from "../types/game.ts"
import { MonitoredGamesList } from "../components/MonitoredGamesList.tsx"
import { SearchSteamBar } from "../components/SearchSteamBar.tsx"
import { SteamResultsList } from "../components/SteamResultsList.tsx"

export function HomePage() {
  const [apiOnline, setApiOnline] = useState<boolean | null>(null)
  const [monitoredGames, setMonitoredGames] = useState<MonitoredGame[]>([])
  const [isLoadingGames, setIsLoadingGames] = useState(true)

  const [searchResults, setSearchResults] = useState<SteamSearchGame[] | null>(
    null,
  )
  const [isSearching, setIsSearching] = useState(false)
  const [registeringId, setRegisteringId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [localFilter, setLocalFilter] = useState("")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadInitialData() {
      try {
        await checkApiHealth(controller.signal)
        setApiOnline(true)
      } catch {
        setApiOnline(false)
      }

      try {
        const games = await listMonitoredGames(controller.signal)
        setMonitoredGames(games)
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return
        }
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Erro ao carregar jogos monitorados",
        )
      } finally {
        setIsLoadingGames(false)
      }
    }

    void loadInitialData()

    return () => controller.abort()
  }, [])

  // Filtra jogos monitorados localmente sem precisar consultar a Steam
  const filteredMonitoredGames = useMemo(() => {
    const term = localFilter.trim().toLowerCase()
    if (!term) {
      return monitoredGames
    }
    return monitoredGames.filter((game) =>
      game.title.toLowerCase().includes(term),
    )
  }, [monitoredGames, localFilter])

  // Mapeia AppID -> UUID interno para abrir o histórico direto quando o jogo já estiver monitorado
  const monitoredGameIdByExternalId = useMemo(() => {
    const map = new Map<string, string>()
    for (const game of monitoredGames) {
      for (const store of game.stores) {
        map.set(store.externalId, game.id)
      }
    }
    return map
  }, [monitoredGames])

  async function handleSearch(query: string) {
    setErrorMessage(null)
    setIsSearching(true)

    try {
      const results = await searchSteamGames(query)
      setSearchResults(results)
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Erro ao buscar na Steam",
      )
    } finally {
      setIsSearching(false)
    }
  }

  async function handleRegister(externalId: string) {
    setErrorMessage(null)
    setRegisteringId(externalId)

    try {
      await registerGame(externalId, "steam")
      const updatedList = await listMonitoredGames()
      setMonitoredGames(updatedList)
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Erro ao cadastrar jogo",
      )
    } finally {
      setRegisteringId(null)
    }
  }

  async function handleDelete(gameId: string) {
    setErrorMessage(null)
    setDeletingId(gameId)

    try {
      await deleteGame(gameId)
      setMonitoredGames((prev) => prev.filter((item) => item.id !== gameId))
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Erro ao remover jogo",
      )
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <main className="container">
      <header className="page-header">
        <div>
          <h1 className="pixel-title">GAMEPRICE MONITOR</h1>
          <p style={{ color: "var(--text-secondary)", marginTop: "6px" }}>
            Monitoramento de preços de jogos para PC.
          </p>
        </div>

        <span
          className={
            apiOnline === true
              ? "status-tag status-tag--ok"
              : apiOnline === false
                ? "status-tag status-tag--error"
                : "status-tag"
          }
        >
          {apiOnline === true
            ? "API ONLINE"
            : apiOnline === false
              ? "API OFFLINE"
              : "CONECTANDO..."}
        </span>
      </header>

      {errorMessage && (
        <div className="error-banner" role="alert">
          ERRO: {errorMessage}
        </div>
      )}

      <section className="panel panel--heavy section-block">
        <SearchSteamBar isLoading={isSearching} onSearch={handleSearch} />

        {searchResults !== null && (
          <div style={{ marginTop: "20px" }}>
            <div className="section-header">
              <h2 className="pixel-title">RESULTADOS DA STEAM</h2>
              <button
                type="button"
                className="btn"
                onClick={() => setSearchResults(null)}
              >
                LIMPAR
              </button>
            </div>
            <SteamResultsList
              results={searchResults}
              monitoredGameIdByExternalId={monitoredGameIdByExternalId}
              registeringId={registeringId}
              onRegister={handleRegister}
            />
          </div>
        )}
      </section>

      <section className="panel section-block">
        <div className="section-header">
          <h2 className="pixel-title">
            JOGOS MONITORADOS ({filteredMonitoredGames.length})
          </h2>
        </div>

        {monitoredGames.length > 0 && (
          <div style={{ marginBottom: "16px" }}>
            <label htmlFor="local-filter-input" className="search-label">
              FILTRAR NA LISTA
            </label>
            <input
              id="local-filter-input"
              type="text"
              className="pixel-input"
              style={{ width: "100%", marginTop: "8px" }}
              value={localFilter}
              onChange={(event) => setLocalFilter(event.target.value)}
              placeholder="DIGITE PARA FILTRAR OS JOGOS MONITORADOS..."
            />
          </div>
        )}

        <MonitoredGamesList
          games={filteredMonitoredGames}
          isLoading={isLoadingGames}
          deletingId={deletingId}
          onDelete={handleDelete}
        />
      </section>
    </main>
  )
}
