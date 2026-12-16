import type { Request } from "express"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { AuthUser } from "../../src/modules/auth/auth.types.js"

vi.mock("../../src/modules/alerts/alerts.service.js", () => ({
  createPriceAlert: vi.fn(),
  listGameAlerts: vi.fn(),
  removeAlert: vi.fn(),
}))

import {
  createAlert,
  deleteAlert,
  getAlertsByGame,
} from "../../src/modules/alerts/alerts.controller.js"
import {
  createPriceAlert,
  listGameAlerts,
  removeAlert,
} from "../../src/modules/alerts/alerts.service.js"

const sessionUserId = "33333333-3333-4333-8333-333333333333"
const gameId = "11111111-1111-4111-8111-111111111111"
const alertId = "22222222-2222-4222-8222-222222222222"

const sessionUser: AuthUser = {
  id: sessionUserId,
  discordId: "123456789",
  username: "joao",
  avatarUrl: null,
  createdAt: new Date("2026-01-01T00:00:00Z"),
  updatedAt: new Date("2026-01-01T00:00:00Z"),
}

function makeResponse() {
  const res: any = {
    status: vi.fn(),
    json: vi.fn(),
    send: vi.fn(),
  }
  res.status.mockReturnValue(res)
  res.json.mockReturnValue(res)
  return res
}

function makeRequest(overrides: Record<string, unknown> = {}): Request {
  return {
    body: {},
    params: {},
    user: sessionUser,
    ...overrides,
  } as unknown as Request
}

describe("Alerts Controller session scope", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(createPriceAlert).mockResolvedValue({
      id: alertId,
      userId: sessionUserId,
      gameId,
      targetPrice: 50,
      status: "active",
      triggeredAt: null,
      createdAt: new Date("2026-01-01T00:00:00Z"),
    })
    vi.mocked(listGameAlerts).mockResolvedValue([])
    vi.mocked(removeAlert).mockResolvedValue(undefined)
  })

  it("should ignore a userId sent in the body and use the session user", async () => {
    const res = makeResponse()
    const next = vi.fn()

    await createAlert(
      makeRequest({
        body: { gameId, targetPrice: 50, userId: "attacker-id" },
      }),
      res,
      next,
    )

    expect(createPriceAlert).toHaveBeenCalledWith({
      gameId,
      targetPrice: 50,
      userId: sessionUserId,
    })
    expect(next).not.toHaveBeenCalled()
  })

  it("should list only the session user's alerts", async () => {
    await getAlertsByGame(
      makeRequest({ params: { gameId } }),
      makeResponse(),
      vi.fn(),
    )

    expect(listGameAlerts).toHaveBeenCalledWith(gameId, sessionUserId)
  })

  it("should delete only the session user's alert", async () => {
    await deleteAlert(
      makeRequest({ params: { id: alertId } }),
      makeResponse(),
      vi.fn(),
    )

    expect(removeAlert).toHaveBeenCalledWith(alertId, sessionUserId)
  })

  it("should reject when there is no session user", async () => {
    const next = vi.fn()

    await createAlert(
      makeRequest({ user: undefined, body: { gameId, targetPrice: 50 } }),
      makeResponse(),
      next,
    )

    expect(createPriceAlert).not.toHaveBeenCalled()
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 401 }),
    )
  })
})
