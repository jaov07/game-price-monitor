import { describe, it, expect } from "vitest"
import {
  mapSteamGameDetails,
  mapSteamSearchItem,
  parseSteamPrice,
} from "../../src/integrations/steam/steam.mapper.js"
import type {
  SteamRawAppDetailsData,
  SteamRawSearchItem,
} from "../../src/integrations/steam/steam.types.js"

describe("Steam Mapper", () => {
  describe("parseSteamPrice", () => {
    it("should convert cents into decimal currency values", () => {
      expect(parseSteamPrice(22990)).toBe(229.9)
      expect(parseSteamPrice(1999)).toBe(19.99)
      expect(parseSteamPrice(500)).toBe(5)
    })

    it("should return 0 for undefined, zero or negative values", () => {
      expect(parseSteamPrice(undefined)).toBe(0)
      expect(parseSteamPrice(0)).toBe(0)
      expect(parseSteamPrice(-500)).toBe(0)
    })
  })

  describe("mapSteamSearchItem", () => {
    it("should normalize a paid search item with discount", () => {
      const rawItem: SteamRawSearchItem = {
        id: 1245620,
        name: "ELDEN RING",
        tiny_image: "https://cdn.example.com/elden.jpg",
        price: {
          currency: "BRL",
          initial: 22990,
          final: 16093,
          discount_percent: 30,
        },
      }

      expect(mapSteamSearchItem(rawItem)).toEqual({
        externalId: "1245620",
        title: "ELDEN RING",
        imageUrl: "https://cdn.example.com/elden.jpg",
        currency: "BRL",
        initialPrice: 229.9,
        finalPrice: 160.93,
        discountPercent: 30,
      })
    })

    it("should default currency to BRL and prices to 0 when price is omitted", () => {
      const rawItem: SteamRawSearchItem = {
        id: 730,
        name: "Counter-Strike 2",
        tiny_image: "https://cdn.example.com/cs2.jpg",
      }

      expect(mapSteamSearchItem(rawItem)).toEqual({
        externalId: "730",
        title: "Counter-Strike 2",
        imageUrl: "https://cdn.example.com/cs2.jpg",
        currency: "BRL",
        initialPrice: 0,
        finalPrice: 0,
        discountPercent: 0,
      })
    })
  })

  describe("mapSteamGameDetails", () => {
    it("should normalize full details of a paid game", () => {
      const rawDetails: SteamRawAppDetailsData = {
        type: "game",
        name: "Hollow Knight",
        steam_appid: 367520,
        is_free: false,
        header_image: "https://cdn.example.com/hk.jpg",
        price_overview: {
          currency: "BRL",
          initial: 4699,
          final: 2349,
          discount_percent: 50,
          initial_formatted: "R$ 46,99",
          final_formatted: "R$ 23,49",
        },
      }

      expect(mapSteamGameDetails("367520", rawDetails)).toEqual({
        externalId: "367520",
        title: "Hollow Knight",
        imageUrl: "https://cdn.example.com/hk.jpg",
        storeUrl: "https://store.steampowered.com/app/367520",
        currency: "BRL",
        initialPrice: 46.99,
        finalPrice: 23.49,
        discountPercent: 50,
        isFree: false,
      })
    })

    it("should force prices to 0 for free games", () => {
      const rawDetails: SteamRawAppDetailsData = {
        type: "game",
        name: "Counter-Strike 2",
        steam_appid: 730,
        is_free: true,
        header_image: "https://cdn.example.com/cs2.jpg",
      }

      expect(mapSteamGameDetails("730", rawDetails)).toEqual({
        externalId: "730",
        title: "Counter-Strike 2",
        imageUrl: "https://cdn.example.com/cs2.jpg",
        storeUrl: "https://store.steampowered.com/app/730",
        currency: "BRL",
        initialPrice: 0,
        finalPrice: 0,
        discountPercent: 0,
        isFree: true,
      })
    })

    it("should handle missing price_overview on unreleased or unavailable games", () => {
      const rawDetails: SteamRawAppDetailsData = {
        type: "game",
        name: "Upcoming Title",
        steam_appid: 999999,
        is_free: false,
        header_image: "https://cdn.example.com/upcoming.jpg",
      }

      expect(mapSteamGameDetails("999999", rawDetails)).toEqual({
        externalId: "999999",
        title: "Upcoming Title",
        imageUrl: "https://cdn.example.com/upcoming.jpg",
        storeUrl: "https://store.steampowered.com/app/999999",
        currency: "BRL",
        initialPrice: 0,
        finalPrice: 0,
        discountPercent: 0,
        isFree: false,
      })
    })
  })
})
