import { createAppError } from "../../shared/errors/app-error.js"
import type {
    DiscordOAuthToken,
    DiscordOAuthTokenResponse,
    DiscordRawUser,
    DiscordUser,
} from "./discord.types.js"

const DISCORD_TOKEN_URL = "https://discord.com/api/oauth2/token"
const DISCORD_USER_URL = "https://discord.com/api/users/@me"
const DISCORD_CDN_URL = "https://cdn.discordapp.com/avatars"

// Lê a configuração OAuth apenas quando usada, para não quebrar db:* nem testes sem essas variáveis
function getOAuthConfig() {
    const clientId = process.env.DISCORD_CLIENT_ID
    const clientSecret = process.env.DISCORD_CLIENT_SECRET
    const redirectUri = process.env.DISCORD_REDIRECT_URI

    if (!clientId || !clientSecret || !redirectUri) {
        throw createAppError("Discord OAuth is not configured", 500)
    }

    return { clientId, clientSecret, redirectUri }
}

// Troca o código temporário do OAuth pelo token de acesso do usuário
export async function exchangeDiscordCode(
    code: string,
): Promise<DiscordOAuthToken> {
    const config = getOAuthConfig()

    const body = new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        grant_type: "authorization_code",
        code,
        redirect_uri: config.redirectUri,
    })

    try {
        const response = await fetch(DISCORD_TOKEN_URL, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body,
            signal: AbortSignal.timeout(5000),
        })

        if (!response.ok) {
            throw createAppError(
                `Discord token exchange failed with status ${response.status}`,
                502,
            )
        }

        const data = (await response.json()) as DiscordOAuthTokenResponse
        if (!data.access_token) {
            throw createAppError(
                "Discord token response is missing access_token",
                502,
            )
        }

        return {
            accessToken: data.access_token,
            refreshToken: data.refresh_token ?? null,
            expiresIn: data.expires_in,
        }
    } catch (error) {
        if (error instanceof Error && error.name === "TimeoutError") {
            throw createAppError("Discord API timed out. Try again later.", 504)
        }
        throw error
    }
}

// Busca os dados básicos do usuário dono do token de acesso
export async function getDiscordUser(
    accessToken: string,
): Promise<DiscordUser> {
    try {
        const response = await fetch(DISCORD_USER_URL, {
            headers: { Authorization: `Bearer ${accessToken}` },
            signal: AbortSignal.timeout(5000),
        })

        if (!response.ok) {
            throw createAppError(
                `Discord user fetch failed with status ${response.status}`,
                502,
            )
        }

        const data = (await response.json()) as DiscordRawUser
        if (!data.id || !data.username) {
            throw createAppError("Discord user response is invalid", 502)
        }

        return {
            discordId: data.id,
            username: data.username,
            avatarUrl: data.avatar
                ? `${DISCORD_CDN_URL}/${data.id}/${data.avatar}.png`
                : null,
        }
    } catch (error) {
        if (error instanceof Error && error.name === "TimeoutError") {
            throw createAppError("Discord API timed out. Try again later.", 504)
        }
        throw error
    }
}
