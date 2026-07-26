"use client"

import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { formatMMK, splitEquallyNumber } from "@/lib/utils"

interface Member {
  id: string
  user: {
    id: string
    name: string
    email: string
  }
}

interface ParticipantPickerProps {
  members: Member[]
  selectedIds: string[]
  onChange: (ids: string[]) => void
  /** Drives the live "each" preview; 0 while the amount field is empty. */
  amount: number
  currentUserId?: string
  idPrefix?: string
}

export function ParticipantPicker({
  members,
  selectedIds,
  onChange,
  amount,
  currentUserId,
  idPrefix = "participant",
}: ParticipantPickerProps) {
  const everyoneSelected = members.length > 0 && selectedIds.length === members.length
  const shares = amount > 0 ? splitEquallyNumber(amount, selectedIds) : {}

  const toggleMember = (userId: string, checked: boolean) => {
    onChange(checked ? [...selectedIds, userId] : selectedIds.filter((id) => id !== userId))
  }

  const toggleEveryone = (checked: boolean) => {
    onChange(checked ? members.map((member) => member.user.id) : [])
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>Shared By *</Label>
        <div className="flex items-center gap-2">
          <Checkbox
            id={`${idPrefix}-everyone`}
            checked={everyoneSelected}
            onCheckedChange={(checked) => toggleEveryone(checked === true)}
          />
          <Label htmlFor={`${idPrefix}-everyone`} className="text-sm font-normal text-muted-foreground">
            Everyone
          </Label>
        </div>
      </div>

      <div className="max-h-40 space-y-1 overflow-y-auto rounded-md border p-2">
        {members.map((member) => {
          const isSelected = selectedIds.includes(member.user.id)

          return (
            <div key={member.user.id} className="flex items-center justify-between gap-2 rounded px-1 py-1">
              <div className="flex min-w-0 items-center gap-2">
                <Checkbox
                  id={`${idPrefix}-${member.user.id}`}
                  checked={isSelected}
                  onCheckedChange={(checked) => toggleMember(member.user.id, checked === true)}
                />
                <Label
                  htmlFor={`${idPrefix}-${member.user.id}`}
                  className="truncate text-sm font-normal cursor-pointer"
                >
                  {member.user.name} {member.user.id === currentUserId ? "(You)" : ""}
                </Label>
              </div>

              {isSelected && shares[member.user.id] !== undefined && (
                <span className="shrink-0 text-xs text-muted-foreground">{formatMMK(shares[member.user.id])}</span>
              )}
            </div>
          )
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        {selectedIds.length === 0
          ? "Select at least one person to share this expense."
          : `Split between ${selectedIds.length} ${selectedIds.length === 1 ? "person" : "people"}${
              amount > 0 ? "" : " — enter an amount to see each share"
            }`}
      </p>
    </div>
  )
}
