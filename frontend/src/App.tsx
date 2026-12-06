import { Route, Routes } from "react-router-dom"

// Componente raiz com definição inicial das rotas da aplicação
export function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <main>
            <h1>GamePrice Monitor</h1>
            <p>Frontend initialized.</p>
          </main>
        }
      />
    </Routes>
  )
}
