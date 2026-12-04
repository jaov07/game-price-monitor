import { Router } from "express";
import { searchGames } from "./games.controller.js";
export const gamesRouter = Router()
gamesRouter.get("/search", searchGames)