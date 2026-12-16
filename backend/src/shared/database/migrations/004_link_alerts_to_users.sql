-- Vincula o campo user_id dos alertas à tabela de usuários.
-- Alertas antigos com user_id NULL continuam válidos (FK aceita NULL).
ALTER TABLE alerts
ADD CONSTRAINT fk_alerts_user_id
FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;

-- Acelera a listagem de alertas por usuário
CREATE INDEX IF NOT EXISTS idx_alerts_user_id ON alerts (user_id);
