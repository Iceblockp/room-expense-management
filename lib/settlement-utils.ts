import { prisma } from "./prisma"
import { Decimal } from "@prisma/client/runtime/library"
import { splitEqually } from "./split-utils"

export async function calculateSettlements(roomId: string, roundId: string) {
  // Get all expenses for this round, with who each one is shared between
  const expenses = await prisma.expense.findMany({
    where: { roomId, roundId },
    include: { participants: { select: { userId: true } } },
  })

  // Get all room members
  const memberships = await prisma.membership.findMany({
    where: { roomId },
    include: { user: true },
  })

  if (memberships.length === 0) return []

  // Calculate each person's balance (what they paid - what they owe)
  const balances = new Map<string, Decimal>()

  // Everyone starts square; each expense then moves only the people it involves
  memberships.forEach((membership) => {
    balances.set(membership.userId, new Decimal(0))
  })

  const adjust = (userId: string, delta: Decimal) => {
    balances.set(userId, (balances.get(userId) || new Decimal(0)).add(delta))
  }

  expenses.forEach((expense) => {
    // Every expense should have participants, but fall back to the whole room
    // rather than dropping the amount out of the round entirely.
    const participantIds =
      expense.participants.length > 0
        ? expense.participants.map((participant) => participant.userId)
        : memberships.map((membership) => membership.userId)

    // The payer fronted the whole amount, whether or not they shared in it
    adjust(expense.payerId, expense.amount)

    splitEqually(expense.amount, participantIds).forEach((share, userId) => {
      adjust(userId, share.neg())
    })
  })

  // Generate settlements
  const settlements: Array<{
    fromUserId: string
    toUserId: string
    amount: Decimal
  }> = []

  const creditors: Array<{ userId: string; amount: Decimal }> = []
  const debtors: Array<{ userId: string; amount: Decimal }> = []

  // Separate creditors (positive balance) and debtors (negative balance)
  balances.forEach((balance, userId) => {
    if (balance.gt(0.01)) {
      // They are owed money
      creditors.push({ userId, amount: balance })
    } else if (balance.lt(-0.01)) {
      // They owe money
      debtors.push({ userId, amount: balance.abs() })
    }
  })

  // Create settlements to balance everyone out
  let creditorIndex = 0
  let debtorIndex = 0

  while (creditorIndex < creditors.length && debtorIndex < debtors.length) {
    const creditor = creditors[creditorIndex]
    const debtor = debtors[debtorIndex]

    const settlementAmount = Decimal.min(creditor.amount, debtor.amount)

    if (settlementAmount.gt(0.01)) {
      settlements.push({
        fromUserId: debtor.userId,
        toUserId: creditor.userId,
        amount: settlementAmount,
      })
    }

    creditor.amount = creditor.amount.sub(settlementAmount)
    debtor.amount = debtor.amount.sub(settlementAmount)

    if (creditor.amount.lte(0.01)) creditorIndex++
    if (debtor.amount.lte(0.01)) debtorIndex++
  }

  return settlements
}
