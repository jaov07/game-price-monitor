import { useMemo, useState } from "react"
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import type { PriceRecord } from "../types/game.ts"
import { formatCurrency, formatDate, formatDateTime } from "../utils/format.ts"

type PeriodFilter = "7D" | "30D" | "90D" | "1A" | "TUDO"

const PERIOD_OPTIONS: { label: PeriodFilter; days: number | null }[] = [
  { label: "7D", days: 7 },
  { label: "30D", days: 30 },
  { label: "90D", days: 90 },
  { label: "1A", days: 365 },
  { label: "TUDO", days: null },
]

interface PriceHistoryChartProps {
  gameTitle: string
  history: PriceRecord[]
}

interface ChartPoint {
  dateLabel: string
  fullDate: string
  price: number
  currency: string
  discountPercent: number
}

// Gráfico de histórico em formato de escadinha (stepAfter) com traço de 2px
export function PriceHistoryChart({
  gameTitle,
  history,
}: PriceHistoryChartProps) {
  const [period, setPeriod] = useState<PeriodFilter>("TUDO")

  const chartData = useMemo<ChartPoint[]>(() => {
    const selected = PERIOD_OPTIONS.find((item) => item.label === period)
    const now = Date.now()
    const cutoffMs = selected?.days ? selected.days * 86_400_000 : null

    // O backend envia do mais recente para o mais antigo; invertemos para ordem cronológica
    const chronological = [...history].reverse()

    const filtered = cutoffMs
      ? chronological.filter(
          (item) => now - new Date(item.recordedAt).getTime() <= cutoffMs,
        )
      : chronological

    return filtered.map((item) => ({
      dateLabel: formatDate(item.recordedAt),
      fullDate: formatDateTime(item.recordedAt),
      price: item.finalPrice,
      currency: item.currency,
      discountPercent: item.discountPercent,
    }))
  }, [history, period])

  const currency = history[0]?.currency ?? "BRL"

  return (
    <section className="panel section-block">
      <div className="chart-header">
        <h2 className="pixel-title">HISTORICO - {gameTitle}</h2>

        <div className="period-tabs" role="group" aria-label="Filtro de período">
          {PERIOD_OPTIONS.map((option) => (
            <button
              key={option.label}
              type="button"
              className={
                period === option.label
                  ? "period-tab period-tab--active"
                  : "period-tab"
              }
              onClick={() => setPeriod(option.label)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="empty-box">
          SEM REGISTROS DE PRECO NESTE PERIODO.
        </div>
      ) : (
        <div className="chart-wrapper">
          <ResponsiveContainer width="100%" height={300}>
            <LineChart
              data={chartData}
              margin={{ top: 12, right: 16, left: 8, bottom: 8 }}
            >
              <CartesianGrid stroke="#2b3550" strokeDasharray="3 3" />
              <XAxis
                dataKey="dateLabel"
                stroke="#94a3b8"
                tick={{ fill: "#94a3b8", fontSize: 12 }}
                tickLine={{ stroke: "#94a3b8" }}
              />
              <YAxis
                stroke="#94a3b8"
                tick={{ fill: "#94a3b8", fontSize: 12 }}
                tickLine={{ stroke: "#94a3b8" }}
                tickFormatter={(value: number) =>
                  formatCurrency(value, currency)
                }
                width={90}
              />
              <Tooltip
                isAnimationActive={false}
                contentStyle={{
                  backgroundColor: "#181e2f",
                  border: "1px solid #3b486b",
                  borderRadius: "4px",
                  fontSize: "14px",
                  color: "#f1f5f9",
                }}
                labelStyle={{ color: "#94a3b8" }}
                formatter={(value) => [
                  formatCurrency(Number(value ?? 0), currency),
                  "PRECO",
                ]}
                labelFormatter={(_label, payload) => {
                  const point = payload?.[0]?.payload as ChartPoint | undefined
                  return point ? point.fullDate : ""
                }}
              />
              <Line
                type="stepAfter"
                dataKey="price"
                stroke="#3b82ff"
                strokeWidth={2}
                dot={{ r: 3, fill: "#3b82ff", strokeWidth: 0 }}
                activeDot={{
                  r: 5,
                  fill: "#e8e8e8",
                  stroke: "#3b82ff",
                  strokeWidth: 2,
                }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  )
}
