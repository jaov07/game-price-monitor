import { env } from "./config/env.js"
import app from "./app.js"
import { pool } from "./shared/database/pool.js"
import { startPriceCollectorScheduler } from "./modules/prices/prices.collector.js"

const server = app.listen(env.port, () => {
  console.log(`Server running on port ${env.port}`)
})

const stopCollector = startPriceCollectorScheduler(
  env.priceCollectionIntervalMs,
  env.priceCollectionDelayMs,
)

// Encerramento gracioso para fechar servidor HTTP, timer do coletor e pool do banco
function shutdown() {
  stopCollector()
  server.close(() => {
    void pool.end().finally(() => {
      process.exit(0)
    })
  })
}

process.on("SIGINT", shutdown)
process.on("SIGTERM", shutdown)
