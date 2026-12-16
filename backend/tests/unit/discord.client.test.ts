import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
    exchangeDiscordCode,
    getDiscordUser,
    sendDiscordDirectMessage,
} from "../../src/integrations/discord/discord.client.js"

describe("Discord Client", () => {
    const fetchMock = vi.fn()

    beforeEach(() => {
        vi.clearAllMocks()
        vi.stubEnv("DISCORD_CLIENT_ID", "client-id")
        vi.stubEnv("DISCORD_CLIENT_SECRET", "client-secret")
        vi.stubEnv("DISCORD_BOT_TOKEN", "bot-token")
        vi.stubEnv(
            "DISCORD_REDIRECT_URI",
            "http://localhost:5000/api/auth/discord/callback",
        )
        vi.stubGlobal("fetch", fetchMock)
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        vi.unstubAllEnvs()
    })

    it("should exchange the OAuth code for a normalized access token", async () => {
        fetchMock.mockResolvedValue({
            ok: true,
            status: 200,
            json: async () => ({
                access_token: "access-token",
                refresh_token: "refresh-token",
                expires_in: 604800,
                token_type: "Bearer",
                scope: "identify",
            }),
        })

        const token = await exchangeDiscordCode("code-123")

        expect(token).toEqual({
            accessToken: "access-token",
            refreshToken: "refresh-token",
            expiresIn: 604800,
        })
        expect(fetchMock).toHaveBeenCalledWith(
            "https://discord.com/api/oauth2/token",
            expect.objectContaining({
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
            }),
        )

        const body = fetchMock.mock.calls[0][1].body as URLSearchParams
        expect(body.get("client_id")).toBe("client-id")
        expect(body.get("client_secret")).toBe("client-secret")
        expect(body.get("grant_type")).toBe("authorization_code")
        expect(body.get("code")).toBe("code-123")
        expect(body.get("redirect_uri")).toBe(
            "http://localhost:5000/api/auth/discord/callback",
        )
    })

    it("should reject when Discord refuses the token exchange", async () => {
        fetchMock.mockResolvedValue({ ok: false, status: 400 })

        await expect(exchangeDiscordCode("bad-code")).rejects.toEqual({
            message: "Discord token exchange failed with status 400",
            statusCode: 502,
            isOperational: true,
        })
    })

    it("should fetch the Discord user and build the avatar URL", async () => {
        fetchMock.mockResolvedValue({
            ok: true,
            status: 200,
            json: async () => ({
                id: "123456789",
                username: "joao",
                avatar: "avatar-hash",
            }),
        })

        const user = await getDiscordUser("access-token")

        expect(user).toEqual({
            discordId: "123456789",
            username: "joao",
            avatarUrl:
                "https://cdn.discordapp.com/avatars/123456789/avatar-hash.png",
        })
        expect(fetchMock).toHaveBeenCalledWith(
            "https://discord.com/api/users/@me",
            expect.objectContaining({
                headers: { Authorization: "Bearer access-token" },
            }),
        )
    })

    it("should keep avatarUrl null when the user has no avatar", async () => {
        fetchMock.mockResolvedValue({
            ok: true,
            status: 200,
            json: async () => ({
                id: "987654321",
                username: "sem-avatar",
                avatar: null,
            }),
        })

        const user = await getDiscordUser("access-token")

        expect(user.avatarUrl).toBeNull()
    })

    it("should reject when the OAuth config is missing", async () => {
        vi.stubEnv("DISCORD_CLIENT_SECRET", "")

        await expect(exchangeDiscordCode("code-123")).rejects.toEqual({
            message: "Discord OAuth is not configured",
            statusCode: 500,
            isOperational: true,
        })
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it("should open a DM channel and send the message with the bot token", async () => {
        fetchMock
            .mockResolvedValueOnce({
                ok: true,
                status: 200,
                json: async () => ({ id: "dm-channel-123" }),
            })
            .mockResolvedValueOnce({ ok: true, status: 200 })

        await sendDiscordDirectMessage("123456789", "Preço baixou!")

        expect(fetchMock).toHaveBeenCalledTimes(2)
        expect(fetchMock).toHaveBeenNthCalledWith(
            1,
            "https://discord.com/api/v10/users/@me/channels",
            expect.objectContaining({
                method: "POST",
                headers: {
                    Authorization: "Bot bot-token",
                    "Content-Type": "application/json",
                },
            }),
        )
        expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual({
            recipient_id: "123456789",
        })
        expect(fetchMock).toHaveBeenNthCalledWith(
            2,
            "https://discord.com/api/v10/channels/dm-channel-123/messages",
            expect.objectContaining({ method: "POST" }),
        )
        expect(JSON.parse(fetchMock.mock.calls[1][1].body as string)).toEqual({
            content: "Preço baixou!",
        })
    })

    it("should reject when the bot token is missing", async () => {
        vi.stubEnv("DISCORD_BOT_TOKEN", "")

        await expect(
            sendDiscordDirectMessage("123456789", "Oi"),
        ).rejects.toEqual({
            message: "Discord bot token is not configured",
            statusCode: 500,
            isOperational: true,
        })
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it("should reject when Discord refuses the DM channel", async () => {
        fetchMock.mockResolvedValue({ ok: false, status: 403 })

        await expect(
            sendDiscordDirectMessage("123456789", "Oi"),
        ).rejects.toEqual({
            message: "Discord DM channel failed with status 403",
            statusCode: 502,
            isOperational: true,
        })
    })
})
