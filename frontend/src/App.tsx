import { Link, Route, Routes } from "react-router-dom"
import { HomePage } from "./pages/HomePage.tsx"

function GameDetailsPlaceholder() {
  return (
    <main className="container">
      <section className="panel">
        <h1 className="pixel-title">DETALHES DO JOGO</h1>
        <p style={{ color: "var(--text-secondary)", margin: "12px 0 20px" }}>
          Página de detalhes e gráfico em escadinha será implementada na Etapa F4.
        </p>
        <Link to="/" className="btn">
          VOLTAR
        </Link>
      </section>
    </main>
  )
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/games/:id" element={<GameDetailsPlaceholder />} />
    </Routes>
  )
}
