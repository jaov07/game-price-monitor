import { NextFunction, Request, Response } from "express";
import { searchGamesInStore } from "./games.service.js";

export async function searchGames(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const rawQuery = typeof req.query.q === "string" ? req.query.q : ""
        const games = await searchGamesInStore(rawQuery)
        return res.status(200).json({
            status: "ok",
            data: games,
        })
    } catch (error) {
        next(error)
    }
}