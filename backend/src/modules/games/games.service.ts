import { NormalizedGameSearchResult } from "../../integrations/steam/steam.types.js";
import { createAppError } from "../../shared/errors/app-error.js";
import { searchSteamGames } from "../../integrations/steam/steam.client.js";

export async function searchGamesInStore(query: string,): Promise<NormalizedGameSearchResult[]> {
    const normalizedQuery = query.trim()
    if (!normalizedQuery) {
        throw createAppError("Search query parameter 'q' is required", 400)
    }

    const games = await searchSteamGames(normalizedQuery)
    return games
}