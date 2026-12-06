import { createAppError } from "../../shared/errors/app-error.js"
import {
  getSteamGameDetails,
  searchSteamGames,
} from "../../integrations/steam/steam.client.js"
import type {
  NormalizedGameDetails,
  NormalizedGameSearchResult,
} from "../../integrations/steam/steam.types.js"
import {
  createGameWithInitialPrice,
  deleteGameById,
  findAllGamesWithLatestPrice,
  findGameByIdWithPrices,
  findGameStoreByExternalId,
  insertPriceHistory,
} from "./games.repository.js"
import type {
  GameDetails,
  RegisterGameInput,
  RegisterGameResult,
} from "./games.types.js"

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Gera uma URL amigável (slug) a partir do título do jogo
function slugifyTitle(title: string, fallbackId: string): string {
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

  return slug || `game-${fallbackId}`
}

// Pesquisa jogos na Steam em tempo real pelo nome
export async function searchGamesInStore(
  query: string,
): Promise<NormalizedGameSearchResult[]> {
  const normalizedQuery = query.trim()

  if (!normalizedQuery) {
    throw createAppError("Search query parameter 'q' is required", 400)
  }

  return searchSteamGames(normalizedQuery)
}

// Registra um jogo selecionado pelo usuário no banco de dados com seu preço inicial
export async function registerGame(
  input: RegisterGameInput,
): Promise<RegisterGameResult> {
  const storeId = input.storeId.trim().toLowerCase()
  const externalId = input.externalId.trim()

  if (storeId !== "steam") {
    throw createAppError("Unsupported store. Currently supported: steam", 400)
  }

  if (!externalId || !/^\d+$/.test(externalId)) {
    throw createAppError("Invalid Steam AppID", 400)
  }

  const steamDetails = await getSteamGameDetails(externalId)
  if (!steamDetails) {
    throw createAppError("Game not found on Steam", 404)
  }

  // Se o jogo já existir para essa loja, apenas registra a cotação atual no histórico
  const existingGameStore = await findGameStoreByExternalId(
    storeId,
    steamDetails.externalId,
  )

  if (existingGameStore) {
    await insertPriceHistory({
      gameStoreId: existingGameStore.id,
      currency: steamDetails.currency,
      initialPrice: steamDetails.initialPrice,
      finalPrice: steamDetails.finalPrice,
      discountPercent: steamDetails.discountPercent,
    })

    const existingGame = await findGameByIdWithPrices(existingGameStore.gameId)
    if (!existingGame) {
      throw createAppError("Registered game could not be loaded", 500)
    }

    return {
      created: false,
      game: existingGame,
    }
  }

  // Caso seja um jogo novo, cria o jogo, o vínculo com a loja e o primeiro preço em transação
  const gameId = await createGameWithInitialPrice({
    title: steamDetails.title,
    slug: slugifyTitle(steamDetails.title, steamDetails.externalId),
    imageUrl: steamDetails.imageUrl,
    storeId,
    externalId: steamDetails.externalId,
    storeUrl: steamDetails.storeUrl,
    currency: steamDetails.currency,
    initialPrice: steamDetails.initialPrice,
    finalPrice: steamDetails.finalPrice,
    discountPercent: steamDetails.discountPercent,
  })

  const createdGame = await findGameByIdWithPrices(gameId)
  if (!createdGame) {
    throw createAppError("Created game could not be loaded", 500)
  }

  return {
    created: true,
    game: createdGame,
  }
}

// Lista todos os jogos monitorados com o preço mais recente de cada loja
export async function listRegisteredGames(): Promise<GameDetails[]> {
  return findAllGamesWithLatestPrice()
}

// Busca os detalhes completos e histórico de preços de um jogo pelo UUID interno
export async function getGameById(gameId: string): Promise<GameDetails> {
  const normalizedId = gameId.trim()

  if (!UUID_REGEX.test(normalizedId)) {
    throw createAppError("Invalid game ID format", 400)
  }

  const game = await findGameByIdWithPrices(normalizedId)
  if (!game) {
    throw createAppError("Game not found", 404)
  }

  return game
}

// Consulta detalhes de um jogo direto na Steam sem salvar no banco
export async function getSteamGamePreview(
  rawAppId: string,
): Promise<NormalizedGameDetails> {
  const appId = rawAppId.trim()

  if (!appId || !/^\d+$/.test(appId)) {
    throw createAppError("Invalid Steam AppID", 400)
  }

  const details = await getSteamGameDetails(appId)
  if (!details) {
    throw createAppError("Game not found on Steam", 404)
  }

  return details
}

// Remove um jogo monitorado pelo UUID interno
export async function removeGame(gameId: string): Promise<void> {
  const normalizedId = gameId.trim()

  if (!UUID_REGEX.test(normalizedId)) {
    throw createAppError("Invalid game ID format", 400)
  }

  const deleted = await deleteGameById(normalizedId)
  if (!deleted) {
    throw createAppError("Game not found", 404)
  }
}