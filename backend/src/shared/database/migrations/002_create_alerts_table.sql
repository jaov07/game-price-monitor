-- Cria a tabela de alertas de preço (user_id fica NULL até a implementação do login com Discord)
CREATE TABLE IF NOT EXISTS alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NULL,
    game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    target_price NUMERIC(10, 2) NOT NULL CHECK (target_price > 0),
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'triggered')),
    triggered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Índice para acelerar a busca de alertas ativos quando um novo preço é coletado
CREATE INDEX IF NOT EXISTS idx_alerts_active_game ON alerts (game_id, status);
