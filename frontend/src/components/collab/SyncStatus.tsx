import { WifiOff, Loader2, Check, CloudOff } from 'lucide-react'

interface Props {
  isOnline: boolean
  pendingUpdates: number
  synced: boolean
}

export function SyncStatus({ isOnline, pendingUpdates, synced }: Props) {
  if (!isOnline) {
    return (
      <div className="flex items-center gap-1.5 text-amber-600 text-xs">
        <WifiOff className="w-3.5 h-3.5" />
        <span>오프라인 — 변경사항이 로컬에 저장됩니다</span>
      </div>
    )
  }

  if (!synced) {
    return (
      <div className="flex items-center gap-1.5 text-blue-500 text-xs">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        <span>동기화 중...</span>
      </div>
    )
  }

  if (pendingUpdates > 0) {
    return (
      <div className="flex items-center gap-1.5 text-orange-500 text-xs">
        <CloudOff className="w-3.5 h-3.5" />
        <span>저장 중...</span>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-1.5 text-green-600 text-xs">
      <Check className="w-3.5 h-3.5" />
      <span>저장됨</span>
    </div>
  )
}
