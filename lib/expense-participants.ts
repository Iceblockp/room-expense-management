import { prisma } from "./prisma"

/** A bad participant list is the caller's fault, so routes answer 400 rather than 500. */
export class ParticipantValidationError extends Error {}

/**
 * Works out who an expense is shared between, and checks the request is sane.
 *
 * Omitting `participantIds` means "everyone in the room", which is both the
 * common case and what the app did before splits were selectable.
 *
 * Throws on anything that would produce a nonsensical split, so callers get the
 * same failure shape as requireRoomMembership.
 */
export async function resolveParticipantIds(roomId: string, participantIds?: unknown): Promise<string[]> {
  const memberships = await prisma.membership.findMany({
    where: { roomId },
    select: { userId: true },
  })
  const memberIds = memberships.map((membership) => membership.userId)

  if (participantIds === undefined || participantIds === null) {
    return memberIds
  }

  if (!Array.isArray(participantIds)) {
    throw new ParticipantValidationError("Participants must be a list of member ids")
  }

  const unique = Array.from(new Set(participantIds.filter((id): id is string => typeof id === "string" && !!id)))

  if (unique.length === 0) {
    throw new ParticipantValidationError("An expense must be shared between at least one member")
  }

  const outsider = unique.find((id) => !memberIds.includes(id))
  if (outsider) {
    throw new ParticipantValidationError("Everyone sharing an expense must be a member of the room")
  }

  return unique
}
