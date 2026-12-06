import type { PriceRecord, PriceStatistics } from "../types/game.ts"
import { formatCurrency } from "../utils/format.ts"

interface GameMetricCardsProps {
  currentPrice: PriceRecord | null
  stats: PriceStatistics
}

// Faixa horizontal com os 5 indicadores principais do jogo (estilo reto Sega 90s)
export function GameMetricCards({ currentPrice, stats }: GameMetricCardsProps) {
  const currency = currentPrice?.currency ?? "BRL"

  const formattedCurrent = !currentPrice
    ? "--"
    : currentPrice.finalPrice === 0
      ? "GRATIS"
      : formatCurrency(currentPrice.finalPrice, currency)

  const formattedOriginal = !currentPrice
    ? "--"
    : currentPrice.initialPrice === 0
      ? "GRATIS"
      : formatCurrency(currentPrice.initialPrice, currency)

  const formattedLowest =
    stats.lowestPrice === null
      ? "--"
      : stats.lowestPrice === 0
        ? "GRATIS"
        : formatCurrency(stats.lowestPrice, currency)

  const formattedHighest =
    stats.highestPrice === null
      ? "--"
      : stats.highestPrice === 0
        ? "GRATIS"
        : formatCurrency(stats.highestPrice, currency)

  const discountText =
    currentPrice && currentPrice.discountPercent > 0
      ? `-${currentPrice.discountPercent}%`
      : "0%"

  return (
    <section className="metrics-grid" aria-label="Indicadores de preço">
      <div className="metric-box">
        <div className="metric-box__head">PRECO ORIGINAL</div>
        <div className="metric-box__value">{formattedOriginal}</div>
      </div>

      <div className="metric-box">
        <div className="metric-box__head">PRECO ATUAL</div>
        <div className="metric-box__value">{formattedCurrent}</div>
      </div>

      <div className="metric-box">
        <div className="metric-box__head">MENOR HISTORICO</div>
        <div className="metric-box__value metric-box__value--accent">
          {formattedLowest}
        </div>
      </div>

      <div className="metric-box">
        <div className="metric-box__head">MAIOR HISTORICO</div>
        <div className="metric-box__value">{formattedHighest}</div>
      </div>

      <div className="metric-box">
        <div className="metric-box__head">DESCONTO ATUAL</div>
        <div
          className={
            currentPrice && currentPrice.discountPercent > 0
              ? "metric-box__value metric-box__value--accent"
              : "metric-box__value"
          }
        >
          {discountText}
        </div>
      </div>

      <div className="metric-box">
        <div className="metric-box__head">COLETAS</div>
        <div className="metric-box__value">{stats.totalRecords}</div>
      </div>
    </section>
  )
}
