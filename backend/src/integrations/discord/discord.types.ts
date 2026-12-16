// Contratos da API do Discord (camada de integração, sem classes/OOP)

export interface DiscordOAuthTokenResponse {
    access_token: string
    refresh_token?: string
    expires_in: number
    scope?: string
    token_type: string
}

export interface DiscordOAuthToken {
    accessToken: string
    refreshToken: string | null
    expiresIn: number
}

export interface DiscordRawUser {
    id: string
    username: string
    avatar: string | null
}

export interface DiscordUser {
    discordId: string
    username: string
    avatarUrl: string | null
}

export interface DiscordDMChannel {
    id: string
}
