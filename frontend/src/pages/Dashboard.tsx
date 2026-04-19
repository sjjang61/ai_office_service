import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  FileText,
  Table,
  Presentation,
  Plus,
  Grid,
  List,
  Search,
  MoreVertical,
  Trash2,
  Share2,
  Download,
  Pencil,
} from 'lucide-react'
import { useDocuments, useCreateDocument, useDeleteDocument } from '@/hooks/useDocument'
import { useLogout } from '@/hooks/useAuth'
import { useAuthStore } from '@/stores/authStore'
import type { DocType, Document } from '@/types/document'
import { ShareModal } from '@/components/share/ShareModal'
import { formatDistanceToNow } from 'date-fns'
import { ko } from 'date-fns/locale'

const DOC_ICONS = {
  doc: FileText,
  sheet: Table,
  slide: Presentation,
}

const DOC_COLORS = {
  doc: 'text-blue-500',
  sheet: 'text-green-500',
  slide: 'text-orange-500',
}

const DOC_LABELS = {
  doc: '문서',
  sheet: '스프레드시트',
  slide: '프레젠테이션',
}

type Tab = 'mine' | 'shared' | 'recent'
type ViewMode = 'grid' | 'list'

export default function Dashboard() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const { mutate: logout } = useLogout()

  const [activeTab, setActiveTab] = useState<Tab>('mine')
  const [filterType, setFilterType] = useState<DocType | undefined>()
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [search, setSearch] = useState('')
  const [showCreateMenu, setShowCreateMenu] = useState(false)
  const [contextMenu, setContextMenu] = useState<{ doc: Document; x: number; y: number } | null>(null)
  const [shareDocId, setShareDocId] = useState<number | null>(null)

  const { data, isLoading } = useDocuments({ tab: activeTab, doc_type: filterType })
  const { mutate: createDoc } = useCreateDocument()
  const { mutate: deleteDoc } = useDeleteDocument()

  const docs = (data?.items ?? []).filter((d) =>
    d.title.toLowerCase().includes(search.toLowerCase())
  )

  const handleCreate = (type: DocType) => {
    createDoc(
      { doc_type: type, title: `새 ${DOC_LABELS[type]}` },
      { onSuccess: (doc) => navigate(`/editor/${doc.id}`) }
    )
    setShowCreateMenu(false)
  }

  const handleContextMenu = (e: React.MouseEvent, doc: Document) => {
    e.preventDefault()
    setContextMenu({ doc, x: e.clientX, y: e.clientY })
  }

  const handleDelete = (id: number) => {
    if (confirm('정말 삭제하시겠습니까?')) {
      deleteDoc(id)
    }
    setContextMenu(null)
  }

  return (
    <div className="min-h-screen bg-gray-50" onClick={() => setContextMenu(null)}>
      {/* 헤더 */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-xl font-bold text-blue-600">CloudOffice</span>
            <div className="relative ml-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="문서 검색..."
                className="pl-9 pr-4 py-1.5 bg-gray-100 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-64"
              />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-600">{user?.name}</span>
            <button
              onClick={() => logout()}
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              로그아웃
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* 빠른 생성 버튼 */}
        <div className="relative mb-8">
          <p className="text-sm font-medium text-gray-500 mb-3">새로 만들기</p>
          <div className="flex gap-3">
            {(Object.keys(DOC_LABELS) as DocType[]).map((type) => {
              const Icon = DOC_ICONS[type]
              return (
                <button
                  key={type}
                  onClick={() => handleCreate(type)}
                  className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 rounded-lg hover:border-blue-300 hover:shadow-sm transition-all text-sm font-medium text-gray-700"
                >
                  <Icon className={`w-4 h-4 ${DOC_COLORS[type]}`} />
                  {DOC_LABELS[type]}
                </button>
              )
            })}
          </div>
        </div>

        {/* 탭 & 필터 */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
            {(['mine', 'shared', 'recent'] as Tab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  activeTab === tab
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab === 'mine' ? '내 문서' : tab === 'shared' ? '공유됨' : '최근'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={filterType ?? ''}
              onChange={(e) => setFilterType((e.target.value as DocType) || undefined)}
              className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white"
            >
              <option value="">전체</option>
              <option value="doc">문서</option>
              <option value="sheet">스프레드시트</option>
              <option value="slide">프레젠테이션</option>
            </select>
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded ${viewMode === 'grid' ? 'bg-gray-200' : 'hover:bg-gray-100'}`}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded ${viewMode === 'list' ? 'bg-gray-200' : 'hover:bg-gray-100'}`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 문서 목록 */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-gray-400">불러오는 중...</div>
          </div>
        ) : docs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400">
            <FileText className="w-12 h-12 mb-3 opacity-30" />
            <p>문서가 없습니다. 새 문서를 만들어보세요.</p>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {docs.map((doc) => (
              <DocCard
                key={doc.id}
                doc={doc}
                onOpen={() => navigate(`/editor/${doc.id}`)}
                onContextMenu={handleContextMenu}
              />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            {docs.map((doc, i) => (
              <DocListItem
                key={doc.id}
                doc={doc}
                isLast={i === docs.length - 1}
                onOpen={() => navigate(`/editor/${doc.id}`)}
                onShare={() => setShareDocId(doc.id)}
                onDelete={() => handleDelete(doc.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* 우클릭 컨텍스트 메뉴 */}
      {contextMenu && (
        <div
          className="fixed bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50 min-w-[160px]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            className="flex items-center gap-2 w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
            onClick={() => {
              navigate(`/editor/${contextMenu.doc.id}`)
              setContextMenu(null)
            }}
          >
            <Pencil className="w-4 h-4" /> 열기
          </button>
          <button
            className="flex items-center gap-2 w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
            onClick={() => {
              setShareDocId(contextMenu.doc.id)
              setContextMenu(null)
            }}
          >
            <Share2 className="w-4 h-4" /> 공유
          </button>
          <button
            className="flex items-center gap-2 w-full px-4 py-2 text-sm text-red-500 hover:bg-gray-50"
            onClick={() => handleDelete(contextMenu.doc.id)}
          >
            <Trash2 className="w-4 h-4" /> 삭제
          </button>
        </div>
      )}

      {/* 공유 모달 */}
      {shareDocId && (
        <ShareModal
          documentId={shareDocId}
          isOpen={true}
          onClose={() => setShareDocId(null)}
        />
      )}
    </div>
  )
}

function DocCard({
  doc,
  onOpen,
  onContextMenu,
}: {
  doc: Document
  onOpen: () => void
  onContextMenu: (e: React.MouseEvent, doc: Document) => void
}) {
  const Icon = DOC_ICONS[doc.doc_type as DocType]
  const color = DOC_COLORS[doc.doc_type as DocType]

  return (
    <div
      className="bg-white rounded-xl border border-gray-200 overflow-hidden cursor-pointer hover:shadow-md transition-shadow group"
      onClick={onOpen}
      onContextMenu={(e) => onContextMenu(e, doc)}
    >
      <div className="h-28 bg-gray-50 flex items-center justify-center">
        <Icon className={`w-10 h-10 ${color} opacity-60`} />
      </div>
      <div className="p-3">
        <p className="text-sm font-medium text-gray-800 truncate">{doc.title}</p>
        <p className="text-xs text-gray-400 mt-0.5">
          {formatDistanceToNow(new Date(doc.updated_at), { addSuffix: true, locale: ko })}
        </p>
      </div>
    </div>
  )
}

function DocListItem({
  doc,
  isLast,
  onOpen,
  onShare,
  onDelete,
}: {
  doc: Document
  isLast: boolean
  onOpen: () => void
  onShare: () => void
  onDelete: () => void
}) {
  const Icon = DOC_ICONS[doc.doc_type as DocType]
  const color = DOC_COLORS[doc.doc_type as DocType]

  return (
    <div
      className={`flex items-center px-4 py-3 hover:bg-gray-50 cursor-pointer ${!isLast ? 'border-b border-gray-100' : ''}`}
      onClick={onOpen}
    >
      <Icon className={`w-5 h-5 ${color} mr-3 flex-shrink-0`} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-800 truncate">{doc.title}</p>
        <p className="text-xs text-gray-400">
          {doc.owner?.name} ·{' '}
          {formatDistanceToNow(new Date(doc.updated_at), { addSuffix: true, locale: ko })}
        </p>
      </div>
      <div className="flex items-center gap-1 ml-2" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={onShare}
          className="p-1.5 hover:bg-gray-200 rounded text-gray-400 hover:text-gray-600"
        >
          <Share2 className="w-4 h-4" />
        </button>
        <button
          onClick={onDelete}
          className="p-1.5 hover:bg-gray-200 rounded text-gray-400 hover:text-red-500"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}
