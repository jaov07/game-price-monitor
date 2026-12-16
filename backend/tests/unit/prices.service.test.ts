import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("../../src/integrations/steam/steam.client.js", () => ({
  getSteamGameDetails: vi.fn(),
}))

vi.mock("../../src/modules/games/games.repository.js", () => ({
  insertPriceHistory: vi.fn(),
}))

vi.mock("../../src/modules/alerts/alerts.repository.js", () => ({
  triggerMatchingAlerts: vi.fn(),
}))

vi.mock("../../src/modules/alerts/alerts.notifier.js", () => ({
  notifyTriggeredAlerts: vi.fn(),
}))

vi.mock("../../src/modules/prices/prices.repository.js", () => ({
  gameExistsById: vi.fn(),
  findGameStoresByGameId: vi.fn(),
  findPriceStatsByGameStoreId: vi.fn(),
  findPriceHistoryByGameStoreId: vi.fn(),
}))

import { getSteamGameDetails } from "../../src/integrations/steam/steam.client.js"
import { insertPriceHistory } from "../../src/modules/games/games.repository.js"
import { triggerMatchingAlerts } from "../../src/modules/alerts/alerts.repository.js"
import { notifyTriggeredAlerts } from "../../src/modules/alerts/alerts.notifier.js"
import {
  findGameStoresByGameId,
  findPriceHistoryByGameStoreId,
  findPriceStatsByGameStoreId,
  gameExistsById,
} from "../../src/modules/prices/prices.repository.js"
import { refreshGamePrices } from "../../src/modules/prices/prices.service.js"

const gameId = "11111111-1111-4111-8111-111111111111"
const store = {
  id: "gs-1",
  gameId,
  storeId: "steam",
  storeName: "Steam",
  externalId: "367520",
  storeUrl: "https://store.steampowered.com/app/367520",
}
const details = {
  externalId: "367520",
  title: "Hollow Knight",
  imageUrl: "https://cdn.example.com/hk.jpg",
  storeUrl: "https://store.steampowered.com/app/367520",
  currency: "BRL",
  initialPrice: 46.99,
  finalPrice: 23.49,
  discountPercent: 50,
  isFree: false,
}
const triggeredAlert = {
  id: "alert-1",
  userId: "user-1",
  gameId,
  targetPrice: 25,
  status: "triggered" as const,
  triggeredAt: new Date("2026-12-16T00:00:00Z"),
  createdAt: new Date("2026-12-16T00:00:00Z"),
}

describe("Prices Service alert notification", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(gameExistsById).mockResolvedValue(true)
    vi.mocked(findGameStoresByGameId).mockResolvedValue([store])
    vi.mocked(getSteamGameDetails).mockResolvedValue(details)
    vi.mocked(insertPriceHistory).mockResolvedValue(undefined as never)
    vi.mocked(triggerMatchingAlerts).mockResolvedValue([triggeredAlert])
    vi.mocked(notifyTriggeredAlerts).mockResolvedValue(undefined)
    vi.mocked(findPriceStatsByGameStoreId).mockResolvedValue({
      lowestPrice: null,
      highestPrice: null,
      totalRecords: 0,
    })
    vi.mocked(findPriceHistoryByGameStoreId).mockResolvedValue([])
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("should notify after a manual refresh triggers an alert", async () => {
    await refreshGamePrices(gameId)

    expect(triggerMatchingAlerts).toHaveBeenCalledWith(gameId, 23.49)
    expect(notifyTriggeredAlerts).toHaveBeenCalledWith([triggeredAlert], {
      title: "Hollow Knight",
      currency: "BRL",
      currentPrice: 23.49,
      storeUrl: details.storeUrl,
    })
  })

  it("should still return prices when notification fails", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    vi.mocked(notifyTriggeredAlerts).mockRejectedValueOnce(
      new Error("Discord unreachable"),
    )

    const result = await refreshGamePrices(gameId)

    expect(result.gameId).toBe(gameId)
    expect(consoleSpy).toHaveBeenCalledWith(
      "Failed to notify triggered alerts:",
      "Discord unreachable",
    )
    consoleSpy.mockRestore()
  })
})
