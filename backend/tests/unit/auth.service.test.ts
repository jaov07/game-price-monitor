import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { AuthUser } from "../../src/modules/auth/auth.types.js"

vi.mock("../../src/integrations/discord/discord.client.js", () => ({
    exchangeDiscordCode: vi.fn(),
    getDiscordUser: vi.fn(),
}))

vi.mock("../../src/modules/auth/auth.repository.js", () => ({
    upsertDiscordUser: vi.fn(),
    findUserById: vi.fn(),
}))

import {
    exchangeDiscordCode,
    getDiscordUser,
} from "../../src/integrations/discord/discord.client.js"
import {
    findUserById,
    upsertDiscordUser,
} from "../../src/modules/auth/auth.repository.js"
import {
    authenticateWithDiscord,
    getDiscordAuthorizationUrl,
    signAccessToken,
    verifyAccessToken,
} from "../../src/modules/auth/auth.service.js"

const localUser: AuthUser = {
    id: "11111111-1111-4111-8111-111111111111",
    discordId: "123456789",
    username: "joao",
    avatarUrl: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
}

describe("Auth Service", () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.stubEnv("JWT_SECRET", "test-secret")
        vi.stubEnv("DISCORD_CLIENT_ID", "client-id")
        vi.stubEnv(
            "DISCORD_REDIRECT_URI",
            "http://localhost:5000/api/auth/discord/callback",
        )
    })

    afterEach(() => {
        vi.unstubAllEnvs()
    })

    it("should build the Discord authorization URL with identify scope", () => {
        const url = getDiscordAuthorizationUrl()
        const params = new URL(url).searchParams

        expect(url).toContain("https://discord.com/oauth2/authorize")
        expect(params.get("client_id")).toBe("client-id")
        expect(params.get("redirect_uri")).toBe(
            "http://localhost:5000/api/auth/discord/callback",
        )
        expect(params.get("response_type")).toBe("code")
        expect(params.get("scope")).toBe("identify")
    })

    it("should include the OAuth state in the authorization URL when provided", () => {
        const url = getDiscordAuthorizationUrl("state-123")

        expect(new URL(url).searchParams.get("state")).toBe("state-123")
    })

    it("should reject a blank authorization code before calling Discord", async () => {
        await expect(authenticateWithDiscord("   ")).rejects.toEqual({
            message: "Authorization code is required",
            statusCode: 400,
            isOperational: true,
        })

        expect(exchangeDiscordCode).not.toHaveBeenCalled()
    })

    it("should authenticate a user and return a verifiable JWT", async () => {
        vi.mocked(exchangeDiscordCode).mockResolvedValue({
            accessToken: "discord-token",
            refreshToken: null,
            expiresIn: 604800,
        })
        vi.mocked(getDiscordUser).mockResolvedValue({
            discordId: "123456789",
            username: "joao",
            avatarUrl: null,
        })
        vi.mocked(upsertDiscordUser).mockResolvedValue(localUser)
        vi.mocked(findUserById).mockResolvedValue(localUser)

        const result = await authenticateWithDiscord("  code-123  ")

        expect(exchangeDiscordCode).toHaveBeenCalledWith("code-123")
        expect(upsertDiscordUser).toHaveBeenCalledWith({
            discordId: "123456789",
            username: "joao",
            avatarUrl: null,
        })
        expect(result.user).toEqual(localUser)
        expect(typeof result.accessToken).toBe("string")

        await expect(verifyAccessToken(result.accessToken)).resolves.toEqual(
            localUser,
        )
        expect(findUserById).toHaveBeenCalledWith(localUser.id)
    })

    it("should reject an invalid JWT with 401", async () => {
        await expect(verifyAccessToken("not-a-jwt")).rejects.toEqual({
            message: "Invalid or expired access token",
            statusCode: 401,
            isOperational: true,
        })
    })

    it("should reject signing when JWT_SECRET is missing", async () => {
        vi.stubEnv("JWT_SECRET", "")

        await expect(signAccessToken(localUser)).rejects.toEqual({
            message: "JWT_SECRET is not configured",
            statusCode: 500,
            isOperational: true,
        })
    })
})
