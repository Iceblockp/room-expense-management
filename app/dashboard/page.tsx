"use client"
import { useState, useEffect } from "react"
import { AuthGuard } from "@/components/auth-guard"
import { Navigation } from "@/components/navigation"
import { RoomSelector } from "@/components/room-selector"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Users, Receipt, Banknote, AlertTriangle, Trash2, UserMinus } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { useAuth } from "@/components/auth-provider"
import { useDeleteRoom, useKickMember } from "@/hooks/use-api"
import { apiClient } from "@/lib/api-client"
import { formatMMK, splitEquallyNumber } from "@/lib/utils"

interface Membership {
  id: string
  role: string
  user: {
    id: string
    name: string
    email: string
    image?: string
  }
}

interface Expense {
  id: string
  title: string
  amount: string
  payer: {
    id: string
    name: string
    email: string
    image?: string
  }
  participants?: Array<{
    user: {
      id: string
      name: string
      email: string
      image?: string
    }
  }>
  createdAt: string
}

interface Round {
  id: string
  status: string
  expenses: Expense[]
  _count: {
    expenses: number
  }
}

interface Room {
  id: string
  name: string
  memberships: Membership[]
  rounds: Round[]
}

export default function DashboardPage() {
  const { user } = useAuth()
  const [selectedRoomId, setSelectedRoomId] = useState<string>("")
  const [roomData, setRoomData] = useState<Room | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [balances, setBalances] = useState<Record<string, number>>({})
  const [showDeleteRoomDialog, setShowDeleteRoomDialog] = useState(false)
  const [kickingMember, setKickingMember] = useState<Membership | null>(null)
  const { toast } = useToast()
  const deleteRoomMutation = useDeleteRoom()
  const kickMemberMutation = useKickMember()

  useEffect(() => {
    if (selectedRoomId) {
      fetchRoomData()
    }
  }, [selectedRoomId])

  const fetchRoomData = async () => {
    if (!selectedRoomId) return

    setIsLoading(true)
    try {
      const data = await apiClient.getRoom(selectedRoomId)
      setRoomData(data.room)
      calculateBalances(data.room)
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load room data",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const calculateBalances = (room: Room) => {
    if (!room.rounds.length || !room.rounds[0].expenses.length) {
      setBalances({})
      return
    }

    // Mirrors calculateSettlements in lib/settlement-utils.ts: each expense only
    // moves the people it was shared between, not the whole room.
    const currentRound = room.rounds[0]
    const memberIds = room.memberships.map((membership) => membership.user.id)
    const newBalances: Record<string, number> = {}

    // Everyone starts square
    memberIds.forEach((userId) => {
      newBalances[userId] = 0
    })

    currentRound.expenses.forEach((expense) => {
      const amount = Number.parseFloat(expense.amount)
      // Expenses predating selectable splits were shared by the whole room
      const participantIds = expense.participants?.length
        ? expense.participants.map((participant) => participant.user.id)
        : memberIds

      // The payer fronted the whole amount, whether or not they shared in it
      newBalances[expense.payer.id] = (newBalances[expense.payer.id] ?? 0) + amount

      Object.entries(splitEquallyNumber(amount, participantIds)).forEach(([userId, share]) => {
        newBalances[userId] = (newBalances[userId] ?? 0) - share
      })
    })

    setBalances(newBalances)
  }

  const generateSettlements = async () => {
    if (!selectedRoomId) return

    try {
      await apiClient.generateSettlements(selectedRoomId)

      toast({
        title: "Success",
        description: "Settlements generated successfully",
      })
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to generate settlements",
        variant: "destructive",
      })
    }
  }

  const handleDeleteRoom = async () => {
    if (!selectedRoomId) return
    try {
      await deleteRoomMutation.mutateAsync(selectedRoomId)
      setShowDeleteRoomDialog(false)
      setSelectedRoomId("")
      setRoomData(null)
      setBalances({})
    } catch {
      // Error toast is handled in useDeleteRoom
    }
  }

  const handleKickMember = async () => {
    if (!selectedRoomId || !kickingMember) return
    try {
      await kickMemberMutation.mutateAsync({
        roomId: selectedRoomId,
        memberId: kickingMember.id,
      })
      setKickingMember(null)
      await fetchRoomData()
    } catch {
      // Error toast is handled in useKickMember
    }
  }

  const currentRound = roomData?.rounds?.[0]
  const totalExpenses = currentRound?.expenses.reduce((sum, expense) => sum + Number.parseFloat(expense.amount), 0) || 0
  const shouldClearRound = totalExpenses > 0 && Object.values(balances).some((balance) => Math.abs(balance) > 0.01)
  const isAdmin = roomData?.memberships.find((m) => m.user.id === user?.id)?.role === "ADMIN"

  return (
    <AuthGuard>
      <div className="min-h-dvh bg-background">
        <Navigation />
        <div className="container mx-auto px-4 py-6 pb-24 md:py-8 md:pb-8">
          <div className="grid lg:grid-cols-4 gap-6 lg:gap-8">
            {/* Room Selector Sidebar */}
            <div className="lg:col-span-1">
              <RoomSelector selectedRoomId={selectedRoomId} onRoomSelect={setSelectedRoomId} />
            </div>

            {/* Main Dashboard Content */}
            <div className="lg:col-span-3">
              {!selectedRoomId ? (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12">
                    <Users className="h-12 w-12 text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium mb-2">Select a Room</h3>
                    <p className="text-muted-foreground text-center">
                      Choose a room from the sidebar to view expenses and manage settlements.
                    </p>
                  </CardContent>
                </Card>
              ) : isLoading ? (
                <div className="space-y-4">
                  <div className="animate-pulse h-32 bg-muted rounded-lg" />
                  <div className="animate-pulse h-64 bg-muted rounded-lg" />
                </div>
              ) : roomData ? (
                <div className="space-y-6">
                  {/* Room Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="min-w-0">
                      <h1 className="text-2xl font-bold truncate">{roomData.name}</h1>
                      <p className="text-xs sm:text-sm text-muted-foreground break-all">Room ID: {roomData.id}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {shouldClearRound && (
                        <Button size="sm" className="h-10 sm:h-9" onClick={generateSettlements}>
                          Generate Settlements
                        </Button>
                      )}
                      {isAdmin && (
                        <Button
                          variant="destructive"
                          size="sm"
                          className="h-10 sm:h-9"
                          onClick={() => setShowDeleteRoomDialog(true)}
                        >
                          <Trash2 className="h-4 w-4 mr-1.5" />
                          Delete Room
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Alerts */}
                  {shouldClearRound && (
                    <Alert>
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription>
                        This round has expenses that need to be settled. Generate settlements to balance accounts.
                      </AlertDescription>
                    </Alert>
                  )}

                  {/* Stats Cards */}
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Members</CardTitle>
                        <Users className="h-4 w-4 text-muted-foreground" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">{roomData.memberships.length}</div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Current Round Expenses</CardTitle>
                        <Receipt className="h-4 w-4 text-muted-foreground" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">{currentRound?._count.expenses || 0}</div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Amount</CardTitle>
                        <Banknote className="h-4 w-4 text-muted-foreground" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">{formatMMK(totalExpenses)}</div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Members and Balances */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Members & Balances</CardTitle>
                      <CardDescription>Current balance for each member in this round</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        {roomData.memberships.map((membership) => {
                          const balance = balances[membership.user.id] || 0
                          const isPositive = balance > 0.01
                          const isNegative = balance < -0.01

                          return (
                            <div
                              key={membership.id}
                              className="flex items-center justify-between gap-3 p-3 rounded-lg border"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <Avatar className="h-9 w-9 shrink-0">
                                  <AvatarImage src={membership.user.image || ""} alt={membership.user.name} />
                                  <AvatarFallback>
                                    <Users className="h-4 w-4" />
                                  </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <p className="font-medium truncate">{membership.user.name}</p>
                                    {membership.role === "ADMIN" && (
                                      <Badge variant="secondary" className="shrink-0">
                                        Admin
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-sm text-muted-foreground truncate">{membership.user.email}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <div className="text-right">
                                  <p
                                    className={`font-medium text-sm sm:text-base ${
                                      isPositive
                                        ? "text-green-600"
                                        : isNegative
                                          ? "text-red-600"
                                          : "text-muted-foreground"
                                    }`}
                                  >
                                    {isPositive ? "+" : ""}
                                    {formatMMK(balance)}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {isPositive ? "Overpaid" : isNegative ? "Owes" : "Even"}
                                  </p>
                                </div>
                                {isAdmin && membership.user.id !== user?.id && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-10 w-10 text-destructive hover:text-destructive hover:bg-destructive/10"
                                    aria-label={`Remove ${membership.user.name} from room`}
                                    onClick={() => setKickingMember(membership)}
                                  >
                                    <UserMinus className="h-4 w-4" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Recent Expenses */}
                  {(currentRound?.expenses.length ?? 0) > 0 && currentRound && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Recent Expenses</CardTitle>
                        <CardDescription>Latest expenses in the current round</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-3">
                          {currentRound.expenses.slice(0, 5).map((expense) => (
                            <div key={expense.id} className="flex items-center justify-between p-3 rounded-lg border">
                              <div>
                                <p className="font-medium">{expense.title}</p>
                                <p className="text-sm text-muted-foreground">
                                  Paid by {expense.payer.name} • {new Date(expense.createdAt).toLocaleDateString()}
                                </p>
                              </div>
                              <p className="font-medium">{formatMMK(Number.parseFloat(expense.amount))}</p>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              ) : (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12">
                    <p className="text-muted-foreground">Failed to load room data</p>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Delete Room Confirmation */}
      <AlertDialog open={showDeleteRoomDialog} onOpenChange={setShowDeleteRoomDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &ldquo;{roomData?.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the room along with all its members, expenses, rounds, and settlements. This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel autoFocus disabled={deleteRoomMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                handleDeleteRoom()
              }}
              disabled={deleteRoomMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteRoomMutation.isPending ? "Deleting..." : "Delete Room"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Kick Member Confirmation */}
      <AlertDialog open={!!kickingMember} onOpenChange={(open) => !open && setKickingMember(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {kickingMember?.user.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {kickingMember && Math.abs(balances[kickingMember.user.id] || 0) > 0.01 ? (
                <>
                  This member currently has a non-zero balance (
                  {formatMMK(balances[kickingMember.user.id] || 0)}) in the active round. Existing expense splits will
                  be preserved, but they will no longer have access to this room.
                </>
              ) : (
                <>
                  They will lose access to this room and its expenses. Existing expense splits they participated in
                  will be preserved.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel autoFocus disabled={kickMemberMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                handleKickMember()
              }}
              disabled={kickMemberMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {kickMemberMutation.isPending ? "Removing..." : "Remove Member"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AuthGuard>
  )
}
