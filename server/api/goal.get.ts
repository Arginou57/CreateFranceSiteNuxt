// Monthly goal bar of the site: percentage reached, never the amounts.
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'public, max-age=300')
  try {
    return (await publicGoal()) ?? { month: null, goal: 0, pct: 0, reached: false }
  } catch {
    return { month: null, goal: 0, pct: 0, reached: false } // PayPal down: the bar simply hides
  }
})
