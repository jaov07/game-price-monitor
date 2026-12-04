// Contratos de dados e tipagens do módulo de jogos (sem classes/OOP)

export interface RegisterGameInput {
  storeId: string
  externalId: string
}

export interface CreateGameWithPriceInput {
  title: string
  slug: string
  imageUrl: string
  storeId: string
  externalId: string
  storeUrl: string
  currency: string
  initialPrice: number
  finalPrice: number
  discountPercent: number
}

export interface InsertPriceHistoryInput {
  gameStoreId: string
  currency: string
  initialPrice: number
  finalPrice: number
  discountPercent: number
}

export interface GamePriceRecord {
  id: string
  currency: string
  initialPrice: number
  finalPrice: number
  discountPercent: number
  recordedAt: Date
}

export interface GameStoreRecord {
  id: string
  storeId: string
  storeName: string
  externalId: string
  storeUrl: string
  latestPrice: GamePriceRecord | null
  priceHistory?: GamePriceRecord[]
}

export interface GameDetails {
  id: string
  title: string
  slug: string
  imageUrl: string | null
  createdAt: Date
  updatedAt: Date
  stores: GameStoreRecord[]
}

export interface RegisterGameResult {
  created: boolean
  game: GameDetails
}
