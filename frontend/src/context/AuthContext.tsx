import { createContext, useContext, useEffect, useMemo, useState } from "react"
import type { ReactNode } from "react"
import { getCurrentUser, logoutUser } from "../services/api.ts"
import type { AuthUser } from "../types/game.ts"

interface AuthContextValue {
  user: AuthUser | null
  isLoading: boolean
  login: () => void
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

// Carrega a sessão uma vez ao abrir o app; o JWT fica só no cookie HttpOnly
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()

    void getCurrentUser(controller.signal)
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setIsLoading(false))

    // Limpa o marcador voltado do OAuth para não ficar na URL
    if (new URLSearchParams(window.location.search).has("auth")) {
      window.history.replaceState({}, "", window.location.pathname)
    }

    return () => controller.abort()
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      login: () => {
        window.location.assign("/api/auth/discord")
      },
      logout: async () => {
        await logoutUser()
        setUser(null)
      },
    }),
    [user, isLoading],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth deve ser usado dentro de AuthProvider")
  }
  return context
}
