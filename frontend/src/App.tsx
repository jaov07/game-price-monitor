import { Route, Routes } from "react-router-dom"
import { AuthStatus } from "./components/AuthStatus.tsx"
import { AuthProvider } from "./context/AuthContext.tsx"
import { HomePage } from "./pages/HomePage.tsx"
import { GameDetailsPage } from "./pages/GameDetailsPage.tsx"
import { SteamGameDetailsPage } from "./pages/SteamGameDetailsPage.tsx"

export function App() {
  return (
    <AuthProvider>
      <div className="auth-bar container">
        <AuthStatus />
      </div>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/games/:id" element={<GameDetailsPage />} />
        <Route path="/steam/:appId" element={<SteamGameDetailsPage />} />
      </Routes>
    </AuthProvider>
  )
}
