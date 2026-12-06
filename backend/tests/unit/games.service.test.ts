import { describe, it, expect, vi, beforeEach } from "vitest"
import type { GameDetails } from "../../src/modules/games/games.types.js"

// Fazemos mock do cliente da Steam e do repositório para testar apenas as regras do service,
// sem precisar de conexão real com a internet ou PostgreSQL.
vi.mock("../../src/integrations/steam/steam.client.js", () => ({
  searchSteamGames: vi.fn(),
  getSteamGameDetails: vi.fn(),
}))

vi.mock("../../src/modules/games/games.repository.js", () => ({
  findGameStoreByExternalId: vi.fn(),
  createGameWithInitialPrice: vi.fn(),
  insertPriceHistory: vi.fn(),
  findAllGamesWithLatestPrice: vi.fn(),
  findGameByIdWithPrices: vi.fn(),
  deleteGameById: vi.fn(),
}))

import {
  getSteamGameDetails,
  searchSteamGames,
} from "../../src/integrations/steam/steam.client.js"
import {
  createGameWithInitialPrice,
  deleteGameById,
  findGameByIdWithPrices,
  findGameStoreByExternalId,
  insertPriceHistory,
} from "../../src/modules/games/games.repository.js"
import {
  getGameById,
  getSteamGamePreview,
  registerGame,
  removeGame,
  searchGamesInStore,
} from "../../src/modules/games/games.service.js"

const sampleGameDetails: GameDetails = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Ação & Aventura: Special Edition",
  slug: "acao-aventura-special-edition",
  imageUrl: "https://cdn.example.com/game.jpg",
  createdAt: new Date("2026-01-01T00:00:00Z"),
  updatedAt: new Date("2026-01-01T00:00:00Z"),
  stores: [
    {
      id: "22222222-2222-4222-8222-222222222222",
      storeId: "steam",
      storeName: "Steam",
      externalId: "1245620",
      storeUrl: "https://store.steampowered.com/app/1245620",
      latestPrice: {
        id: "1",
        currency: "BRL",
        initialPrice: 229.9,
        finalPrice: 160.93,
        discountPercent: 30,
        recordedAt: new Date("2026-01-01T00:00:00Z"),
      },
      priceHistory: [],
    },
  ],
}

