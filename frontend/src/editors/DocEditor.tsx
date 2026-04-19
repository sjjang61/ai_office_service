import * as Y from 'yjs'
import type { WebsocketProvider } from 'y-websocket'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Collaboration from '@tiptap/extension-collaboration'
import CollaborationCursor from '@tiptap/extension-collaboration-cursor'
import Underline from '@tiptap/extension-underline'
import TextAlign from '@tiptap/extension-text-align'
import Image from '@tiptap/extension-image'
import Table from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import TextStyle from '@tiptap/extension-text-style'
import Color from '@tiptap/extension-color'
import Highlight from '@tiptap/extension-highlight'
import { useAuthStore } from '@/stores/authStore'
import { DocToolbar } from './DocToolbar'
import { CursorOverlay } from '@/components/collab/CursorOverlay'
import { CommentThread } from '@/components/collab/CommentThread'
import { useUIStore } from '@/stores/uiStore'

interface Props {
  documentId: string
  ydoc: Y.Doc
  provider: WebsocketProvider | null
  synced: boolean
}

export function DocEditor({ documentId, ydoc, provider, synced }: Props) {
  const user = useAuthStore((s) => s.user)
  const commentPanelOpen = useUIStore((s) => s.commentPanelOpen)

  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({ history: false }),
        Collaboration.configure({ document: ydoc, field: 'content' }),
        CollaborationCursor.configure({
          provider: provider ?? undefined,
          user: {
            name: user?.name ?? 'Guest',
            color: '#5c7cfa',
          },
        }),
        Underline,
        TextAlign.configure({ types: ['heading', 'paragraph'] }),
        Image,
        Table.configure({ resizable: true }),
        TableRow,
        TableCell,
        TableHeader,
        TextStyle,
        Color,
        Highlight.configure({ multicolor: true }),
      ],
      editorProps: {
        attributes: {
          class: 'prose max-w-none focus:outline-none min-h-full p-16',
        },
      },
    },
    [synced]
  )

  return (
    <div className="h-full flex flex-col">
      {editor && <DocToolbar editor={editor} />}
      <div className="flex-1 overflow-auto flex">
        <div className="flex-1 bg-gray-100">
          <div className="max-w-4xl mx-auto my-8 bg-white shadow-sm min-h-[calc(100vh-200px)] relative">
            {!synced && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-blue-50 text-blue-600 text-sm px-3 py-1 rounded-full z-10">
                동기화 중...
              </div>
            )}
            <EditorContent editor={editor} className="h-full" />
          </div>
        </div>
        {commentPanelOpen && (
          <CommentThread documentId={Number(documentId)} provider={provider} />
        )}
      </div>
    </div>
  )
}
