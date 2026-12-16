import { createAppError } from "../../shared/errors/app-error.js"
import type {
    DiscordDMChannel,
    DiscordOAuthToken,
    DiscordOAuthTokenResponse,
    DiscordRawUser,
    DiscordUser,
} from "./discord.types.js"

const DISCORD_TOKEN_URL = "https://discord.com/api/oauth2/token"
const DISCORD_USER_URL = "https://discord.com/api/users/@me"
const DISCORD_CDN_URL = "https://cdn.discordapp.com/avatars"
const DISCORD_API_BASE_URL = "https://discord.com/api/v10"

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

// Lê o token do bot apenas quando usado, sem nunca expô-lo em logs/respostas
function getBotToken(): string {
    const token = process.env.DISCORD_BOT_TOKEN
    if (!token) {
        throw createAppError("Discord bot token is not configured", 500)
    }
    return token
}

async function discordBotRequest(url: string, body: unknown): Promise<Response> {
    return fetch(url, {
        method: "POST",
        headers: {
            Authorization: `Bot ${getBotToken()}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
    })
}

// Abre a DM com o usuário (se já existir, o Discord reaproveita o canal) e envia a mensagem
export async function sendDiscordDirectMessage(
    discordUserId: string,
    content: string,
): Promise<void> {
    try {
        const channelResponse = await discordBotRequest(
            `${DISCORD_API_BASE_URL}/users/@me/channels`,
            { recipient_id: discordUserId },
        )

        if (!channelResponse.ok) {
            throw createAppError(
                `Discord DM channel failed with status ${channelResponse.status}`,
                502,
            )
        }

        const channel = (await channelResponse.json()) as DiscordDMChannel
        if (!channel.id) {
            throw createAppError("Discord DM channel response is invalid", 502)
        }

        const messageResponse = await discordBotRequest(
            `${DISCORD_API_BASE_URL}/channels/${encodeURIComponent(channel.id)}/messages`,
            { content },
        )

        if (!messageResponse.ok) {
            throw createAppError(
                `Discord DM message failed with status ${messageResponse.status}`,
                502,
            )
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
