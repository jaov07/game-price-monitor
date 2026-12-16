import { Router } from "express"
import { requireAuth } from "../auth/auth.middleware.js"
import {
  createGame,
  deleteGame,
  getGame,
  listGames,
  previewSteamGame,
  searchGames,
} from "./games.controller.js"

export const gamesRouter = Router()

// ATENÇÃO À ORDEM: rotas fixas (/search, /steam/:appId) DEVEM vir antes de rotas dinâmicas (/:id)
gamesRouter.get("/search", searchGames)
gamesRouter.get("/steam/:appId", previewSteamGame)
gamesRouter.get("/", listGames)
gamesRouter.post("/", requireAuth, createGame)
gamesRouter.get("/:id", getGame)
gamesRouter.delete("/:id", requireAuth, deleteGame)
