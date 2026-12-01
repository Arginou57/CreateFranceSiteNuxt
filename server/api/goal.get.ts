// Monthly goal of the site (home page card, grades section): goal, percentage, amount received capped at the goal.
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'public, max-age=300')
  try {
    return (await publicGoal()) ?? { month: null, goal: 0, pct: 0, reached: false, raised: 0 }
  } catch {
    return { month: null, goal: 0, pct: 0, reached: false, raised: 0 } // PayPal down: the bars simply hide
  }
})
