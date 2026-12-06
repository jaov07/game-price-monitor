import { Router } from "express"
import { getGamePrices, refreshPrices } from "./prices.controller.js"

export const pricesRouter = Router()

pricesRouter.get("/:gameId", getGamePrices)
pricesRouter.post("/:gameId/refresh", refreshPrices)
