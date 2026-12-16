import type { NextFunction, Request, Response } from "express"
import {
  createPriceAlert,
  listGameAlerts,
  removeAlert,
} from "./alerts.service.js"

// POST /api/alerts
export async function createAlert(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>
    const gameId = typeof body.gameId === "string" ? body.gameId : ""
    const targetPrice =
      typeof body.targetPrice === "number"
        ? body.targetPrice
        : typeof body.targetPrice === "string" && body.targetPrice.trim() !== ""
          ? Number(body.targetPrice)
          : NaN

    const alert = await createPriceAlert({ gameId, targetPrice })

    return res.status(201).json({
      status: "ok",
      data: alert,
    })
  } catch (error) {
    next(error)
  }
}

// GET /api/alerts/game/:gameId
export async function getAlertsByGame(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const gameId = typeof req.params.gameId === "string" ? req.params.gameId : ""
    const alerts = await listGameAlerts(gameId)

    return res.status(200).json({
      status: "ok",
      data: alerts,
    })
  } catch (error) {
    next(error)
  }
}

// DELETE /api/alerts/:id
export async function deleteAlert(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const alertId = typeof req.params.id === "string" ? req.params.id : ""
    await removeAlert(alertId)

    return res.status(204).send()
  } catch (error) {
    next(error)
  }
}
