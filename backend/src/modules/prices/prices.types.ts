export interface GameStoreTarget {
    id: string
    gameId: string
    storeId: string
    storeName: string
    externalId: string
    storeUrl: string
}

export interface PriceObservation {
    id: string
    currency: string
    initialPrice: number
    finalPrice: number
    discountPercent: number
    recordedAt: Date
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
    currentPrice: PriceObservation | null
    stats: PriceStatistics
    history: PriceObservation[]
}

export interface GamePricesResponse {
    gameId: string
    stores: StorePriceSummary[]
}