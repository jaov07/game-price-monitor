import { pool } from "../../shared/database/pool.js"
import type {
    GameStoreTarget,
    PriceObservation,
    PriceStatistics,
} from "./prices.types.js"


interface PriceHistoryDbRow {
    id: string
    currency: string
    initialPrice: string
    finalPrice: string
    discountPercent: number
    recordedAt: Date
}

interface PriceStatsDbRow {
    lowestPrice: string | null
    highestPrice: string | null
    totalRecords: number
}
// verifica se o jogo existe pelo UUID na tabela games
export async function gameExistsById(gameId: string): Promise<boolean> {
    const { rowCount } = await pool.query(
        "SELECT 1 FROM games WHERE id = $1 LIMIT 1",
        [gameId],
    )

    return (rowCount ?? 0) > 0
}

//Busca todas as lojas vinculadas a um jogo para saber onde consultar/atualizar preços
export async function findGameStoresByGameId(
    gameId: string,
): Promise<GameStoreTarget[]> {
    const { rows } = await pool.query<GameStoreTarget>(
        `SELECT
       gs.id,
       gs.game_id AS "gameId",
       gs.store_id AS "storeId",
       s.name AS "storeName",
       gs.external_id AS "externalId",
       gs.store_url AS "storeUrl"
     FROM game_stores gs
     INNER JOIN stores s ON s.id = gs.store_id
     WHERE gs.game_id = $1`,
        [gameId],
    )

    return rows
}

// Calcula menor preço histórico, maior preço e total de coletas direto no PostgreSQL
export async function findPriceStatsByGameStoreId(
    gameStoreId: string,
): Promise<PriceStatistics> {
    const { rows } = await pool.query<PriceStatsDbRow>(
        `SELECT
       MIN(final_price) AS "lowestPrice",
       MAX(final_price) AS "highestPrice",
       COUNT(*)::int AS "totalRecords"
     FROM price_history
     WHERE game_store_id = $1`,
        [gameStoreId],
    )

    const row = rows[0]

    return {
        lowestPrice: row?.lowestPrice !== null && row?.lowestPrice !== undefined
            ? Number(row.lowestPrice)
            : null,
        highestPrice: row?.highestPrice !== null && row?.highestPrice !== undefined
            ? Number(row.highestPrice)
            : null,
        totalRecords: row?.totalRecords ?? 0,
    }
}

// Busca o histórico de preços de uma loja específica do jogo (do mais recente para o mais antigo)
export async function findPriceHistoryByGameStoreId(
    gameStoreId: string,
): Promise<PriceObservation[]> {
    const { rows } = await pool.query<PriceHistoryDbRow>(
        `SELECT
       id,
       currency,
       initial_price AS "initialPrice",
       final_price AS "finalPrice",
       discount_percent AS "discountPercent",
       recorded_at AS "recordedAt"
     FROM price_history
     WHERE game_store_id = $1
     ORDER BY recorded_at DESC`,
        [gameStoreId],
    )

    return rows.map((row) => ({
        id: row.id,
        currency: row.currency,
        initialPrice: Number(row.initialPrice),
        finalPrice: Number(row.finalPrice),
        discountPercent: row.discountPercent,
        recordedAt: row.recordedAt,
    }))
}

// Busca todos os vínculos de uma loja ordenados da cotação mais antiga para a mais recente
export async function findAllStoresForCollection(
  storeId = "steam",
): Promise<GameStoreTarget[]> {
  const { rows } = await pool.query<GameStoreTarget>(
    `SELECT
       gs.id,
       gs.game_id AS "gameId",
       gs.store_id AS "storeId",
       s.name AS "storeName",
       gs.external_id AS "externalId",
       gs.store_url AS "storeUrl"
     FROM game_stores gs
     INNER JOIN stores s ON s.id = gs.store_id
     LEFT JOIN price_history ph ON ph.game_store_id = gs.id
     WHERE gs.store_id = $1
     GROUP BY gs.id, gs.game_id, gs.store_id, s.name, gs.external_id, gs.store_url
     ORDER BY MAX(ph.recorded_at) ASC NULLS FIRST`,
    [storeId],
  )

  return rows
}




