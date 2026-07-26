import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatMMK(amount: number): string {
  return `${amount.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })} MMK`
}

/**
 * Splits an expense equally between its participants, in whole kyat, with any
 * leftover handed out a kyat at a time in a fixed order so the shares add back
 * up to the original amount.
 *
 * This is the client-side twin of `splitEqually` in lib/split-utils.ts, which
 * is what actually decides settlements — it lives here instead so client
 * components don't pull Prisma's Decimal runtime into the browser bundle.
 * Keep the two in step.
 */
export function splitEquallyNumber(amount: number, participantIds: string[]): Record<string, number> {
  const shares: Record<string, number> = {}
  if (participantIds.length === 0) return shares

  const ordered = [...participantIds].sort()
  const base = Math.floor(amount / ordered.length)
  let remainder = amount - base * ordered.length

  ordered.forEach((userId) => {
    const extra = Math.min(remainder, 1)
    remainder -= extra
    shares[userId] = base + extra
  })

  return shares
}
