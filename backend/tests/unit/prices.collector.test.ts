import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("../../src/integrations/steam/steam.client.js", () => ({
  getSteamGameDetails: vi.fn(),
}))

vi.mock("../../src/modules/games/games.repository.js", () => ({
  insertPriceHistory: vi.fn(),
}))

vi.mock("../../src/modules/prices/prices.repository.js", () => ({
  findAllStoresForCollection: vi.fn(),
}))

vi.mock("../../src/modules/alerts/alerts.repository.js", () => ({
  triggerMatchingAlerts: vi.fn().mockResolvedValue([]),
}))

vi.mock("../../src/modules/alerts/alerts.notifier.js", () => ({
  notifyTriggeredAlerts: vi.fn().mockResolvedValue(undefined),
}))

import { getSteamGameDetails } from "../../src/integrations/steam/steam.client.js"
import { insertPriceHistory } from "../../src/modules/games/games.repository.js"
import { findAllStoresForCollection } from "../../src/modules/prices/prices.repository.js"
import { triggerMatchingAlerts } from "../../src/modules/alerts/alerts.repository.js"
import { notifyTriggeredAlerts } from "../../src/modules/alerts/alerts.notifier.js"
import { collectSteamPrices } from "../../src/modules/prices/prices.collector.js"

describe("Prices Collector", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("should collect and insert updated prices for all registered steam games", async () => {
    vi.mocked(findAllStoresForCollection).mockResolvedValue([
      {
        id: "gs-1",
        gameId: "game-1",
        storeId: "steam",
        storeName: "Steam",
        externalId: "1245620",
        storeUrl: "https://store.steampowered.com/app/1245620",
      },
      {
        id: "gs-2",
        gameId: "game-2",
        storeId: "steam",
        storeName: "Steam",
        externalId: "367520",
        storeUrl: "https://store.steampowered.com/app/367520",
      },
    ])

    vi.mocked(getSteamGameDetails)
      .mockResolvedValueOnce({
        externalId: "1245620",
        title: "ELDEN RING",
        imageUrl: "https://cdn.example.com/elden.jpg",
        storeUrl: "https://store.steampowered.com/app/1245620",
        currency: "BRL",
        initialPrice: 229.9,
        finalPrice: 229.9,
        discountPercent: 0,
        isFree: false,
      })
      .mockResolvedValueOnce({
        externalId: "367520",
        title: "Hollow Knight",
        imageUrl: "https://cdn.example.com/hk.jpg",
        storeUrl: "https://store.steampowered.com/app/367520",
        currency: "BRL",
        initialPrice: 46.99,
        finalPrice: 23.49,
        discountPercent: 50,
        isFree: false,
      })

    vi.mocked(triggerMatchingAlerts).mockResolvedValueOnce([
      {
        id: "alert-1",
        userId: "user-1",
        gameId: "game-2",
        targetPrice: 25,
        status: "triggered",
        triggeredAt: new Date("2026-12-16T00:00:00Z"),
        createdAt: new Date("2026-12-16T00:00:00Z"),
      },
    ])

    const summary = await collectSteamPrices(0)

    expect(summary).toEqual({ total: 2, updated: 2, failed: 0 })
    expect(insertPriceHistory).toHaveBeenCalledTimes(2)
    expect(insertPriceHistory).toHaveBeenNthCalledWith(1, {
      gameStoreId: "gs-1",
      currency: "BRL",
      initialPrice: 229.9,
      finalPrice: 229.9,
      discountPercent: 0,
    })
    expect(insertPriceHistory).toHaveBeenNthCalledWith(2, {
      gameStoreId: "gs-2",
      currency: "BRL",
      initialPrice: 46.99,
      finalPrice: 23.49,
      discountPercent: 50,
    })
    expect(triggerMatchingAlerts).toHaveBeenCalledWith("game-1", 229.9)
    expect(triggerMatchingAlerts).toHaveBeenCalledWith("game-2", 23.49)
    expect(notifyTriggeredAlerts).toHaveBeenCalledTimes(1)
    expect(notifyTriggeredAlerts).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ id: "alert-1" })]),
      {
        title: "ELDEN RING",
        currency: "BRL",
        currentPrice: 229.9,
        storeUrl: "https://store.steampowered.com/app/1245620",
      },
    )
  })

  it("should keep collecting when alert notification fails", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    vi.mocked(findAllStoresForCollection).mockResolvedValue([
      {
        id: "gs-1",
        gameId: "game-1",
        storeId: "steam",
        storeName: "Steam",
        externalId: "1245620",
        storeUrl: "https://store.steampowered.com/app/1245620",
      },
    ])
    vi.mocked(getSteamGameDetails).mockResolvedValue({
      externalId: "1245620",
      title: "ELDEN RING",
      imageUrl: "https://cdn.example.com/elden.jpg",
      storeUrl: "https://store.steampowered.com/app/1245620",
      currency: "BRL",
      initialPrice: 229.9,
      finalPrice: 229.9,
      discountPercent: 0,
      isFree: false,
    })
    vi.mocked(triggerMatchingAlerts).mockResolvedValueOnce([
      {
        id: "alert-2",
        userId: "user-1",
        gameId: "game-1",
        targetPrice: 250,
        status: "triggered",
        triggeredAt: new Date("2026-12-16T00:00:00Z"),
        createdAt: new Date("2026-12-16T00:00:00Z"),
      },
    ])
    vi.mocked(notifyTriggeredAlerts).mockRejectedValueOnce(new Error("Discord down"))

    const summary = await collectSteamPrices(0)

    expect(summary).toEqual({ total: 1, updated: 1, failed: 0 })
    expect(consoleSpy).toHaveBeenCalledWith(
      "Failed to notify triggered alerts:",
      "Discord down",
    )
    consoleSpy.mockRestore()
  })

  it("should isolate individual errors and continue updating remaining games", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})

    vi.mocked(findAllStoresForCollection).mockResolvedValue([
      {
        id: "gs-1",
        gameId: "game-1",
        storeId: "steam",
        storeName: "Steam",
        externalId: "1245620",
        storeUrl: "https://store.steampowered.com/app/1245620",
      },
      {
        id: "gs-2",
        gameId: "game-2",
        storeId: "steam",
        storeName: "Steam",
        externalId: "367520",
        storeUrl: "https://store.steampowered.com/app/367520",
      },
    ])

    vi.mocked(getSteamGameDetails)
      .mockRejectedValueOnce(new Error("Steam API timed out"))
      .mockResolvedValueOnce({
        externalId: "367520",
        title: "Hollow Knight",
        imageUrl: "https://cdn.example.com/hk.jpg",
        storeUrl: "https://store.steampowered.com/app/367520",
        currency: "BRL",
        initialPrice: 46.99,
        finalPrice: 23.49,
        discountPercent: 50,
        isFree: false,
      })

    const summary = await collectSteamPrices(0)

    expect(summary).toEqual({ total: 2, updated: 1, failed: 1 })
    expect(insertPriceHistory).toHaveBeenCalledTimes(1)
    expect(consoleSpy).toHaveBeenCalledTimes(1)

    consoleSpy.mockRestore()
  })

  it("should count game as failed when steam returns null", async () => {
    vi.mocked(findAllStoresForCollection).mockResolvedValue([
      {
        id: "gs-1",
        gameId: "game-1",
        storeId: "steam",
        storeName: "Steam",
        externalId: "999999",
        storeUrl: "https://store.steampowered.com/app/999999",
      },
    ])

    vi.mocked(getSteamGameDetails).mockResolvedValue(null)

    const summary = await collectSteamPrices(0)

    expect(summary).toEqual({ total: 1, updated: 0, failed: 1 })
    expect(insertPriceHistory).not.toHaveBeenCalled()
  })
})
