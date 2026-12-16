// Contratos de dados do módulo de autenticação (sem classes/OOP)

export interface AuthUser {
    id: string
    discordId: string
    username: string
    avatarUrl: string | null
    createdAt: Date
    updatedAt: Date
}

export interface UpsertDiscordUserInput {
    discordId: string
    username: string
    avatarUrl: string | null
}
