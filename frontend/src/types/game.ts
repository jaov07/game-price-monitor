// Contratos TypeScript espelhando as respostas JSON da API do backend

export interface AuthUser {
  id: string
  discordId: string
  username: string
  avatarUrl: string | null
}

export interface SteamSearchGame {
  externalId: string
  title: string
  imageUrl: string
  currency: string
  initialPrice: number
  finalPrice: number
  discountPercent: number
}

export interface PriceRecord {
  id: string
  currency: string
  initialPrice: number
  finalPrice: number
  discountPercent: number
  recordedAt: string
}

export interface GameStoreInfo {
  id: string
  storeId: string
  storeName: string
  externalId: string
  storeUrl: string
  latestPrice: PriceRecord | null
  priceHistory?: PriceRecord[]
}

export interface MonitoredGame {
  id: string
  title: string
  slug: string
  imageUrl: string | null
  createdAt: string
  updatedAt: string
  stores: GameStoreInfo[]
}

export interface PriceStatistics {
  lowestPrice: number | null
  highestPrice: number | null
  totalRecords: number
}

export interface StorePriceSummary {
  storeId: string
  storeName: string
  externalId: string
  storeUrl: string
  currentPrice: PriceRecord | null
  stats: PriceStatistics
  history: PriceRecord[]
}

export interface GamePricesData {
  gameId: string
  stores: StorePriceSummary[]
}

export interface SteamGamePreview {
  externalId: string
  title: string
  imageUrl: string
  storeUrl: string
  currency: string
  initialPrice: number
  finalPrice: number
  discountPercent: number
  isFree: boolean
}

export type AlertStatus = "active" | "triggered"

export interface PriceAlert {
  id: string
  userId: string | null
  gameId: string
  targetPrice: number
  status: AlertStatus
  triggeredAt: string | null
  createdAt: string
}
