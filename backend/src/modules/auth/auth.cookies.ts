import { env } from "../../config/env.js"

// Nomes dos cookies e tempos de vida da sessão OAuth/JWT
export const OAUTH_STATE_COOKIE = "gpm_oauth_state"
export const ACCESS_TOKEN_COOKIE = "gpm_access_token"

export const OAUTH_STATE_MAX_AGE_MS = 5 * 60 * 1000
export const ACCESS_TOKEN_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

interface BaseCookieOptions {
    httpOnly: true
    sameSite: "lax"
    secure: boolean
    path: string
}

// HttpOnly impede JavaScript de ler o cookie; Secure só em produção (HTTPS).
// SameSite=Lax bloqueia o envio do cookie em navegação cross-site.
export function buildBaseCookieOptions(path: string): BaseCookieOptions {
    return {
        httpOnly: true,
        sameSite: "lax",
        secure: env.nodeEnv === "production",
        path,
    }
}

// maxAge é usado ao gravar; clearCookie não deve receber maxAge (senão não apaga).
export function buildCookieOptions(maxAge: number, path: string) {
    return { ...buildBaseCookieOptions(path), maxAge }
}
