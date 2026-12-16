import { SignJWT, jwtVerify } from "jose"
import {
    exchangeDiscordCode,
    getDiscordUser,
} from "../../integrations/discord/discord.client.js"
import {
    createAppError,
    isAppError,
} from "../../shared/errors/app-error.js"
import { findUserById, upsertDiscordUser } from "./auth.repository.js"
import type { AuthUser } from "./auth.types.js"

const JWT_EXPIRATION = "7d"

function getJwtSecret(): Uint8Array {
    const secret = process.env.JWT_SECRET
    if (!secret) {
        throw createAppError("JWT_SECRET is not configured", 500)
    }
    return new TextEncoder().encode(secret)
}

function getOAuthConfig() {
    const clientId = process.env.DISCORD_CLIENT_ID
    const redirectUri = process.env.DISCORD_REDIRECT_URI

    if (!clientId || !redirectUri) {
        throw createAppError("Discord OAuth is not configured", 500)
    }

    return { clientId, redirectUri }
}

// URL que inicia o login com Discord (escopo mínimo: identify)
export function getDiscordAuthorizationUrl(state?: string): string {
    const { clientId, redirectUri } = getOAuthConfig()

    const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "identify",
    })

    if (state) {
        params.set("state", state)
    }

    return `https://discord.com/oauth2/authorize?${params.toString()}`
}

// Assina o JWT com o UUID interno do usuário como subject
export async function signAccessToken(user: AuthUser): Promise<string> {
    return new SignJWT({ discordId: user.discordId, username: user.username })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(user.id)
        .setIssuedAt()
        .setExpirationTime(JWT_EXPIRATION)
        .sign(getJwtSecret())
}

// Valida o JWT e confirma que o usuário ainda existe no banco
export async function verifyAccessToken(token: string): Promise<AuthUser> {
    try {
        const { payload } = await jwtVerify(token, getJwtSecret())
        if (!payload.sub) {
            throw createAppError("Invalid access token", 401)
        }

        const user = await findUserById(payload.sub)
        if (!user) {
            throw createAppError("User not found", 401)
        }

        return user
    } catch (error) {
        if (isAppError(error)) {
            throw error
        }
        throw createAppError("Invalid or expired access token", 401)
    }
}

// Fluxo completo do callback: código -> token -> usuário Discord -> usuário local -> JWT
export async function authenticateWithDiscord(
    rawCode: string,
): Promise<{ user: AuthUser; accessToken: string }> {
    const code = rawCode.trim()
    if (!code) {
        throw createAppError("Authorization code is required", 400)
    }

    const discordToken = await exchangeDiscordCode(code)
    const discordUser = await getDiscordUser(discordToken.accessToken)

    const user = await upsertDiscordUser({
        discordId: discordUser.discordId,
        username: discordUser.username,
        avatarUrl: discordUser.avatarUrl,
    })

    const accessToken = await signAccessToken(user)
    return { user, accessToken }
}