describe("Games Service", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe("searchGamesInStore", () => {
    it("should reject blank search queries with 400 AppError", async () => {
      await expect(searchGamesInStore("   ")).rejects.toEqual({
        message: "Search query parameter 'q' is required",
        statusCode: 400,
        isOperational: true,
      })

      expect(searchSteamGames).not.toHaveBeenCalled()
    })

    it("should trim query and delegate to Steam integration", async () => {
      vi.mocked(searchSteamGames).mockResolvedValue([])

      await searchGamesInStore("  elden ring  ")

      expect(searchSteamGames).toHaveBeenCalledWith("elden ring")
    })
  })

  describe("registerGame", () => {
    it("should reject unsupported stores with 400 AppError", async () => {
      await expect(
        registerGame({ storeId: "epic", externalId: "1245620" }),
      ).rejects.toEqual({
        message: "Unsupported store. Currently supported: steam",
        statusCode: 400,
        isOperational: true,
      })
    })

    it("should reject non-numeric Steam AppIDs with 400 AppError", async () => {
      await expect(
        registerGame({ storeId: "steam", externalId: "abc123" }),
      ).rejects.toEqual({
        message: "Invalid Steam AppID",
        statusCode: 400,
        isOperational: true,
      })
    })

    it("should throw 404 AppError when game is not found on Steam", async () => {
      vi.mocked(getSteamGameDetails).mockResolvedValue(null)

      await expect(
        registerGame({ storeId: "steam", externalId: "99999999" }),
      ).rejects.toEqual({
        message: "Game not found on Steam",
        statusCode: 404,
        isOperational: true,
      })
    })

    it("should create a new game with normalized slug when not registered yet", async () => {
      vi.mocked(getSteamGameDetails).mockResolvedValue({
        externalId: "1245620",
        title: "Ação & Aventura: Special Edition",
        imageUrl: "https://cdn.example.com/game.jpg",
        storeUrl: "https://store.steampowered.com/app/1245620",
        currency: "BRL",
        initialPrice: 229.9,
        finalPrice: 160.93,
        discountPercent: 30,
        isFree: false,
      })
      vi.mocked(findGameStoreByExternalId).mockResolvedValue(null)
      vi.mocked(createGameWithInitialPrice).mockResolvedValue(
        sampleGameDetails.id,
      )
      vi.mocked(findGameByIdWithPrices).mockResolvedValue(sampleGameDetails)

      const result = await registerGame({
        storeId: "STEAM",
        externalId: " 1245620 ",
      })

      expect(result).toEqual({ created: true, game: sampleGameDetails })
      expect(createGameWithInitialPrice).toHaveBeenCalledWith({
        title: "Ação & Aventura: Special Edition",
        slug: "acao-aventura-special-edition",
        imageUrl: "https://cdn.example.com/game.jpg",
        storeId: "steam",
        externalId: "1245620",
        storeUrl: "https://store.steampowered.com/app/1245620",
        currency: "BRL",
        initialPrice: 229.9,
        finalPrice: 160.93,
        discountPercent: 30,
      })
      expect(insertPriceHistory).not.toHaveBeenCalled()
    })

    it("should record a new price snapshot without duplicating an existing game", async () => {
      vi.mocked(getSteamGameDetails).mockResolvedValue({
        externalId: "1245620",
        title: "Ação & Aventura: Special Edition",
        imageUrl: "https://cdn.example.com/game.jpg",
        storeUrl: "https://store.steampowered.com/app/1245620",
        currency: "BRL",
        initialPrice: 229.9,
        finalPrice: 114.95,
        discountPercent: 50,
        isFree: false,
      })
      vi.mocked(findGameStoreByExternalId).mockResolvedValue({
        id: "22222222-2222-4222-8222-222222222222",
        gameId: sampleGameDetails.id,
      })
      vi.mocked(findGameByIdWithPrices).mockResolvedValue(sampleGameDetails)

      const result = await registerGame({
        storeId: "steam",
        externalId: "1245620",
      })

      expect(result).toEqual({ created: false, game: sampleGameDetails })
      expect(createGameWithInitialPrice).not.toHaveBeenCalled()
      expect(insertPriceHistory).toHaveBeenCalledWith({
        gameStoreId: "22222222-2222-4222-8222-222222222222",
        currency: "BRL",
        initialPrice: 229.9,
        finalPrice: 114.95,
        discountPercent: 50,
      })
    })
  })

  describe("getGameById", () => {
    it("should reject invalid UUID format with 400 AppError", async () => {
      await expect(getGameById("invalid-uuid")).rejects.toEqual({
        message: "Invalid game ID format",
        statusCode: 400,
        isOperational: true,
      })

      expect(findGameByIdWithPrices).not.toHaveBeenCalled()
    })

    it("should throw 404 AppError when game does not exist", async () => {
      vi.mocked(findGameByIdWithPrices).mockResolvedValue(null)

      await expect(getGameById(sampleGameDetails.id)).rejects.toEqual({
        message: "Game not found",
        statusCode: 404,
        isOperational: true,
      })
    })

    it("should return game details for a valid existing UUID", async () => {
      vi.mocked(findGameByIdWithPrices).mockResolvedValue(sampleGameDetails)

      const result = await getGameById(sampleGameDetails.id)

      expect(result).toEqual(sampleGameDetails)
    })
  })

  describe("removeGame", () => {
    it("should reject invalid UUID format with 400 AppError", async () => {
      await expect(removeGame("invalid-uuid")).rejects.toEqual({
        message: "Invalid game ID format",
        statusCode: 400,
        isOperational: true,
      })

      expect(deleteGameById).not.toHaveBeenCalled()
    })

    it("should throw 404 AppError when game does not exist", async () => {
      vi.mocked(deleteGameById).mockResolvedValue(false)

      await expect(removeGame(sampleGameDetails.id)).rejects.toEqual({
        message: "Game not found",
        statusCode: 404,
        isOperational: true,
      })
    })

    it("should delete game when UUID exists", async () => {
      vi.mocked(deleteGameById).mockResolvedValue(true)

      await expect(removeGame(sampleGameDetails.id)).resolves.toBeUndefined()
      expect(deleteGameById).toHaveBeenCalledWith(sampleGameDetails.id)
    })
  })

  describe("getSteamGamePreview", () => {
    it("should reject non-numeric Steam AppIDs with 400 AppError", async () => {
      await expect(getSteamGamePreview("abc")).rejects.toEqual({
        message: "Invalid Steam AppID",
        statusCode: 400,
        isOperational: true,
      })
    })

    it("should throw 404 AppError when game is not found on Steam", async () => {
      vi.mocked(getSteamGameDetails).mockResolvedValue(null)

      await expect(getSteamGamePreview("999999")).rejects.toEqual({
        message: "Game not found on Steam",
        statusCode: 404,
        isOperational: true,
      })
    })

    it("should return Steam game details without persisting to database", async () => {
      const steamGame = {
        externalId: "1245620",
        title: "ELDEN RING",
        imageUrl: "https://cdn.example.com/elden.jpg",
        storeUrl: "https://store.steampowered.com/app/1245620",
        currency: "BRL",
        initialPrice: 229.9,
        finalPrice: 160.93,
        discountPercent: 30,
        isFree: false,
      }
      vi.mocked(getSteamGameDetails).mockResolvedValue(steamGame)

      const result = await getSteamGamePreview(" 1245620 ")

      expect(result).toEqual(steamGame)
      expect(createGameWithInitialPrice).not.toHaveBeenCalled()
    })
  })
})
