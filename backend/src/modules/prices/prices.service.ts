import { createAppError } from "../../shared/errors/app-error.js"
import { getSteamGameDetails } from "../../integrations/steam/steam.client.js"
import { insertPriceHistory } from "../games/games.repository.js"
import { triggerMatchingAlerts } from "../alerts/alerts.repository.js"
import { notifyTriggeredAlerts } from "../alerts/alerts.notifier.js"
import {
  findGameStoresByGameId,
  findPriceHistoryByGameStoreId,
  findPriceStatsByGameStoreId,
  gameExistsById,
} from "./prices.repository.js"
import type {
  GamePricesResponse,
  GameStoreTarget,
  StorePriceSummary,
} from "./prices.types.js"

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Helper interno para não repetir validação de UUID e checagem de 404 nos dois serviços
async function loadValidatedGameStores(
  rawGameId: string,
): Promise<{ gameId: string; stores: GameStoreTarget[] }> {
  const gameId = rawGameId.trim()

  if (!UUID_REGEX.test(gameId)) {
    throw createAppError("Invalid game ID format", 400)
  }

  const exists = await gameExistsById(gameId)
  if (!exists) {
    throw createAppError("Game not found", 404)
  }

  const stores = await findGameStoresByGameId(gameId)
  return { gameId, stores }
}

// Retorna preço atual, estatísticas (menor/maior preço) e histórico por loja
export async function getGamePriceHistory(
  rawGameId: string,
): Promise<GamePricesResponse> {
  const { gameId, stores } = await loadValidatedGameStores(rawGameId)

  // Promise.all executa as consultas de estatísticas e histórico em paralelo
  const summaries: StorePriceSummary[] = await Promise.all(
    stores.map(async (store) => {
      const [stats, history] = await Promise.all([
        findPriceStatsByGameStoreId(store.id),
        findPriceHistoryByGameStoreId(store.id),
      ])

      return {
        storeId: store.storeId,
        storeName: store.storeName,
        externalId: store.externalId,
        storeUrl: store.storeUrl,
        currentPrice: history[0] ?? null,
        stats,
        history,
      }
    }),
  )

  return {
    gameId,
    stores: summaries,
  }
}

// Consulta o preço atualizado na loja externa e grava uma nova observação no histórico
export async function refreshGamePrices(
  rawGameId: string,
): Promise<GamePricesResponse> {
  const { gameId, stores } = await loadValidatedGameStores(rawGameId)

  for (const store of stores) {
    if (store.storeId === "steam") {
      const steamDetails = await getSteamGameDetails(store.externalId)

      if (steamDetails) {
        await insertPriceHistory({
          gameStoreId: store.id,
          currency: steamDetails.currency,
          initialPrice: steamDetails.initialPrice,
          finalPrice: steamDetails.finalPrice,
          discountPercent: steamDetails.discountPercent,
        })
        const triggeredAlerts = await triggerMatchingAlerts(
          gameId,
          steamDetails.finalPrice,
        )
        try {
          await notifyTriggeredAlerts(triggeredAlerts, {
            title: steamDetails.title,
            currency: steamDetails.currency,
            currentPrice: steamDetails.finalPrice,
            storeUrl: steamDetails.storeUrl,
          })
        } catch (error) {
          console.error(
            "Failed to notify triggered alerts:",
            error instanceof Error ? error.message : error,
          )
        }
      }
    }
  }

  // Devolve o resumo já com a nova cotação incluída
  return getGamePriceHistory(gameId)
}
