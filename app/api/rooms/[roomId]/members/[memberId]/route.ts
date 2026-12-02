import { type NextRequest, NextResponse } from "next/server"
import { requireAuth, requireRoomMembership } from "@/lib/auth-utils"
import { prisma } from "@/lib/prisma"

export async function DELETE(
  request: NextRequest,
  { params }: { params: { roomId: string; memberId: string } },
) {
  try {
    let user
    try {
      user = await requireAuth()
    } catch {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
    }

    const { roomId, memberId } = params

    let requesterMembership
    try {
      requesterMembership = await requireRoomMembership(user.id, roomId)
    } catch {
      return NextResponse.json({ message: "Not a member of this room" }, { status: 403 })
    }

    if (requesterMembership.role !== "ADMIN") {
      return NextResponse.json({ message: "Only room admins can kick members" }, { status: 403 })
    }

    const targetMembership = await prisma.membership.findFirst({
      where: {
        id: memberId,
        roomId,
      },
    })

    if (!targetMembership) {
      return NextResponse.json({ message: "Member not found in this room" }, { status: 404 })
    }

    if (targetMembership.userId === user.id) {
      return NextResponse.json({ message: "You cannot kick yourself from the room" }, { status: 400 })
    }

    await prisma.membership.delete({
      where: { id: memberId },
    })

    return NextResponse.json({ message: "Member removed from room" })
  } catch (error) {
    console.error("Kick member error:", error)
    return NextResponse.json({ message: "Internal server error" }, { status: 500 })
  }
}
