import { pool } from "../../shared/database/pool.js"
import type { AuthUser, UpsertDiscordUserInput } from "./auth.types.js"

interface UserDbRow {
    id: string
    discordId: string
    username: string
    avatarUrl: string | null
    createdAt: Date
    updatedAt: Date
}

function mapUserRow(row: UserDbRow): AuthUser {
    return {
        id: row.id,
        discordId: row.discordId,
        username: row.username,
        avatarUrl: row.avatarUrl,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    }
}

// Cria ou atualiza o usuário a partir dos dados vindos do Discord
export async function upsertDiscordUser(
    input: UpsertDiscordUserInput,
): Promise<AuthUser> {
    const { rows } = await pool.query<UserDbRow>(
        `INSERT INTO users (discord_id, username, avatar_url)
         VALUES ($1, $2, $3)
         ON CONFLICT (discord_id) DO UPDATE
           SET username = EXCLUDED.username,
               avatar_url = EXCLUDED.avatar_url,
               updated_at = now()
         RETURNING
           id,
           discord_id AS "discordId",
           username,
           avatar_url AS "avatarUrl",
           created_at AS "createdAt",
           updated_at AS "updatedAt"`,
        [input.discordId, input.username, input.avatarUrl],
    )

    return mapUserRow(rows[0])
}

// Busca o usuário pelo UUID interno (usado na validação do JWT)
export async function findUserById(userId: string): Promise<AuthUser | null> {
    const { rows } = await pool.query<UserDbRow>(
        `SELECT
           id,
           discord_id AS "discordId",
           username,
           avatar_url AS "avatarUrl",
           created_at AS "createdAt",
           updated_at AS "updatedAt"
         FROM users
         WHERE id = $1
         LIMIT 1`,
        [userId],
    )

    return rows[0] ? mapUserRow(rows[0]) : null
}
