// Public monthly goal of the site (components/GoalBar.vue): share of the goal reached with the money received this month
// (net, Paris month), from the admin dashboard figures. Leaves the server: the goal, the percentage and the amount
// received capped at the goal (the home page card has always shown it; never more than the goal, owner rule).

let cached: { at: number; data: PublicGoal } | null = null

export interface PublicGoal { month: string; goal: number; pct: number; reached: boolean; raised: number }

export function clearGoalCache() { cached = null }

export async function publicGoal(): Promise<PublicGoal | null> {
  if (cached && Date.now() - cached.at < 10 * 60_000) return cached.data
  if (!paypalConfigured()) return null
  const d = await dashboard(false)
  const goal = await getPublicGoal()
  const net = Math.max(0, d.thisMonth.net)
  const data = {
    month: d.thisMonth.month,
    goal,
    pct: goal > 0 ? Math.min(100, Math.floor((net / goal) * 100)) : 0,
    reached: goal > 0 && net >= goal,
    raised: Math.round(Math.min(net, goal) * 100) / 100,
  }
  cached = { at: Date.now(), data }
  return data
}
