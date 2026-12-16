import { useAuth } from "../context/AuthContext.tsx"

// Barra pequena de sessão: mostra quem entrou ou o botão de login
export function AuthStatus() {
  const { user, isLoading, login, logout } = useAuth()

  if (isLoading) {
    return <span>VERIFICANDO SESSAO...</span>
  }

  if (user) {
    return (
      <>
        <span>CONECTADO: {String(user.username ?? "").toUpperCase()}</span>
        <button
          type="button"
          className="btn"
          onClick={() => void logout()}
        >
          SAIR
        </button>
      </>
    )
  }

  return (
    <button type="button" className="btn btn--primary" onClick={login}>
      ENTRAR COM DISCORD
    </button>
  )
}
