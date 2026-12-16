import { randomBytes, timingSafeEqual } from "node:crypto"
import type { NextFunction, Request, Response } from "express"
import { env } from "../../config/env.js"
import { createAppError } from "../../shared/errors/app-error.js"
import {
    ACCESS_TOKEN_COOKIE,
    ACCESS_TOKEN_MAX_AGE_MS,
    OAUTH_STATE_COOKIE,
    OAUTH_STATE_MAX_AGE_MS,
    buildBaseCookieOptions,
    buildCookieOptions,
} from "./auth.cookies.js"
import {
    authenticateWithDiscord,
    getDiscordAuthorizationUrl,
} from "./auth.service.js"
import type { AuthUser } from "./auth.types.js"

// Não devolvemos o JWT nem dados sensíveis no JSON
function toPublicUser(user: AuthUser) {
    return {
        id: user.id,
        discordId: user.discordId,
        username: user.username,
        avatarUrl: user.avatarUrl,
    }
}

// Comparação em tempo constante evita vazar o state por diferença de tempo
function isSameState(expected: string, received: string): boolean {
    const expectedBuffer = Buffer.from(expected, "utf8")
    const receivedBuffer = Buffer.from(received, "utf8")

    return (
        expectedBuffer.length === receivedBuffer.length &&
        timingSafeEqual(expectedBuffer, receivedBuffer)
    )
}

function clearOAuthState(res: Response): void {
    res.clearCookie(
        OAUTH_STATE_COOKIE,
        buildBaseCookieOptions("/api/auth"),
    )
}

// GET /api/auth/discord
export function startDiscordLogin(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const state = randomBytes(32).toString("hex")

        res.cookie(
            OAUTH_STATE_COOKIE,
            state,
            buildCookieOptions(OAUTH_STATE_MAX_AGE_MS, "/api/auth"),
        )

        return res.redirect(302, getDiscordAuthorizationUrl(state))
    } catch (error) {
        return next(error)
    }
}

// GET /api/auth/discord/callback
export async function finishDiscordLogin(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const rawState = req.query.state
        const rawCode = req.query.code
        const savedState = req.cookies?.[OAUTH_STATE_COOKIE]

        // Apaga o state mesmo se a validação falhar: impede reuso do cookie
        clearOAuthState(res)

        if (
            typeof savedState !== "string" ||
            typeof rawState !== "string" ||
            !isSameState(savedState, rawState)
        ) {
            throw createAppError("Invalid OAuth state. Start the login again.", 400)
        }

        if (typeof rawCode !== "string" || rawCode.trim() === "") {
            throw createAppError("Authorization code is required", 400)
        }

        const { user, accessToken } = await authenticateWithDiscord(rawCode)

        res.cookie(
            ACCESS_TOKEN_COOKIE,
            accessToken,
            buildCookieOptions(ACCESS_TOKEN_MAX_AGE_MS, "/"),
        )

        // O navegador volta para o frontend; o JWT já está no cookie HttpOnly
        const redirectUrl = new URL(env.frontendUrl)
        redirectUrl.searchParams.set("auth", "success")

        return res.redirect(302, redirectUrl.toString())
    } catch (error) {
        return next(error)
    }
}

// GET /api/auth/me (protegido pelo middleware requireAuth)
export function getCurrentUser(req: Request, res: Response) {
    if (!req.user) {
        throw createAppError("Authentication required", 401)
    }

    return res.status(200).json({
        status: "ok",
        data: { user: toPublicUser(req.user) },
    })
}

// POST /api/auth/logout
export function logout(req: Request, res: Response) {
    res.clearCookie(ACCESS_TOKEN_COOKIE, buildBaseCookieOptions("/"))

    return res.status(200).json({
        status: "ok",
        message: "Logged out",
    })
}
