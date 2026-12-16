import { Router } from "express"
import { requireAuth } from "../auth/auth.middleware.js"
import { getGamePrices, refreshPrices } from "./prices.controller.js"

export const pricesRouter = Router()

pricesRouter.get("/:gameId", getGamePrices)
pricesRouter.post("/:gameId/refresh", requireAuth, refreshPrices)
