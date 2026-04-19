import client from './client'
import type { Comment } from '@/types/document'

export const commentsApi = {
  list: (documentId: number) =>
    client.get<Comment[]>('/comments', { params: { document_id: documentId } }).then((r) => r.data),

  create: (data: {
    document_id: number
    body: string
    parent_id?: number
    anchor_json?: Record<string, unknown>
  }) => client.post<Comment>('/comments', data).then((r) => r.data),

  update: (id: number, body: string) =>
    client.patch<Comment>(`/comments/${id}`, { body }).then((r) => r.data),

  delete: (id: number) => client.delete(`/comments/${id}`),

  resolve: (id: number) =>
    client.post<Comment>(`/comments/${id}/resolve`).then((r) => r.data),
}
