import { useMemo } from 'react'
import type { WebsocketProvider } from 'y-websocket'
import { useAwareness } from './useAwareness'
import type { CollabUser } from '@/types/collab'

export function useCollaborators(provider: WebsocketProvider | null): CollabUser[] {
  const { collaborators } = useAwareness(provider)

  return useMemo(
    () => [...collaborators.values()].map((s) => s.user).filter(Boolean),
    [collaborators]
  )
}
