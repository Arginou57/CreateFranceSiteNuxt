import { defineEventHandler } from 'h3'

// Votes of the current year on every voting site (server/utils/votes.ts). Kept as "totalVotes" for the pages.
export default defineEventHandler(async () => {
  const v = await getVotes()
  return { totalVotes: v.year, year: v.day.slice(0, 4) }
})
