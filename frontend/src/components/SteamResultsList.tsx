import { Link } from "react-router-dom"
import type { SteamSearchGame } from "../types/game.ts"
import { formatCurrency } from "../utils/format.ts"
import { GameCover } from "./GameCover.tsx"

interface SteamResultsListProps {
  results: SteamSearchGame[]
  monitoredGameIdByExternalId: Map<string, string>
  registeringId: string | null
  onRegister: (externalId: string) => void
}

// Lista seca de resultados retornados pela Steam com ação de monitorar
export function SteamResultsList({
  results,
  monitoredGameIdByExternalId,
  registeringId,
  onRegister,
}: SteamResultsListProps) {
  if (results.length === 0) {
    return (
      <div className="empty-box">
        NENHUM JOGO ENCONTRADO NA STEAM PARA ESSA BUSCA.
      </div>
    )
  }

  return (
    <ul className="game-list">
      {results.map((item) => {
        const monitoredGameId = monitoredGameIdByExternalId.get(item.externalId)
        const isMonitored = Boolean(monitoredGameId)
        const isRegistering = registeringId === item.externalId
        const detailsPath = monitoredGameId
          ? `/games/${monitoredGameId}`
          : `/steam/${item.externalId}`

        return (
          <li key={item.externalId} className="game-row">
            <Link to={detailsPath} className="game-row__link">
              <div className="game-row__media">
                <GameCover src={item.imageUrl} alt={item.title} />
              </div>

              <div className="game-row__info">
                <span className="game-row__title">{item.title}</span>
                <span className="game-row__meta">
                  STEAM / APPID {item.externalId}
                </span>
              </div>
            </Link>

            <div className="game-row__price">
              <span className="price-main">
                {item.finalPrice === 0
                  ? "GRATIS"
                  : formatCurrency(item.finalPrice, item.currency)}
              </span>
              {item.discountPercent > 0 && (
                <span className="discount-tag">-{item.discountPercent}%</span>
              )}
            </div>

            <div className="game-row__actions">
              <button
                type="button"
                className={isMonitored ? "btn" : "btn btn--primary"}
                disabled={isMonitored || isRegistering}
                onClick={() => onRegister(item.externalId)}
              >
                {isMonitored
                  ? "MONITORADO"
                  : isRegistering
                    ? "SALVANDO..."
                    : "MONITORAR"}
              </button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
