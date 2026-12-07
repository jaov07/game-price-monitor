import type { PoolClient } from "pg"
import { pool } from "../../shared/database/pool.js"
import type {
  CreateGameWithPriceInput,
  GameDetails,
  GamePriceRecord,
  GameStoreRecord,
  InsertPriceHistoryInput,
} from "./games.types.js"

interface GameStoreLookupRow {
  id: string
  gameId: string
}

interface GameWithStoreRow {
  gameId: string
  title: string
  slug: string
  imageUrl: string | null
  createdAt: Date
  updatedAt: Date
  gameStoreId: string
  storeId: string
  storeName: string
  externalId: string
  storeUrl: string
  priceId: string | null
  currency: string | null
  initialPrice: string | null
  finalPrice: string | null
  discountPercent: number | null
  recordedAt: Date | null
}

interface PriceHistoryRow {
  id: string
  gameStoreId: string
  currency: string
  initialPrice: string
  finalPrice: string
  discountPercent: number
  recordedAt: Date
}

// Converte os campos de preço vindos do PostgreSQL (NUMERIC vem como string no driver pg)
function mapPriceRecord(
  id: string,
  currency: string,
  initialPrice: string,
  finalPrice: string,
  discountPercent: number,
  recordedAt: Date,
): GamePriceRecord {
  return {
    id,
    currency,
    initialPrice: Number(initialPrice),
    finalPrice: Number(finalPrice),
    discountPercent,
    recordedAt,
  }
}

// Agrupa linhas achatadas de JOIN em objetos de jogo com sua lista de lojas
function groupGameStoreRows(rows: GameWithStoreRow[]): GameDetails[] {
  const gamesMap = new Map<string, GameDetails>()

  for (const row of rows) {
    let game = gamesMap.get(row.gameId)

    if (!game) {
      game = {
        id: row.gameId,
        title: row.title,
        slug: row.slug,
        imageUrl: row.imageUrl,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        stores: [],
      }
      gamesMap.set(row.gameId, game)
    }

    const latestPrice =
      row.priceId &&
      row.currency &&
      row.initialPrice !== null &&
      row.finalPrice !== null &&
      row.discountPercent !== null &&
      row.recordedAt
        ? mapPriceRecord(
            row.priceId,
            row.currency,
            row.initialPrice,
            row.finalPrice,
            row.discountPercent,
            row.recordedAt,
          )
        : null

    game.stores.push({
      id: row.gameStoreId,
      storeId: row.storeId,
      storeName: row.storeName,
      externalId: row.externalId,
      storeUrl: row.storeUrl,
      latestPrice,
    })
  }

  return Array.from(gamesMap.values())
}

// Busca se um jogo de determinada loja (ex: Steam + AppID) já está cadastrado
export async function findGameStoreByExternalId(
  storeId: string,
  externalId: string,
): Promise<GameStoreLookupRow | null> {
  const { rows } = await pool.query<GameStoreLookupRow>(
    `SELECT id, game_id AS "gameId"
     FROM game_stores
     WHERE store_id = $1 AND external_id = $2
     LIMIT 1`,
    [storeId, externalId],
  )

  return rows[0] ?? null
}

// Insere uma nova observação de preço (aceita client opcional para rodar dentro de transação)
export async function insertPriceHistory(
  input: InsertPriceHistoryInput,
  client?: PoolClient,
): Promise<void> {
  const db = client ?? pool

  await db.query(
    `INSERT INTO price_history (
       game_store_id,
       currency,
       initial_price,
       final_price,
       discount_percent
     )
     VALUES ($1, $2, $3, $4, $5)`,
    [
      input.gameStoreId,
      input.currency,
      input.initialPrice,
      input.finalPrice,
      input.discountPercent,
    ],
  )
}

// Cria o jogo, vincula à loja e grava o preço inicial em uma transação atômica
export async function createGameWithInitialPrice(
  input: CreateGameWithPriceInput,
): Promise<string> {
  const client = await pool.connect()

  try {
    await client.query("BEGIN")

    // Evita conflito de slug caso outro título gere a mesma URL amigável
    const existingSlug = await client.query(
      "SELECT 1 FROM games WHERE slug = $1 LIMIT 1",
      [input.slug],
    )
    const finalSlug =
      existingSlug.rowCount && existingSlug.rowCount > 0
        ? `${input.slug}-${input.externalId}`
        : input.slug

    const gameResult = await client.query<{ id: string }>(
      `INSERT INTO games (title, slug, image_url)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [input.title, finalSlug, input.imageUrl],
    )
    const gameId = gameResult.rows[0].id

    const gameStoreResult = await client.query<{ id: string }>(
      `INSERT INTO game_stores (game_id, store_id, external_id, store_url)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [gameId, input.storeId, input.externalId, input.storeUrl],
    )
    const gameStoreId = gameStoreResult.rows[0].id

    await insertPriceHistory(
      {
        gameStoreId,
        currency: input.currency,
        initialPrice: input.initialPrice,
        finalPrice: input.finalPrice,
        discountPercent: input.discountPercent,
      },
      client,
    )

    await client.query("COMMIT")
    return gameId
  } catch (error) {
    await client.query("ROLLBACK")
    throw error
  } finally {
    // Libera a conexão de volta para o pool em qualquer cenário (sucesso ou erro)
    client.release()
  }
}

