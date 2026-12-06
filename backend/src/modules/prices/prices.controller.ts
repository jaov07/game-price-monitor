import type { NextFunction, Request, Response } from "express"
import { getGamePriceHistory, refreshGamePrices } from "./prices.service.js"

// GET /api/prices/:gameId
export async function getGamePrices(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const gameId = typeof req.params.gameId === "string" ? req.params.gameId : ""
    const data = await getGamePriceHistory(gameId)

    return res.status(200).json({
      status: "ok",
      data,
    })
  } catch (error) {
    next(error)
  }
}

// POST /api/prices/:gameId/refresh
export async function refreshPrices(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const gameId = typeof req.params.gameId === "string" ? req.params.gameId : ""
    const data = await refreshGamePrices(gameId)

    return res.status(200).json({
      status: "ok",
      data,
    })
  } catch (error) {
    next(error)
  }
}
