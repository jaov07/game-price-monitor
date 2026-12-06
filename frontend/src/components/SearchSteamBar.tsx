import { useState } from "react"
import type { FormEvent } from "react"

interface SearchSteamBarProps {
  isLoading: boolean
  onSearch: (query: string) => void
}

// Formulário de pesquisa de jogos na Steam
export function SearchSteamBar({ isLoading, onSearch }: SearchSteamBarProps) {
  const [query, setQuery] = useState("")

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = query.trim()
    if (!trimmed) {
      return
    }
    onSearch(trimmed)
  }

  return (
    <form className="search-form" onSubmit={handleSubmit}>
      <label htmlFor="steam-search-input" className="search-label">
        BUSCAR JOGO NA STEAM
      </label>
      <div className="search-controls">
        <input
          id="steam-search-input"
          type="text"
          className="pixel-input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="EX: ELDEN RING, HOLLOW KNIGHT..."
          disabled={isLoading}
        />
        <button
          type="submit"
          className="btn btn--primary"
          disabled={isLoading || query.trim().length === 0}
        >
          {isLoading ? "BUSCANDO..." : "BUSCAR"}
        </button>
      </div>
    </form>
  )
}
