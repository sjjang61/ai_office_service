import { useEffect, useState } from 'react'
import type { WebsocketProvider } from 'y-websocket'
import { useAwareness } from '@/hooks/useAwareness'
import { useAuthStore } from '@/stores/authStore'

interface Props {
  provider: WebsocketProvider | null
}

interface ToastItem {
  id: string
  name: string
  color: string
  action: string
}

export function CollabToast({ provider }: Props) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const { collaborators } = useAwareness(provider)
  const user = useAuthStore((s) => s.user)
  const prevCount = useState(0)[0]

  useEffect(() => {
    const count = collaborators.size
    if (count > prevCount) {
      const newUsers = [...collaborators.values()].slice(prevCount)
      newUsers.forEach((state) => {
        if (state.user.id === String(user?.id)) return
        const toast: ToastItem = {
          id: state.user.id + Date.now(),
          name: state.user.name,
          color: state.user.color,
          action: '편집 중',
        }
        setToasts((prev) => [...prev, toast])
        setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== toast.id))
        }, 3000)
      })
    }
  }, [collaborators, prevCount, user])

  if (toasts.length === 0) return null

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 space-y-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="flex items-center gap-2 bg-gray-800 text-white text-sm px-4 py-2 rounded-full shadow-lg animate-fade-in"
        >
          <div
            className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-medium"
            style={{ background: toast.color }}
          >
            {toast.name[0]}
          </div>
          <span>
            <strong>{toast.name}</strong>이 {toast.action}
          </span>
        </div>
      ))}
    </div>
  )
}
