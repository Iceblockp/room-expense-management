"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Plus, Users, Receipt } from "lucide-react"
import { useRooms, useCreateRoom, useJoinRoom } from "@/hooks/use-api"

interface Room {
  id: string
  name: string
  createdAt: string
  _count: {
    memberships: number
    expenses: number
  }
}

interface RoomSelectorProps {
  selectedRoomId?: string
  onRoomSelect: (roomId: string) => void
}

export function RoomSelector({ selectedRoomId, onRoomSelect }: RoomSelectorProps) {
  const { data: roomsData, isLoading } = useRooms()
  const createRoomMutation = useCreateRoom()
  const joinRoomMutation = useJoinRoom()

  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isJoinOpen, setIsJoinOpen] = useState(false)
  const [newRoomName, setNewRoomName] = useState("")
  const [joinCode, setJoinCode] = useState("")

  const rooms = roomsData?.rooms?.map((membership: any) => membership.room) || []

  // Auto-select first room if none selected
  useEffect(() => {
    if (!selectedRoomId && rooms.length > 0) {
      onRoomSelect(rooms[0].id)
    }
  }, [selectedRoomId, rooms, onRoomSelect])

  const createRoom = async () => {
    if (!newRoomName.trim()) return

    try {
      const result = await createRoomMutation.mutateAsync(newRoomName)
      onRoomSelect(result.room.id)
      setNewRoomName("")
      setIsCreateOpen(false)
    } catch (error) {
      // Error handling is done in the hook
    }
  }

  const joinRoom = async () => {
    if (!joinCode.trim()) return

    try {
      const result = await joinRoomMutation.mutateAsync(joinCode)
      onRoomSelect(result.room.id)
      setJoinCode("")
      setIsJoinOpen(false)
    } catch (error) {
      // Error handling is done in the hook
    }
  }

  if (isLoading) {
    return <div className="animate-pulse h-32 bg-muted rounded-lg" />
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Your Rooms</h2>
        <div className="flex gap-2">
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4 mr-2" />
                Create Room
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Room</DialogTitle>
                <DialogDescription>Create a new room to manage expenses with your roommates.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="roomName">Room Name</Label>
                  <Input
                    id="roomName"
                    placeholder="Enter room name"
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                  />
                </div>
                <Button onClick={createRoom} className="w-full" disabled={createRoomMutation.isPending}>
                  {createRoomMutation.isPending ? "Creating..." : "Create Room"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isJoinOpen} onOpenChange={setIsJoinOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                Join Room
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Join Existing Room</DialogTitle>
                <DialogDescription>Enter the room code to join an existing room.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="joinCode">Room Code</Label>
                  <Input
                    id="joinCode"
                    placeholder="Enter room code"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                  />
                </div>
                <Button onClick={joinRoom} className="w-full" disabled={joinRoomMutation.isPending}>
                  {joinRoomMutation.isPending ? "Joining..." : "Join Room"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {rooms.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-8">
            <p className="text-muted-foreground mb-4">No rooms found. Create or join a room to get started.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Mobile horizontal room switcher */}
          <div className="flex lg:hidden gap-2 overflow-x-auto pb-1 -mx-1 px-1">
            {rooms.map((room: Room) => {
              const isSelected = selectedRoomId === room.id
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => onRoomSelect(room.id)}
                  className={`shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-full border text-sm font-medium transition-colors min-h-[40px] ${
                    isSelected
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card text-foreground hover:bg-accent"
                  }`}
                >
                  <span className="max-w-[140px] truncate">{room.name}</span>
                  <span
                    className={`text-xs px-1.5 py-0.5 rounded-full ${
                      isSelected ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {room._count.memberships}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Desktop vertical room cards */}
          <div className="hidden lg:grid gap-3">
            {rooms.map((room: Room) => (
              <Card
                key={room.id}
                className={`cursor-pointer transition-colors ${
                  selectedRoomId === room.id ? "ring-2 ring-primary" : "hover:bg-accent"
                }`}
                onClick={() => onRoomSelect(room.id)}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-medium truncate">{room.name}</h3>
                      <p className="text-sm text-muted-foreground truncate">Room ID: {room.id}</p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <Badge variant="secondary">
                        <Users className="h-3 w-3 mr-1" />
                        {room._count.memberships}
                      </Badge>
                      <Badge variant="outline">
                        <Receipt className="h-3 w-3 mr-1" />
                        {room._count.expenses}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
