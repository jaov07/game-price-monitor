import { Router } from "express"
import {
  createAlert,
  deleteAlert,
  getAlertsByGame,
} from "./alerts.controller.js"

export const alertsRouter = Router()

alertsRouter.post("/", createAlert)
alertsRouter.get("/game/:gameId", getAlertsByGame)
alertsRouter.delete("/:id", deleteAlert)
