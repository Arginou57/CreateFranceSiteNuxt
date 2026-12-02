import { defineEventHandler } from 'h3'

// Votes today and this month on every voting site (server/utils/votes.ts), Paris time.
export default defineEventHandler(async () => {
  const v = await getVotes()
  return { votesToday: v.today, votesMonth: v.month, date: v.day }
})
