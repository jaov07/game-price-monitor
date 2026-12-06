import { Link } from "react-router-dom"
import type { MonitoredGame } from "../types/game.ts"
import { formatCurrency } from "../utils/format.ts"
import { GameCover } from "./GameCover.tsx"

interface MonitoredGamesListProps {
  games: MonitoredGame[]
  isLoading: boolean
  deletingId: string | null
  onDelete: (gameId: string) => void
}

// Lista seca de jogos já salvos no banco com link para detalhes e histórico
export function MonitoredGamesList({
  games,
  isLoading,
  deletingId,
  onDelete,
}: MonitoredGamesListProps) {
  if (isLoading) {
    return <div className="empty-box">CARREGANDO JOGOS MONITORADOS...</div>
  }

  if (games.length === 0) {
    return (
      <div className="empty-box">
        NENHUM JOGO MONITORADO AINDA. BUSQUE UM JOGO ACIMA PARA COMECAR.
      </div>
    )
  }

  return (
    <ul className="game-list">
      {games.map((game) => {
        const primaryStore = game.stores[0]
        const latestPrice = primaryStore?.latestPrice ?? null

        return (
          <li key={game.id} className="game-row">
            <Link to={`/games/${game.id}`} className="game-row__link">
              <div className="game-row__media">
                <GameCover src={game.imageUrl} alt={game.title} />
              </div>

              <div className="game-row__info">
                <span className="game-row__title">{game.title}</span>
                <span className="game-row__meta">
                  {primaryStore
                    ? `${primaryStore.storeName.toUpperCase()} / APPID ${primaryStore.externalId}`
                    : "SEM LOJA"}
                </span>
              </div>
            </Link>

            <div className="game-row__price">
              <span className="price-main">
                {!latestPrice
                  ? "--"
                  : latestPrice.finalPrice === 0
                    ? "GRATIS"
                    : formatCurrency(
                        latestPrice.finalPrice,
                        latestPrice.currency,
                      )}
              </span>
              {latestPrice && latestPrice.discountPercent > 0 && (
                <span className="discount-tag">
                  -{latestPrice.discountPercent}%
                </span>
              )}
            </div>

            <div className="game-row__actions">
              <button
                type="button"
                className="btn btn--danger"
                disabled={deletingId === game.id}
                onClick={() => onDelete(game.id)}
              >
                {deletingId === game.id ? "REMOVENDO..." : "REMOVER"}
              </button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
