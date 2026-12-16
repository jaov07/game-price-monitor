import cookieParser from "cookie-parser"
import express from "express"
import { rateLimit } from "express-rate-limit"
import helmet from "helmet"
import { errorHandler } from "./shared/middlewares/error-handler.js"
import { corsMiddleware } from "./shared/middlewares/cors.js"
import { authRouter } from "./modules/auth/auth.routes.js"
import { gamesRouter } from "./modules/games/games.routes.js"
import { pricesRouter } from "./modules/prices/prices.routes.js"
import { alertsRouter } from "./modules/alerts/alerts.routes.js"

const app = express()

// Helmet aplica headers de segurança; cookieParser lê o cookie HttpOnly da sessão
app.use(helmet())
app.use(corsMiddleware)
app.use(cookieParser())
app.use(express.json())

// Limite geral da API e limite mais rígido para autenticação
const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
})

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
})

// Rota de verificação de integridade da API
app.get("/health", (req, res) => {
  return res.status(200).json({
    status: "ok",
    message: "GamePriceMonitor API is running",
  })
})

app.use("/api", apiRateLimiter)
app.use("/api/auth", authRateLimiter, authRouter)
app.use("/api/games", gamesRouter)
app.use("/api/prices", pricesRouter)
app.use("/api/alerts", alertsRouter)

// O middleware de tratamento de erros deve vir após todas as rotas
app.use(errorHandler)

export default app
