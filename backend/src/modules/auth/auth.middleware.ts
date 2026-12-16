import type { NextFunction, Request, Response } from "express"
import { createAppError } from "../../shared/errors/app-error.js"
import { ACCESS_TOKEN_COOKIE } from "./auth.cookies.js"
import { verifyAccessToken } from "./auth.service.js"
import type { AuthUser } from "./auth.types.js"

// Disponibiliza req.user para controllers protegidos
declare global {
    namespace Express {
        interface Request {
            user?: AuthUser
        }
    }
}

// Verifica o JWT do cookie HttpOnly e confirma o usuário no banco
export async function requireAuth(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const token = req.cookies?.[ACCESS_TOKEN_COOKIE]

        if (typeof token !== "string" || token.trim() === "") {
            throw createAppError("Authentication required", 401)
        }

        req.user = await verifyAccessToken(token)
        return next()
    } catch (error) {
        return next(error)
    }
}
