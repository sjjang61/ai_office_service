import * as Y from 'yjs'
import { IndexeddbPersistence } from 'y-indexeddb'
import { useState, useEffect } from 'react'

export function useOfflineSync(ydoc: Y.Doc, documentId: string) {
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [pendingUpdates, setPendingUpdates] = useState(0)
  const [localSynced, setLocalSynced] = useState(false)

  useEffect(() => {
    const idb = new IndexeddbPersistence(`cloudoffice-${documentId}`, ydoc)

    idb.on('synced', () => {
      setLocalSynced(true)
    })

    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    const onUpdate = (_update: Uint8Array, origin: unknown) => {
      if (origin !== 'remote') {
        setPendingUpdates((n) => n + 1)
      } else {
        setPendingUpdates(0)
      }
    }

    ydoc.on('update', onUpdate)

    return () => {
      idb.destroy()
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      ydoc.off('update', onUpdate)
    }
  }, [ydoc, documentId])

  return { isOnline, pendingUpdates, localSynced }
}
