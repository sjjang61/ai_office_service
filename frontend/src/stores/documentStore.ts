import { create } from 'zustand'
import type { Document } from '@/types/document'

interface DocumentState {
  currentDocument: Document | null
  setCurrentDocument: (doc: Document | null) => void
  updateTitle: (title: string) => void
}

export const useDocumentStore = create<DocumentState>((set) => ({
  currentDocument: null,
  setCurrentDocument: (doc) => set({ currentDocument: doc }),
  updateTitle: (title) =>
    set((state) =>
      state.currentDocument ? { currentDocument: { ...state.currentDocument, title } } : state
    ),
}))
