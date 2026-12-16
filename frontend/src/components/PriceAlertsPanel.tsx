import { useState } from "react"
import type { FormEvent } from "react"
import type { PriceAlert } from "../types/game.ts"
import { formatCurrency, formatDateTime } from "../utils/format.ts"

interface PriceAlertsPanelProps {
  alerts: PriceAlert[]
  currency: string
  isCreating: boolean
  deletingId: string | null
  onCreate: (targetPrice: number) => Promise<void>
  onDelete: (alertId: string) => Promise<void>
}

// Painel para criar alertas de preço ("AVISAR QUANDO CHEGAR A R$ ___") e listar alertas do jogo
export function PriceAlertsPanel({
  alerts,
  currency,
  isCreating,
  deletingId,
  onCreate,
  onDelete,
}: PriceAlertsPanelProps) {
  const [targetInput, setTargetInput] = useState("")

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = Number(targetInput.replace(",", "."))
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return
    }

    await onCreate(parsed)
    setTargetInput("")
  }

  return (
    <section className="panel section-block">
      <div className="section-header">
        <h2 className="pixel-title">ALERTAS DE PRECO</h2>
      </div>

      <form className="search-form" onSubmit={handleSubmit}>
        <label htmlFor="alert-target-price" className="search-label">
          AVISAR QUANDO CHEGAR A R$
        </label>
        <div className="search-controls">
          <input
            id="alert-target-price"
            type="number"
            step="0.01"
            min="0.01"
            className="pixel-input"
            value={targetInput}
            onChange={(event) => setTargetInput(event.target.value)}
            placeholder="EX: 99.90"
            disabled={isCreating}
          />
          <button
            type="submit"
            className="btn btn--primary"
            disabled={isCreating || targetInput.trim() === ""}
          >
            {isCreating ? "SALVANDO..." : "CRIAR ALERTA"}
          </button>
        </div>
      </form>

      <div style={{ marginTop: "18px" }}>
        {alerts.length === 0 ? (
          <div className="empty-box">
            NENHUM ALERTA CONFIGURADO PARA ESTE JOGO.
          </div>
        ) : (
          <ul className="alerts-list">
            {alerts.map((alert) => (
              <li key={alert.id} className="alert-row">
                <div className="alert-row__info">
                  <span className="price-main">
                    {formatCurrency(alert.targetPrice, currency)}
                  </span>
                  <span className="game-row__meta">
                    CRIADO EM {formatDateTime(alert.createdAt)}
                  </span>
                </div>

                <div className="alert-row__actions">
                  <span
                    className={
                      alert.status === "triggered"
                        ? "status-tag status-tag--ok"
                        : "status-tag"
                    }
                  >
                    {alert.status === "triggered" && alert.triggeredAt
                      ? `ATINGIDO EM ${formatDateTime(alert.triggeredAt)}`
                      : "ATIVO"}
                  </span>

                  <button
                    type="button"
                    className="btn btn--danger"
                    disabled={deletingId === alert.id}
                    onClick={() => onDelete(alert.id)}
                  >
                    {deletingId === alert.id ? "REMOVENDO..." : "REMOVER"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
