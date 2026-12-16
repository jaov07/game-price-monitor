import type { NextFunction, Request, Response } from "express"
import { env } from "../../config/env.js"

// Middleware funcional de CORS para permitir chamadas do frontend em outra porta/origem
export function corsMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  res.setHeader("Access-Control-Allow-Origin", env.corsOrigin)
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization")
  // Necessário para o navegador enviar/receber o cookie de sessão
  res.setHeader("Access-Control-Allow-Credentials", "true")

  // Requisições preflight (OPTIONS) respondem direto sem passar pelas rotas
  if (req.method === "OPTIONS") {
    return res.sendStatus(204)
  }

  next()
}
