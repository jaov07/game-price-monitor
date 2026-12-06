import type { NextFunction, Request, Response } from "express"
import {
  getGameById,
  getSteamGamePreview,
  listRegisteredGames,
  registerGame,
  removeGame,
  searchGamesInStore,
} from "./games.service.js"

// Pesquisa jogos na loja externa pelo parâmetro ?q=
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

// Cadastra um jogo selecionado no banco (ou registra novo preço se já existir)
export async function createGame(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>

    // Aceita 'store' ou 'storeId' no corpo da requisição, assumindo 'steam' como padrão
    const rawStore =
      typeof body.store === "string"
        ? body.store
        : typeof body.storeId === "string"
          ? body.storeId
          : "steam"

    // Aceita externalId como string ou número (ex: "1245620" ou 1245620)
    const rawExternalId =
      typeof body.externalId === "string" || typeof body.externalId === "number"
        ? String(body.externalId)
        : ""

    const result = await registerGame({
      storeId: rawStore,
      externalId: rawExternalId,
    })

    const statusCode = result.created ? 201 : 200

    return res.status(statusCode).json({
      status: "ok",
      data: result.game,
    })
  } catch (error) {
    next(error)
  }
}

// Lista todos os jogos cadastrados com o preço mais recente
export async function listGames(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const games = await listRegisteredGames()

    return res.status(200).json({
      status: "ok",
      data: games,
    })
  } catch (error) {
    next(error)
  }
}

// Busca um jogo específico pelo UUID interno com seu histórico de preços
export async function getGame(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const gameId = typeof req.params.id === "string" ? req.params.id : ""
    const game = await getGameById(gameId)

    return res.status(200).json({
      status: "ok",
      data: game,
    })
  } catch (error) {
    next(error)
  }
}

// Remove um jogo monitorado pelo UUID interno
export async function deleteGame(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const gameId = typeof req.params.id === "string" ? req.params.id : ""
    await removeGame(gameId)

    return res.status(204).send()
  } catch (error) {
    next(error)
  }
}

// Pré-visualiza detalhes de um jogo na Steam sem cadastrar no banco
export async function previewSteamGame(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const appId = typeof req.params.appId === "string" ? req.params.appId : ""
    const game = await getSteamGamePreview(appId)

    return res.status(200).json({
      status: "ok",
      data: game,
    })
  } catch (error) {
    next(error)
  }
}
