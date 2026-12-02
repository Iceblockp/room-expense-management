import { type NextRequest, NextResponse } from "next/server"
import { requireAuth, requireRoomMembership } from "@/lib/auth-utils"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest, { params }: { params: { roomId: string } }) {
  try {
    const user = await requireAuth()
    const { roomId } = params

    await requireRoomMembership(user.id, roomId)

    const room = await prisma.room.findUnique({
      where: { id: roomId },
      include: {
        memberships: {
          include: { user: true },
          orderBy: { joinedAt: "asc" },
        },
        rounds: {
          where: { status: "OPEN" },
          include: {
            expenses: {
              include: {
                payer: true,
                participants: {
                  include: {
                    user: { select: { id: true, name: true, email: true, image: true } },
                  },
                },
              },
              orderBy: { createdAt: "desc" },
            },
            _count: {
              select: { expenses: true },
            },
          },
        },
      },
    })

    if (!room) {
      return NextResponse.json({ message: "Room not found" }, { status: 404 })
    }

    return NextResponse.json({ room })
  } catch (error) {
    console.error("Get room error:", error)
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { roomId: string } }) {
  try {
    let user
    try {
      user = await requireAuth()
    } catch {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
    }

    const { roomId } = params

    let membership
    try {
      membership = await requireRoomMembership(user.id, roomId)
    } catch {
      return NextResponse.json({ message: "Not a member of this room" }, { status: 403 })
    }

    if (membership.role !== "ADMIN") {
      return NextResponse.json({ message: "Only room admins can delete a room" }, { status: 403 })
    }

    const existingRoom = await prisma.room.findUnique({ where: { id: roomId } })
    if (!existingRoom) {
      return NextResponse.json({ message: "Room not found" }, { status: 404 })
    }

    await prisma.room.delete({
      where: { id: roomId },
    })

    return NextResponse.json({ message: "Room deleted successfully" })
  } catch (error) {
    console.error("Delete room error:", error)
    return NextResponse.json({ message: "Internal server error" }, { status: 500 })
  }
}
