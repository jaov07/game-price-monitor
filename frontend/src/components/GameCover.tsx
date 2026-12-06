import { useState } from "react"

interface GameCoverProps {
  src: string | null | undefined
  alt: string
  className?: string
}

// Exibe a capa horizontal (460x215) com renderização pixelada ou bloco "SEM IMG"
export function GameCover({ src, alt, className = "" }: GameCoverProps) {
  const [hasError, setHasError] = useState(false)

  if (!src || hasError) {
    return (
      <div className={`game-cover--fallback ${className}`.trim()} aria-label={alt}>
        SEM IMG
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      className={`game-cover ${className}`.trim()}
      onError={() => setHasError(true)}
    />
  )
}
