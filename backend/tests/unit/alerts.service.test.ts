import { describe, it, expect, vi, beforeEach } from "vitest"
import type { PriceAlert } from "../../src/modules/alerts/alerts.types.js"

vi.mock("../../src/modules/prices/prices.repository.js", () => ({
  gameExistsById: vi.fn(),
}))

vi.mock("../../src/modules/alerts/alerts.repository.js", () => ({
  createAlertRecord: vi.fn(),
  findAlertsByGameId: vi.fn(),
  deleteAlertById: vi.fn(),
}))

import { gameExistsById } from "../../src/modules/prices/prices.repository.js"
import {
  createAlertRecord,
  deleteAlertById,
  findAlertsByGameId,
} from "../../src/modules/alerts/alerts.repository.js"
import {
  createPriceAlert,
  listGameAlerts,
  removeAlert,
} from "../../src/modules/alerts/alerts.service.js"

const sampleGameId = "11111111-1111-4111-8111-111111111111"
const sampleUserId = "33333333-3333-4333-8333-333333333333"
const sampleAlert: PriceAlert = {
  id: "22222222-2222-4222-8222-222222222222",
  userId: null,
  gameId: sampleGameId,
  targetPrice: 99.9,
  status: "active",
  triggeredAt: null,
  createdAt: new Date("2026-12-16T00:00:00Z"),
}

describe("Alerts Service", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe("createPriceAlert", () => {
    it("should reject invalid game UUID with 400 AppError", async () => {
      await expect(
        createPriceAlert({ gameId: "bad-id", targetPrice: 50, userId: sampleUserId }),
      ).rejects.toEqual({
        message: "Invalid game ID format",
        statusCode: 400,
        isOperational: true,
      })
    })

    it("should reject non-positive target price with 400 AppError", async () => {
      await expect(
        createPriceAlert({ gameId: sampleGameId, targetPrice: 0, userId: sampleUserId }),
      ).rejects.toEqual({
        message: "Target price must be greater than zero",
        statusCode: 400,
        isOperational: true,
      })
    })

    it("should throw 404 AppError when game does not exist", async () => {
      vi.mocked(gameExistsById).mockResolvedValue(false)

      await expect(
        createPriceAlert({ gameId: sampleGameId, targetPrice: 99.9, userId: sampleUserId }),
      ).rejects.toEqual({
        message: "Game not found",
        statusCode: 404,
        isOperational: true,
      })
    })

    it("should create alert with normalized 2-decimal target price", async () => {
      vi.mocked(gameExistsById).mockResolvedValue(true)
      vi.mocked(createAlertRecord).mockResolvedValue(sampleAlert)

      const result = await createPriceAlert({
        gameId: sampleGameId,
        targetPrice: 99.904,
        userId: sampleUserId,
      })

      expect(result).toEqual(sampleAlert)
      expect(createAlertRecord).toHaveBeenCalledWith(sampleGameId, 99.9, sampleUserId)
    })
  })

  describe("listGameAlerts", () => {
    it("should return alerts for an existing game", async () => {
      vi.mocked(gameExistsById).mockResolvedValue(true)
      vi.mocked(findAlertsByGameId).mockResolvedValue([sampleAlert])

      const result = await listGameAlerts(sampleGameId, sampleUserId)

      expect(result).toEqual([sampleAlert])
      expect(findAlertsByGameId).toHaveBeenCalledWith(sampleGameId, sampleUserId)
    })
  })

  describe("removeAlert", () => {
    it("should throw 404 AppError when alert does not exist", async () => {
      vi.mocked(deleteAlertById).mockResolvedValue(false)

      await expect(removeAlert(sampleAlert.id, sampleUserId)).rejects.toEqual({
        message: "Alert not found",
        statusCode: 404,
        isOperational: true,
      })
    })

    it("should delete alert when UUID exists", async () => {
      vi.mocked(deleteAlertById).mockResolvedValue(true)

      await expect(removeAlert(sampleAlert.id, sampleUserId)).resolves.toBeUndefined()
      expect(deleteAlertById).toHaveBeenCalledWith(sampleAlert.id, sampleUserId)
    })
  })
})
