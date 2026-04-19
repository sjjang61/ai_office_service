import type { Permission } from './document'

export interface CollabUser {
  id: string
  name: string
  color: string
  avatar: string | null
  permission: Permission
}

export interface AwarenessState {
  user: CollabUser
  cursor?: {
    anchor: unknown  // Yjs RelativePosition
    head: unknown
  }
  cell?: {
    sheetId: string
    range: string
  }
  slide?: {
    slideId: string
    objectId: string | null
  }
}

export type WsMessageType = 1 | 2 | 3 | 4 | 5 | 6 | 99

export interface WsMessage {
  t: WsMessageType
  d?: number[]
  uid?: string
  users?: CollabUser[]
  event?: string
  payload?: unknown
  code?: number
  msg?: string
}
