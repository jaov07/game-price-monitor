import { pool } from "../../shared/database/pool.js"
import type { AlertStatus, PriceAlert } from "./alerts.types.js"

interface AlertDbRow {
  id: string
  userId: string | null
  gameId: string
  targetPrice: string
  status: AlertStatus
  triggeredAt: Date | null
  createdAt: Date
}

function mapAlertRow(row: AlertDbRow): PriceAlert {
  return {
    id: row.id,
    userId: row.userId,
    gameId: row.gameId,
    targetPrice: Number(row.targetPrice),
    status: row.status,
    triggeredAt: row.triggeredAt,
    createdAt: row.createdAt,
  }
}

// Cria um novo alerta de preço para um jogo
export async function createAlertRecord(
  gameId: string,
  targetPrice: number,
  userId: string,
): Promise<PriceAlert> {
  const { rows } = await pool.query<AlertDbRow>(
    `INSERT INTO alerts (game_id, target_price, user_id)
     VALUES ($1, $2, $3)
     RETURNING
       id,
       user_id AS "userId",
       game_id AS "gameId",
       target_price AS "targetPrice",
       status,
       triggered_at AS "triggeredAt",
       created_at AS "createdAt"`,
    [gameId, targetPrice, userId],
  )

  return mapAlertRow(rows[0])
}

// Lista os alertas de um jogo ordenados do mais recente para o mais antigo
export async function findAlertsByGameId(
  gameId: string,
  userId: string,
): Promise<PriceAlert[]> {
  const { rows } = await pool.query<AlertDbRow>(
    `SELECT
       id,
       user_id AS "userId",
       game_id AS "gameId",
       target_price AS "targetPrice",
       status,
       triggered_at AS "triggeredAt",
       created_at AS "createdAt"
     FROM alerts
     WHERE game_id = $1
       AND user_id = $2
     ORDER BY created_at DESC`,
    [gameId, userId],
  )

  return rows.map(mapAlertRow)
}

// Remove um alerta pelo UUID
export async function deleteAlertById(
  alertId: string,
  userId: string,
): Promise<boolean> {
  const { rowCount } = await pool.query(
    "DELETE FROM alerts WHERE id = $1 AND user_id = $2",
    [alertId, userId],
  )

  return (rowCount ?? 0) > 0
}

// Marca como 'triggered' todos os alertas ativos cuja meta foi atingida pelo preço atual
export async function triggerMatchingAlerts(
  gameId: string,
  currentPrice: number,
): Promise<PriceAlert[]> {
  const { rows } = await pool.query<AlertDbRow>(
    `UPDATE alerts
     SET status = 'triggered', triggered_at = now()
     WHERE game_id = $1
       AND status = 'active'
       AND target_price >= $2
     RETURNING
       id,
       user_id AS "userId",
       game_id AS "gameId",
       target_price AS "targetPrice",
       status,
       triggered_at AS "triggeredAt",
       created_at AS "createdAt"`,
    [gameId, currentPrice],
  )

  return rows.map(mapAlertRow)
}
