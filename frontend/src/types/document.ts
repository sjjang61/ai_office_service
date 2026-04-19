import type { UserBrief } from './user'

export type DocType = 'doc' | 'sheet' | 'slide'
export type Permission = 'view' | 'comment' | 'edit'

export interface Document {
  id: number
  owner_id: number
  title: string
  doc_type: DocType
  content_key: string | null
  thumb_key: string | null
  size_bytes: number
  is_public: boolean
  created_at: string
  updated_at: string
  owner: UserBrief | null
}

export interface DocumentListResponse {
  items: Document[]
  total: number
  page: number
  size: number
}

export interface Share {
  id: number
  document_id: number
  user_id: number | null
  share_token: string | null
  permission: Permission
  expires_at: string | null
  created_at: string
  user: UserBrief | null
}

export interface Revision {
  id: number
  document_id: number
  user_id: number
  snapshot_key: string | null
  message: string | null
  created_at: string
  user: UserBrief | null
}

export interface Comment {
  id: number
  document_id: number
  user_id: number
  parent_id: number | null
  anchor_json: Record<string, unknown> | null
  body: string
  resolved: boolean
  created_at: string
  updated_at: string
  user: UserBrief | null
  replies: Comment[]
}

export interface Notification {
  id: number
  user_id: number
  actor_id: number
  type: 'mention' | 'share_invite' | 'comment_reply' | 'doc_shared'
  document_id: number | null
  comment_id: number | null
  payload: Record<string, unknown> | null
  is_read: boolean
  created_at: string
  actor: UserBrief | null
}
