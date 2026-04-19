import client from './client'
import type { Share } from '@/types/document'

export const shareApi = {
  list: (documentId: number) =>
    client.get<Share[]>(`/share/documents/${documentId}/shares`).then((r) => r.data),

  create: (
    documentId: number,
    data: {
      email?: string
      permission?: 'view' | 'comment' | 'edit'
      is_link_share?: boolean
      expires_at?: string
    }
  ) =>
    client
      .post<Share>(`/share/documents/${documentId}/shares`, data)
      .then((r) => r.data),

  update: (shareId: number, permission: 'view' | 'comment' | 'edit') =>
    client.patch<Share>(`/share/shares/${shareId}`, { permission }).then((r) => r.data),

  delete: (shareId: number) => client.delete(`/share/shares/${shareId}`),

  getByToken: (token: string) =>
    client.get(`/share/link/${token}`).then((r) => r.data),
}
