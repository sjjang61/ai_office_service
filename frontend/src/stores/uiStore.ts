import { create } from 'zustand'

interface UIState {
  sidebarOpen: boolean
  shareModalOpen: boolean
  commentPanelOpen: boolean
  notificationPanelOpen: boolean
  toggleSidebar: () => void
  setShareModalOpen: (open: boolean) => void
  setCommentPanelOpen: (open: boolean) => void
  setNotificationPanelOpen: (open: boolean) => void
}

export const useUIStore = create<UIState>((set) => ({
  sidebarOpen: true,
  shareModalOpen: false,
  commentPanelOpen: false,
  notificationPanelOpen: false,

  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setShareModalOpen: (open) => set({ shareModalOpen: open }),
  setCommentPanelOpen: (open) => set({ commentPanelOpen: open }),
  setNotificationPanelOpen: (open) => set({ notificationPanelOpen: open }),
}))
