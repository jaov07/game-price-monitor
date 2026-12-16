import { Router } from "express"
import {
    finishDiscordLogin,
    getCurrentUser,
    logout,
    startDiscordLogin,
} from "./auth.controller.js"
import { requireAuth } from "./auth.middleware.js"

export const authRouter = Router()

authRouter.get("/discord", startDiscordLogin)
authRouter.get("/discord/callback", finishDiscordLogin)
authRouter.get("/me", requireAuth, getCurrentUser)
authRouter.post("/logout", logout)
