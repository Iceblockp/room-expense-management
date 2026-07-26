import { Decimal } from "@prisma/client/runtime/library"

/**
 * Splits an expense equally between its participants, in whole kyat.
 *
 * Shares always add back up to the original amount exactly, so balances still
 * sum to zero across a round. Since a total rarely divides evenly, each share
 * is floored to whole kyat and the leftover is handed out a kyat at a time,
 * in a fixed order, until it runs out: 10,000 between 3 becomes 3,334 / 3,333 /
 * 3,333 rather than three lots of 3,333.33.
 *
 * Participants are sorted by id first so the same expense always rounds the
 * same way, whatever order the rows arrive in.
 *
 * `splitEquallyNumber` in lib/utils.ts mirrors this for client components;
 * keep the two in step.
 */
export function splitEqually(amount: Decimal, participantIds: string[]): Map<string, Decimal> {
  const shares = new Map<string, Decimal>()
  if (participantIds.length === 0) return shares

  const ordered = [...participantIds].sort()
  const base = amount.div(ordered.length).floor()
  let remainder = amount.sub(base.mul(ordered.length))

  ordered.forEach((userId) => {
    const extra = Decimal.min(remainder, 1)
    remainder = remainder.sub(extra)
    shares.set(userId, base.add(extra))
  })

  return shares
}
