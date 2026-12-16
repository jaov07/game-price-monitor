import type {
  AuthUser,
  GamePricesData,
  MonitoredGame,
  PriceAlert,
  SteamGamePreview,
  SteamSearchGame,
} from "../types/game.ts"

interface ApiSuccessResponse<T> {
  status: "ok"
  data: T
}

interface ApiErrorResponse {
  status: "error"
  message: string
}

// Helper centralizado de fetch que extrai `data` ou lança o erro padronizado do backend
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    // Envia o cookie HttpOnly da sessão em requisições cross-origin via proxy
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
    ...init,
  })

  if (response.status === 204) {
    return undefined as T
  }

  const payload = (await response.json()) as
    | ApiSuccessResponse<T>
    | ApiErrorResponse

  if (!response.ok || payload.status === "error") {
    const errorMessage =
      payload.status === "error"
        ? payload.message
        : `Request failed with status ${response.status}`
    throw new Error(errorMessage)
  }

  return payload.data
}

export async function checkApiHealth(
  signal?: AbortSignal,
): Promise<{ status: string; message: string }> {
  const response = await fetch("/health", { signal })
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  return (await response.json()) as { status: string; message: string }
}

export async function searchSteamGames(
  query: string,
  signal?: AbortSignal,
): Promise<SteamSearchGame[]> {
  const params = new URLSearchParams({ q: query })
  return request<SteamSearchGame[]>(`/api/games/search?${params.toString()}`, {
    signal,
  })
}

export async function registerGame(
  externalId: string,
  store = "steam",
): Promise<MonitoredGame> {
  return request<MonitoredGame>("/api/games", {
    method: "POST",
    body: JSON.stringify({ store, externalId }),
  })
}

export async function listMonitoredGames(
  signal?: AbortSignal,
): Promise<MonitoredGame[]> {
  return request<MonitoredGame[]>("/api/games", { signal })
}

export async function getGameById(
  gameId: string,
  signal?: AbortSignal,
): Promise<MonitoredGame> {
  return request<MonitoredGame>(`/api/games/${encodeURIComponent(gameId)}`, {
    signal,
  })
}

export async function getGamePrices(
  gameId: string,
  signal?: AbortSignal,
): Promise<GamePricesData> {
  return request<GamePricesData>(
    `/api/prices/${encodeURIComponent(gameId)}`,
    { signal },
  )
}

export async function refreshGamePrices(
  gameId: string,
): Promise<GamePricesData> {
  return request<GamePricesData>(
    `/api/prices/${encodeURIComponent(gameId)}/refresh`,
    { method: "POST" },
  )
}

export async function deleteGame(gameId: string): Promise<void> {
  return request<void>(`/api/games/${encodeURIComponent(gameId)}`, {
    method: "DELETE",
  })
}

export async function getSteamGamePreview(
  appId: string,
  signal?: AbortSignal,
): Promise<SteamGamePreview> {
  return request<SteamGamePreview>(
    `/api/games/steam/${encodeURIComponent(appId)}`,
    { signal },
  )
}

export async function listGameAlerts(
  gameId: string,
  signal?: AbortSignal,
): Promise<PriceAlert[]> {
  return request<PriceAlert[]>(
    `/api/alerts/game/${encodeURIComponent(gameId)}`,
    { signal },
  )
}

export async function createAlert(
  gameId: string,
  targetPrice: number,
): Promise<PriceAlert> {
  return request<PriceAlert>("/api/alerts", {
    method: "POST",
    body: JSON.stringify({ gameId, targetPrice }),
  })
}

export async function deleteAlert(alertId: string): Promise<void> {
  return request<void>(`/api/alerts/${encodeURIComponent(alertId)}`, {
    method: "DELETE",
  })
}

// 401 é o estado normal de quem ainda não entrou: devolve null sem lançar erro
export async function getCurrentUser(
  signal?: AbortSignal,
): Promise<AuthUser | null> {
  const response = await fetch("/api/auth/me", {
    credentials: "include",
    signal,
  })

  if (response.status === 401) {
    return null
  }
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }

  const payload = (await response.json()) as ApiSuccessResponse<AuthUser>
  const user = payload.data

  // Resposta inesperada não deve quebrar a tela: trata como visitante
  if (
    !user ||
    typeof user.id !== "string" ||
    typeof user.username !== "string"
  ) {
    throw new Error("Resposta de sessão inválida")
  }

  return user
}

export async function logoutUser(): Promise<void> {
  return request<void>("/api/auth/logout", { method: "POST" })
}
