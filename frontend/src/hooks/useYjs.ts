import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import { useEffect, useRef, useState } from 'react'
import { useAuthStore } from '@/stores/authStore'
import { env } from '@/env'

function generateColor(seed: string): string {
  let hash = 0
  for (const c of seed) hash = (hash << 5) - hash + c.charCodeAt(0)
  return `hsl(${Math.abs(hash) % 360}, 70%, 55%)`
}

export function useYjs(documentId: string) {
  const token = useAuthStore((s) => s.accessToken)
  const user = useAuthStore((s) => s.user)
  const ydocRef = useRef<Y.Doc>(new Y.Doc())
  const providerRef = useRef<WebsocketProvider | null>(null)
  const [synced, setSynced] = useState(false)
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    if (!token || !documentId) return

    const ydoc = ydocRef.current
    const wsUrl = `${env.wsBaseUrl}/collab`

    const provider = new WebsocketProvider(wsUrl, documentId, ydoc, {
      params: { token },
    })
    providerRef.current = provider

    provider.on('sync', (isSynced: boolean) => {
      setSynced(isSynced)
    })

    provider.on('status', ({ status }: { status: string }) => {
      setConnected(status === 'connected')
    })

    // Awareness 초기화
    provider.awareness.setLocalStateField('user', {
      id: String(user?.id ?? 'guest'),
      name: user?.name ?? 'Guest',
      color: generateColor(documentId + (token ?? '')),
      avatar: user?.avatar_url ?? null,
      permission: 'edit',
    })

    return () => {
      provider.destroy()
      setSynced(false)
      setConnected(false)
    }
  }, [documentId, token, user])

  return {
    ydoc: ydocRef.current,
    provider: providerRef.current,
    synced,
    connected,
  }
}
