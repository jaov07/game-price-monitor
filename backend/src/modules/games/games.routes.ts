import { Router } from "express"
import {
  createGame,
  deleteGame,
  getGame,
  listGames,
  searchGames,
} from "./games.controller.js"

export const gamesRouter = Router()

// ATENÇÃO À ORDEM: rotas fixas (/search) DEVEM vir antes de rotas dinâmicas (/:id)
gamesRouter.get("/search", searchGames)
gamesRouter.get("/", listGames)
gamesRouter.post("/", createGame)
gamesRouter.get("/:id", getGame)
gamesRouter.delete("/:id", deleteGame)
