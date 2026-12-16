import { Router } from "express"
import { requireAuth } from "../auth/auth.middleware.js"
import {
  createAlert,
  deleteAlert,
  getAlertsByGame,
} from "./alerts.controller.js"

export const alertsRouter = Router()

alertsRouter.post("/", requireAuth, createAlert)
alertsRouter.get("/game/:gameId", requireAuth, getAlertsByGame)
alertsRouter.delete("/:id", requireAuth, deleteAlert)
