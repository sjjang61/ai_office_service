import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { WebsocketProvider } from 'y-websocket'
import {
  ChevronLeft, Share2, MessageSquare, Clock, Download, Bell,
} from 'lucide-react'
import type { Document } from '@/types/document'
import { useUpdateDocument } from '@/hooks/useDocument'
import { useUIStore } from '@/stores/uiStore'
import { useAuthStore } from '@/stores/authStore'
import { UserAvatars } from '@/components/collab/UserAvatars'
import { ShareModal } from '@/components/share/ShareModal'
import { notificationsApi } from '@/api/notifications'
import { useQuery } from '@tanstack/react-query'

const DOC_TYPE_LABELS = { doc: '문서', sheet: '스프레드시트', slide: '프레젠테이션' }

interface Props {
  document: Document
  provider: WebsocketProvider | null
}

export function Topbar({ document: doc, provider }: Props) {
  const navigate = useNavigate()
  const [title, setTitle] = useState(doc.title)
  const [editingTitle, setEditingTitle] = useState(false)
  const [showShare, setShowShare] = useState(false)
  const { mutate: updateDoc } = useUpdateDocument(doc.id)
  const { setCommentPanelOpen, commentPanelOpen } = useUIStore()
  const user = useAuthStore((s) => s.user)

  const { data: unread } = useQuery({
    queryKey: ['unread-count'],
    queryFn: notificationsApi.unreadCount,
    refetchInterval: 30000,
  })

  const handleTitleBlur = () => {
    setEditingTitle(false)
    if (title !== doc.title) {
      updateDoc({ title })
    }
  }

  return (
    <header className="h-14 border-b border-gray-200 bg-white flex items-center px-3 gap-2 shrink-0">
      <button
        onClick={() => navigate('/')}
        className="text-gray-400 hover:text-gray-600 p-1.5 rounded hover:bg-gray-100"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>

      {/* 문서 타입 아이콘 */}
      <div className="text-xs text-gray-400 font-medium">
        {DOC_TYPE_LABELS[doc.doc_type as keyof typeof DOC_TYPE_LABELS]}
      </div>

      {/* 제목 */}
      {editingTitle ? (
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={handleTitleBlur}
          onKeyDown={(e) => e.key === 'Enter' && handleTitleBlur()}
          autoFocus
          className="text-base font-medium text-gray-800 px-2 py-1 border border-blue-400 rounded focus:outline-none"
        />
      ) : (
        <h1
          onClick={() => setEditingTitle(true)}
          className="text-base font-medium text-gray-800 cursor-text px-2 py-1 rounded hover:bg-gray-100 truncate max-w-xs"
        >
          {title}
        </h1>
      )}

      <div className="flex-1" />

      {/* 협업자 아바타 */}
      {provider && <UserAvatars provider={provider} />}

      {/* 댓글 */}
      <button
        onClick={() => setCommentPanelOpen(!commentPanelOpen)}
        className={`p-2 rounded hover:bg-gray-100 transition-colors ${
          commentPanelOpen ? 'text-blue-600 bg-blue-50' : 'text-gray-500'
        }`}
        title="댓글"
      >
        <MessageSquare className="w-5 h-5" />
      </button>

      {/* 버전 이력 */}
      <button className="p-2 rounded hover:bg-gray-100 text-gray-500" title="버전 이력">
        <Clock className="w-5 h-5" />
      </button>

      {/* 알림 */}
      <button className="p-2 rounded hover:bg-gray-100 text-gray-500 relative" title="알림">
        <Bell className="w-5 h-5" />
        {(unread?.count ?? 0) > 0 && (
          <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center">
            {unread!.count > 9 ? '9+' : unread!.count}
          </span>
        )}
      </button>

      {/* 공유 */}
      <button
        onClick={() => setShowShare(true)}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
      >
        <Share2 className="w-4 h-4" />
        공유
      </button>

      {/* 사용자 아바타 */}
      <div
        className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium ml-1"
        style={{ background: '#5c7cfa' }}
        title={user?.name}
      >
        {user?.name?.[0] ?? 'U'}
      </div>

      {showShare && (
        <ShareModal
          documentId={doc.id}
          isOpen={showShare}
          onClose={() => setShowShare(false)}
        />
      )}
    </header>
  )
}
