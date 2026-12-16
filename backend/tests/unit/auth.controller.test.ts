import type { Request } from "express"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { AuthUser } from "../../src/modules/auth/auth.types.js"

vi.mock("../../src/modules/auth/auth.service.js", () => ({
    authenticateWithDiscord: vi.fn(),
    getDiscordAuthorizationUrl: vi.fn(),
    verifyAccessToken: vi.fn(),
    signAccessToken: vi.fn(),
}))

import {
    authenticateWithDiscord,
    getDiscordAuthorizationUrl,
    verifyAccessToken,
} from "../../src/modules/auth/auth.service.js"
import {
    ACCESS_TOKEN_COOKIE,
    ACCESS_TOKEN_MAX_AGE_MS,
    OAUTH_STATE_COOKIE,
    OAUTH_STATE_MAX_AGE_MS,
} from "../../src/modules/auth/auth.cookies.js"
import {
    finishDiscordLogin,
    getCurrentUser,
    logout,
    startDiscordLogin,
} from "../../src/modules/auth/auth.controller.js"
import { requireAuth } from "../../src/modules/auth/auth.middleware.js"

const localUser: AuthUser = {
    id: "11111111-1111-4111-8111-111111111111",
    discordId: "123456789",
    username: "joao",
    avatarUrl: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
}

function makeResponse() {
    const res: any = {
        cookie: vi.fn(),
        clearCookie: vi.fn(),
        redirect: vi.fn(),
        status: vi.fn(),
        json: vi.fn(),
    }
    res.status.mockReturnValue(res)
    res.json.mockReturnValue(res)
    return res
}

function makeRequest(overrides: Record<string, unknown> = {}): Request {
    return {
        cookies: {},
        query: {},
        user: undefined,
        ...overrides,
    } as unknown as Request
}

describe("Auth Controller", () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.mocked(getDiscordAuthorizationUrl).mockImplementation(
            (state) =>
                `https://discord.com/oauth2/authorize?state=${state ?? ""}`,
        )
    })

    afterEach(() => {
        vi.clearAllMocks()
    })

    it("should set a random state cookie and redirect to Discord", () => {
        const res = makeResponse()
        const next = vi.fn()

        startDiscordLogin(makeRequest(), res, next)

        expect(next).not.toHaveBeenCalled()
        expect(res.cookie).toHaveBeenCalledWith(
            OAUTH_STATE_COOKIE,
            expect.stringMatching(/^[0-9a-f]{64}$/),
            {
                httpOnly: true,
                sameSite: "lax",
                secure: false,
                path: "/api/auth",
                maxAge: OAUTH_STATE_MAX_AGE_MS,
            },
        )

        const sentState = vi.mocked(getDiscordAuthorizationUrl).mock.calls[0][0]
        expect(sentState).toMatch(/^[0-9a-f]{64}$/)
        expect(res.redirect).toHaveBeenCalledWith(
            302,
            `https://discord.com/oauth2/authorize?state=${sentState}`,
        )
    })

    it("should accept a valid state, set the JWT cookie and redirect to the frontend", async () => {
        const state = "a".repeat(64)
        const res = makeResponse()
        const next = vi.fn()
        vi.mocked(authenticateWithDiscord).mockResolvedValue({
            user: localUser,
            accessToken: "jwt-token",
        })

        await finishDiscordLogin(
            makeRequest({
                cookies: { [OAUTH_STATE_COOKIE]: state },
                query: { state, code: "code-123" },
            }),
            res,
            next,
        )

        expect(next).not.toHaveBeenCalled()
        expect(authenticateWithDiscord).toHaveBeenCalledWith("code-123")
        expect(res.cookie).toHaveBeenCalledWith(
            ACCESS_TOKEN_COOKIE,
            "jwt-token",
            {
                httpOnly: true,
                sameSite: "lax",
                secure: false,
                path: "/",
                maxAge: ACCESS_TOKEN_MAX_AGE_MS,
            },
        )
        expect(res.clearCookie).toHaveBeenCalledWith(OAUTH_STATE_COOKIE, {
            httpOnly: true,
            sameSite: "lax",
            secure: false,
            path: "/api/auth",
        })
        expect(res.status).not.toHaveBeenCalled()
        expect(res.redirect).toHaveBeenCalledWith(
            302,
            expect.stringMatching(/[?&]auth=success/),
        )
        expect(res.json).not.toHaveBeenCalled()
        expect(res.redirect.mock.calls[0][1]).not.toContain("jwt-token")
    })

    it("should reject a mismatched state and never exchange the code", async () => {
        const res = makeResponse()
        const next = vi.fn()

        await finishDiscordLogin(
            makeRequest({
                cookies: { [OAUTH_STATE_COOKIE]: "a".repeat(64) },
                query: { state: "b".repeat(64), code: "code-123" },
            }),
            res,
            next,
        )

        expect(authenticateWithDiscord).not.toHaveBeenCalled()
        expect(res.cookie).not.toHaveBeenCalledWith(
            ACCESS_TOKEN_COOKIE,
            expect.anything(),
            expect.anything(),
        )
        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({ statusCode: 400 }),
        )
    })

    it("should return the session user without exposing the token", () => {
        const res = makeResponse()

        getCurrentUser(makeRequest({ user: localUser }), res)

        expect(res.status).toHaveBeenCalledWith(200)
        expect(res.json.mock.calls[0][0].data.id).toBe(localUser.id)
        expect(res.json.mock.calls[0][0].data.username).toBe(localUser.username)
    })

    it("should clear the access cookie on logout", () => {
        const res = makeResponse()

        logout(makeRequest(), res)

        expect(res.clearCookie).toHaveBeenCalledWith(ACCESS_TOKEN_COOKIE, {
            httpOnly: true,
            sameSite: "lax",
            secure: false,
            path: "/",
        })
        expect(res.status).toHaveBeenCalledWith(200)
    })
})

describe("requireAuth middleware", () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it("should reject requests without the session cookie", async () => {
        const next = vi.fn()

        await requireAuth(makeRequest(), makeResponse(), next)

        expect(verifyAccessToken).not.toHaveBeenCalled()
        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({ statusCode: 401 }),
        )
    })

    it("should validate the cookie token and attach the user", async () => {
        const req = makeRequest({ cookies: { [ACCESS_TOKEN_COOKIE]: "jwt" } })
        const next = vi.fn()
        vi.mocked(verifyAccessToken).mockResolvedValue(localUser)

        await requireAuth(req, makeResponse(), next)

        expect(verifyAccessToken).toHaveBeenCalledWith("jwt")
        expect(req.user).toEqual(localUser)
        expect(next).toHaveBeenCalledWith()
    })

    it("should forward an invalid token error", async () => {
        const next = vi.fn()
        vi.mocked(verifyAccessToken).mockRejectedValue({
            message: "Invalid or expired access token",
            statusCode: 401,
            isOperational: true,
        })

        await requireAuth(
            makeRequest({ cookies: { [ACCESS_TOKEN_COOKIE]: "bad" } }),
            makeResponse(),
            next,
        )

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({ statusCode: 401 }),
        )
    })
})
