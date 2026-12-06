import { setTimeout as delay } from "node:timers/promises"
import { pool } from "./pool.js"
import { registerGame } from "../../modules/games/games.service.js"

// Lista curada de 35 jogos populares da Steam (Tier 1)
const POPULAR_STEAM_APP_IDS = [
  "1245620", // ELDEN RING
  "1086940", // Baldur's Gate 3
  "1091500", // Cyberpunk 2077
  "1174180", // Red Dead Redemption 2
  "271590",  // Grand Theft Auto V
  "292030",  // The Witcher 3: Wild Hunt
  "367520",  // Hollow Knight
  "1145360", // Hades
  "413150",  // Stardew Valley
  "105600",  // Terraria
  "730",     // Counter-Strike 2
  "570",     // Dota 2
  "1172470", // Apex Legends
  "252490",  // Rust
  "1623730", // Palworld
  "2358720", // Black Myth: Wukong
  "553850",  // HELLDIVERS 2
  "990080",  // Hogwarts Legacy
  "814380",  // Sekiro: Shadows Die Twice
  "374320",  // DARK SOULS III
  "1593500", // God of War
  "1817070", // Marvel's Spider-Man Remastered
  "1888930", // The Last of Us Part I
  "2050650", // Resident Evil 4
  "582010",  // Monster Hunter: World
  "588650",  // Dead Cells
  "504230",  // Celeste
  "268910",  // Cuphead
  "632470",  // Disco Elysium - The Final Cut
  "427520",  // Factorio
  "294100",  // RimWorld
  "892970",  // Valheim
  "548430",  // Deep Rock Galactic
  "264710",  // Subnautica
  "1551360", // Forza Horizon 5
]

async function seedPopularGames() {
  console.log(`Seeding ${POPULAR_STEAM_APP_IDS.length} popular Steam games...`)

  let created = 0
  let updated = 0
  let failed = 0

  for (let index = 0; index < POPULAR_STEAM_APP_IDS.length; index++) {
    const appId = POPULAR_STEAM_APP_IDS[index]

    try {
      const result = await registerGame({ storeId: "steam", externalId: appId })
      if (result.created) {
        created++
        console.log(`[NEW] ${result.game.title} (${appId})`)
      } else {
        updated++
        console.log(`[OK]  ${result.game.title} (${appId})`)
      }
    } catch (error) {
      failed++
      console.error(
        `[ERR] AppID ${appId}:`,
        error instanceof Error ? error.message : error,
      )
    }

    if (index < POPULAR_STEAM_APP_IDS.length - 1) {
      await delay(1200)
    }
  }

  console.log(
    `Seed finished: created=${created}, updated=${updated}, failed=${failed}`,
  )
}

seedPopularGames()
  .catch((error) => {
    console.error("Seed failed:", error)
    process.exitCode = 1
  })
  .finally(() => pool.end())
