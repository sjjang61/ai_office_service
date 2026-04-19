import { useEffect, useState } from 'react'
import type { WebsocketProvider } from 'y-websocket'
import type { AwarenessState } from '@/types/collab'

export function useAwareness(provider: WebsocketProvider | null) {
  const [collaborators, setCollaborators] = useState<Map<number, AwarenessState>>(new Map())

  useEffect(() => {
    if (!provider) return
    const awareness = provider.awareness

    const onChange = () => {
      const states = new Map<number, AwarenessState>()
      awareness.getStates().forEach((state, clientId) => {
        if (clientId !== awareness.clientID && state.user) {
          states.set(clientId, state as AwarenessState)
        }
      })
      setCollaborators(new Map(states))
    }

    awareness.on('change', onChange)
    onChange()

    return () => awareness.off('change', onChange)
  }, [provider])

  const updateCursor = (cursor: AwarenessState['cursor']) => {
    provider?.awareness.setLocalStateField('cursor', cursor)
  }

  const updateCell = (cell: AwarenessState['cell']) => {
    provider?.awareness.setLocalStateField('cell', cell)
  }

  const updateSlide = (slide: AwarenessState['slide']) => {
    provider?.awareness.setLocalStateField('slide', slide)
  }

  return { collaborators, updateCursor, updateCell, updateSlide }
}
