import { sendDiscordDirectMessage } from "../../integrations/discord/discord.client.js"
import { findUserById } from "../auth/auth.repository.js"
import type { PriceAlert } from "./alerts.types.js"

interface TriggeredAlertContext {
    title: string
    currency: string
    currentPrice: number
    storeUrl: string
}

// Agrupa os alertas disparados por dono e envia uma única DM para cada pessoa.
// Falhas de notificação nunca derrubam a coleta de preços.
export async function notifyTriggeredAlerts(
    alerts: PriceAlert[],
    context: TriggeredAlertContext,
): Promise<void> {
    if (alerts.length === 0) {
        return
    }

    const alertsByUser = new Map<string, PriceAlert[]>()
    for (const alert of alerts) {
        // Alertas legados sem dono não têm para quem enviar a mensagem
        if (!alert.userId) {
            continue
        }

        const userAlerts = alertsByUser.get(alert.userId) ?? []
        userAlerts.push(alert)
        alertsByUser.set(alert.userId, userAlerts)
    }

    if (alertsByUser.size === 0) {
        return
    }

    const formatMoney = (value: number) =>
        new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: context.currency,
        }).format(value)

    const buildMessage = (userAlerts: PriceAlert[]) => {
        const targets = userAlerts
            .map((alert) => formatMoney(alert.targetPrice))
            .join(", ")

        return (
            `GAMEPRICEMONITOR\n` +
            `O preço de ${context.title} chegou a ${formatMoney(context.currentPrice)}!\n` +
            `Sua meta foi atingida: ${targets}\n` +
            `${context.storeUrl}`
        )
    }

    for (const [userId, userAlerts] of alertsByUser) {
        let discordId: string | null = null

        try {
            const user = await findUserById(userId)
            discordId = user?.discordId ?? null
        } catch (error) {
            console.error(
                "Failed to load user for alert notification:",
                error instanceof Error ? error.message : error,
            )
        }

        if (!discordId) {
            continue
        }

        try {
            await sendDiscordDirectMessage(discordId, buildMessage(userAlerts))
        } catch (error) {
            console.error(
                "Failed to send Discord alert DM:",
                error instanceof Error ? error.message : error,
            )
        }
    }
}
