// Contratos de dados do módulo de alertas de preço (sem classes/OOP)

export type AlertStatus = "active" | "triggered"

export interface PriceAlert {
  id: string
  userId: string | null
  gameId: string
  targetPrice: number
  status: AlertStatus
  triggeredAt: Date | null
  createdAt: Date
}

export interface CreateAlertInput {
  gameId: string
  targetPrice: number
  // Vem sempre da sessão (req.user.id), nunca do corpo da requisição
  userId: string
}