// Lista todos os jogos cadastrados trazendo o preço mais recente de cada loja
export async function findAllGamesWithLatestPrice(): Promise<GameDetails[]> {
  const { rows } = await pool.query<GameWithStoreRow>(
    `SELECT
       g.id AS "gameId",
       g.title,
       g.slug,
       g.image_url AS "imageUrl",
       g.created_at AS "createdAt",
       g.updated_at AS "updatedAt",
       gs.id AS "gameStoreId",
       gs.store_id AS "storeId",
       s.name AS "storeName",
       gs.external_id AS "externalId",
       gs.store_url AS "storeUrl",
       ph.id AS "priceId",
       ph.currency,
       ph.initial_price AS "initialPrice",
       ph.final_price AS "finalPrice",
       ph.discount_percent AS "discountPercent",
       ph.recorded_at AS "recordedAt"
     FROM games g
     INNER JOIN game_stores gs ON gs.game_id = g.id
     INNER JOIN stores s ON s.id = gs.store_id
     LEFT JOIN LATERAL (
       SELECT id, currency, initial_price, final_price, discount_percent, recorded_at
       FROM price_history
       WHERE game_store_id = gs.id
       ORDER BY recorded_at DESC
       LIMIT 1
     ) ph ON true
     ORDER BY g.created_at DESC`,
  )

  return groupGameStoreRows(rows)
}

// Busca um jogo específico pelo UUID interno, incluindo o histórico completo de preços
export async function findGameByIdWithPrices(
  gameId: string,
): Promise<GameDetails | null> {
  const { rows } = await pool.query<GameWithStoreRow>(
    `SELECT
       g.id AS "gameId",
       g.title,
       g.slug,
       g.image_url AS "imageUrl",
       g.created_at AS "createdAt",
       g.updated_at AS "updatedAt",
       gs.id AS "gameStoreId",
       gs.store_id AS "storeId",
       s.name AS "storeName",
       gs.external_id AS "externalId",
       gs.store_url AS "storeUrl",
       NULL AS "priceId",
       NULL AS currency,
       NULL AS "initialPrice",
       NULL AS "finalPrice",
       NULL AS "discountPercent",
       NULL AS "recordedAt"
     FROM games g
     INNER JOIN game_stores gs ON gs.game_id = g.id
     INNER JOIN stores s ON s.id = gs.store_id
     WHERE g.id = $1`,
    [gameId],
  )

  const [game] = groupGameStoreRows(rows)
  if (!game) {
    return null
  }

  // Busca o histórico de todas as lojas desse jogo em uma única query
  const storeIds = game.stores.map((store) => store.id)
  const { rows: historyRows } = await pool.query<PriceHistoryRow>(
    `SELECT
       id,
       game_store_id AS "gameStoreId",
       currency,
       initial_price AS "initialPrice",
       final_price AS "finalPrice",
       discount_percent AS "discountPercent",
       recorded_at AS "recordedAt"
     FROM price_history
     WHERE game_store_id = ANY($1::uuid[])
     ORDER BY recorded_at DESC`,
    [storeIds],
  )

  const historyByStoreId = new Map<string, GamePriceRecord[]>()
  for (const row of historyRows) {
    const records = historyByStoreId.get(row.gameStoreId) ?? []
    records.push(
      mapPriceRecord(
        row.id,
        row.currency,
        row.initialPrice,
        row.finalPrice,
        row.discountPercent,
        row.recordedAt,
      ),
    )
    historyByStoreId.set(row.gameStoreId, records)
  }

  game.stores = game.stores.map((store): GameStoreRecord => {
    const history = historyByStoreId.get(store.id) ?? []
    return {
      ...store,
      latestPrice: history[0] ?? null,
      priceHistory: history,
    }
  })

  return game
}

// Remove um jogo pelo UUID (game_stores e price_history são apagados via ON DELETE CASCADE)
export async function deleteGameById(gameId: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    "DELETE FROM games WHERE id = $1",
    [gameId],
  )

  return (rowCount ?? 0) > 0
}


//adicionando comentário para testar o github flow
//não vou vazar nada do dotenv