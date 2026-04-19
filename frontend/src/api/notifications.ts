import client from './client'
import type { Notification } from '@/types/document'

export const notificationsApi = {
  list: () => client.get<Notification[]>('/notifications').then((r) => r.data),

  markRead: (id: number) =>
    client.patch<Notification>(`/notifications/${id}/read`).then((r) => r.data),

  markAllRead: () => client.patch('/notifications/read-all'),

  unreadCount: () =>
    client.get<{ count: number }>('/notifications/unread-count').then((r) => r.data),
}
