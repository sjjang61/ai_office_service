import client from './client'
import type { Document, DocumentListResponse, Revision } from '@/types/document'
import type { DocType } from '@/types/document'

export const documentsApi = {
  list: (params?: {
    doc_type?: DocType
    page?: number
    size?: number
    tab?: 'mine' | 'shared' | 'recent'
  }) => client.get<DocumentListResponse>('/documents', { params }).then((r) => r.data),

  create: (data: { title?: string; doc_type: DocType }) =>
    client.post<Document>('/documents', data).then((r) => r.data),

  get: (id: number) => client.get<Document>(`/documents/${id}`).then((r) => r.data),

  update: (id: number, data: { title?: string; is_public?: boolean }) =>
    client.patch<Document>(`/documents/${id}`, data).then((r) => r.data),

  delete: (id: number) => client.delete(`/documents/${id}`),

  listRevisions: (id: number) =>
    client.get<Revision[]>(`/documents/${id}/revisions`).then((r) => r.data),

  createRevision: (id: number, message?: string) =>
    client.post<Revision>(`/documents/${id}/revisions`, { message }).then((r) => r.data),
}
