import { createAppError } from "../../shared/errors/app-error.js"
import { gameExistsById } from "../prices/prices.repository.js"
import {
  createAlertRecord,
  deleteAlertById,
  findAlertsByGameId,
} from "./alerts.repository.js"
import type { CreateAlertInput, PriceAlert } from "./alerts.types.js"

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function assertValidUuid(rawId: string, message: string): string {
  const normalized = rawId.trim()
  if (!UUID_REGEX.test(normalized)) {
    throw createAppError(message, 400)
  }
  return normalized
}

// Cria um alerta de preço validando jogo e valor alvo positivo
export async function createPriceAlert(
  input: CreateAlertInput,
): Promise<PriceAlert> {
  const gameId = assertValidUuid(input.gameId, "Invalid game ID format")

  if (!Number.isFinite(input.targetPrice) || input.targetPrice <= 0) {
    throw createAppError("Target price must be greater than zero", 400)
  }

  const exists = await gameExistsById(gameId)
  if (!exists) {
    throw createAppError("Game not found", 404)
  }

  const normalizedPrice = Number(input.targetPrice.toFixed(2))
  return createAlertRecord(gameId, normalizedPrice, input.userId)
}

// Lista os alertas do usuário cadastrados para um jogo
export async function listGameAlerts(
  rawGameId: string,
  userId: string,
): Promise<PriceAlert[]> {
  const gameId = assertValidUuid(rawGameId, "Invalid game ID format")

  const exists = await gameExistsById(gameId)
  if (!exists) {
    throw createAppError("Game not found", 404)
  }

  return findAlertsByGameId(gameId, userId)
}

// Remove um alerta do usuário pelo UUID
export async function removeAlert(
  rawAlertId: string,
  userId: string,
): Promise<void> {
  const alertId = assertValidUuid(rawAlertId, "Invalid alert ID format")

  const deleted = await deleteAlertById(alertId, userId)
  if (!deleted) {
    throw createAppError("Alert not found", 404)
  }
}
