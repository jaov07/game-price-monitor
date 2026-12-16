import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { AuthUser } from "../../src/modules/auth/auth.types.js"
import type { PriceAlert } from "../../src/modules/alerts/alerts.types.js"

vi.mock("../../src/integrations/discord/discord.client.js", () => ({
    sendDiscordDirectMessage: vi.fn(),
}))

vi.mock("../../src/modules/auth/auth.repository.js", () => ({
    findUserById: vi.fn(),
}))

import { sendDiscordDirectMessage } from "../../src/integrations/discord/discord.client.js"
import { findUserById } from "../../src/modules/auth/auth.repository.js"
import { notifyTriggeredAlerts } from "../../src/modules/alerts/alerts.notifier.js"

const userA: AuthUser = {
    id: "user-a",
    discordId: "discord-a",
    username: "joao",
    avatarUrl: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
}

const userB: AuthUser = { ...userA, id: "user-b", discordId: "discord-b" }

function makeAlert(userId: string | null, targetPrice: number): PriceAlert {
    return {
        id: `alert-${targetPrice}`,
        userId,
        gameId: "game-1",
        targetPrice,
        status: "triggered",
        triggeredAt: new Date("2026-01-01T00:00:00Z"),
        createdAt: new Date("2026-01-01T00:00:00Z"),
    }
}

const context = {
    title: "Hollow Knight",
    currency: "BRL",
    currentPrice: 39.9,
    storeUrl: "https://store.steampowered.com/app/367520",
}

describe("Alerts Notifier", () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.spyOn(console, "error").mockImplementation(() => {})
        vi.mocked(findUserById).mockImplementation(async (userId) => {
            if (userId === userA.id) return userA
            if (userId === userB.id) return userB
            return null
        })
    })

    afterEach(() => {
        vi.restoreAllMocks()
    })

    it("should ignore legacy alerts without an owner", async () => {
        await notifyTriggeredAlerts([makeAlert(null, 50)], context)

        expect(findUserById).not.toHaveBeenCalled()
        expect(sendDiscordDirectMessage).not.toHaveBeenCalled()
    })

    it("should send one DM with all targets of the same user", async () => {
        await notifyTriggeredAlerts(
            [makeAlert(userA.id, 50), makeAlert(userA.id, 40)],
            context,
        )

        expect(findUserById).toHaveBeenCalledTimes(1)
        expect(sendDiscordDirectMessage).toHaveBeenCalledTimes(1)
        const [discordId, message] = vi.mocked(sendDiscordDirectMessage).mock.calls[0]
        expect(discordId).toBe("discord-a")
        expect(message).toContain("Hollow Knight")
        expect(message).toContain("39,90")
        expect(message).toContain("50,00")
        expect(message).toContain("40,00")
        expect(message).toContain(context.storeUrl)
    })

    it("should send a separate DM for each owner", async () => {
        await notifyTriggeredAlerts(
            [makeAlert(userA.id, 50), makeAlert(userB.id, 30)],
            context,
        )

        expect(sendDiscordDirectMessage).toHaveBeenCalledTimes(2)
        expect(vi.mocked(sendDiscordDirectMessage).mock.calls[0][0]).toBe("discord-a")
        expect(vi.mocked(sendDiscordDirectMessage).mock.calls[1][0]).toBe("discord-b")
    })

    it("should not reject when the user no longer exists", async () => {
        await expect(
            notifyTriggeredAlerts([makeAlert("missing-user", 50)], context),
        ).resolves.toBeUndefined()
        expect(sendDiscordDirectMessage).not.toHaveBeenCalled()
    })

    it("should not reject when Discord fails to deliver the DM", async () => {
        vi.mocked(sendDiscordDirectMessage).mockRejectedValue({
            message: "Discord DM channel failed with status 403",
            statusCode: 502,
            isOperational: true,
        })

        await expect(
            notifyTriggeredAlerts([makeAlert(userA.id, 50)], context),
        ).resolves.toBeUndefined()
        expect(console.error).toHaveBeenCalled()
    })
})
