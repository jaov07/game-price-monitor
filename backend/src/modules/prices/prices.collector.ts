import { setTimeout as delay } from "node:timers/promises"
import { getSteamGameDetails } from "../../integrations/steam/steam.client.js"
import { insertPriceHistory } from "../games/games.repository.js"
import { triggerMatchingAlerts } from "../alerts/alerts.repository.js"
import { notifyTriggeredAlerts } from "../alerts/alerts.notifier.js"
import { findAllStoresForCollection } from "./prices.repository.js"

export interface PriceCollectionSummary {
  total: number
  updated: number
  failed: number
}

// Executa uma rodada completa de coleta sequencial respeitando o rate limit da Steam
export async function collectSteamPrices(
  delayMs = 1200,
): Promise<PriceCollectionSummary> {
  const targets = await findAllStoresForCollection("steam")

  let updated = 0
  let failed = 0

  for (let index = 0; index < targets.length; index++) {
    const target = targets[index]

    try {
      const details = await getSteamGameDetails(target.externalId)

      if (!details) {
        failed++
      } else {
        await insertPriceHistory({
          gameStoreId: target.id,
          currency: details.currency,
          initialPrice: details.initialPrice,
          finalPrice: details.finalPrice,
          discountPercent: details.discountPercent,
        })

        const triggeredAlerts = await triggerMatchingAlerts(
          target.gameId,
          details.finalPrice,
        )
        if (triggeredAlerts.length > 0) {
          console.log(
            `Triggered ${triggeredAlerts.length} alert(s) for game ${target.gameId}`,
          )

          try {
            await notifyTriggeredAlerts(triggeredAlerts, {
              title: details.title,
              currency: details.currency,
              currentPrice: details.finalPrice,
              storeUrl: details.storeUrl,
            })
          } catch (error) {
            console.error(
              "Failed to notify triggered alerts:",
              error instanceof Error ? error.message : error,
            )
          }
        }

        updated++
      }
    } catch (error) {
      failed++
      console.error(
        `Failed to collect price for Steam AppID ${target.externalId}:`,
        error instanceof Error ? error.message : error,
      )
    }

    // Aplica pausa entre requisições, exceto após o último item da fila
    const hasNext = index < targets.length - 1
    if (hasNext && delayMs > 0) {
      await delay(delayMs)
    }
  }

  return {
    total: targets.length,
    updated,
    failed,
  }
}

// Agenda execuções periódicas com trava em memória para impedir rodadas sobrepostas
export function startPriceCollectorScheduler(
  intervalMs: number,
  delayMs = 1200,
): () => void {
  let isRunning = false

  const runSafely = async () => {
    if (isRunning) {
      console.warn("Skipping price collection: previous run is still active")
      return
    }

    isRunning = true
    try {
      const summary = await collectSteamPrices(delayMs)
      console.log(
        `Price collection finished: total=${summary.total}, updated=${summary.updated}, failed=${summary.failed}`,
      )
    } catch (error) {
      console.error("Price collection cycle failed:", error)
    } finally {
      isRunning = false
    }
  }

  // Não dispara imediatamente no boot para não bater na Steam a cada reload do tsx watch
  const timer = setInterval(() => {
    void runSafely()
  }, intervalMs)

  // Evita que o timer segure o processo aberto caso o servidor precise encerrar
  timer.unref()

  return () => {
    clearInterval(timer)
  }
}
