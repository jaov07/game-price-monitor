import express from "express"
import { errorHandler } from "./shared/middlewares/error-handler.js"
import { corsMiddleware } from "./shared/middlewares/cors.js"
import { gamesRouter } from "./modules/games/games.routes.js"
import { pricesRouter } from "./modules/prices/prices.routes.js"
import { alertsRouter } from "./modules/alerts/alerts.routes.js"

const app = express()

app.use(corsMiddleware)
app.use(express.json())
// Rota de verificação de integridade da API
app.get("/health", (req, res) => {
  return res.status(200).json({
    status: "ok",
    message: "GamePriceMonitor API is running",
  })
})


app.use("/api/games", gamesRouter)
app.use("/api/prices", pricesRouter)
app.use("/api/alerts", alertsRouter)

// O middleware de tratamento de erros deve vir após todas as rotas
app.use(errorHandler)

export default app
