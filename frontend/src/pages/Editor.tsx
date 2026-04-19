import { useParams, useNavigate } from 'react-router-dom'
import { useDocument } from '@/hooks/useDocument'
import { useYjs } from '@/hooks/useYjs'
import { useOfflineSync } from '@/hooks/useOfflineSync'
import { DocEditor } from '@/editors/DocEditor'
import { SheetEditor } from '@/editors/SheetEditor'
import { SlideEditor } from '@/editors/SlideEditor'
import { Topbar } from '@/components/layout/Topbar'
import { SyncStatus } from '@/components/collab/SyncStatus'
import { useDocumentStore } from '@/stores/documentStore'
import { useEffect } from 'react'

export default function Editor() {
  const { id } = useParams<{ id: string }>()
  const docId = Number(id)
  const navigate = useNavigate()
  const { data: doc, isLoading, error } = useDocument(docId)
  const setCurrentDocument = useDocumentStore((s) => s.setCurrentDocument)

  const { ydoc, provider, synced, connected } = useYjs(String(docId))
  const { isOnline, pendingUpdates } = useOfflineSync(ydoc, String(docId))

  useEffect(() => {
    if (doc) setCurrentDocument(doc)
    return () => setCurrentDocument(null)
  }, [doc, setCurrentDocument])

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-50">
        <div className="text-gray-400">문서를 불러오는 중...</div>
      </div>
    )
  }

  if (error || !doc) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-gray-50 gap-4">
        <p className="text-gray-500">문서를 찾을 수 없습니다.</p>
        <button
          onClick={() => navigate('/')}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm"
        >
          대시보드로 이동
        </button>
      </div>
    )
  }

  return (
    <div className="h-screen flex flex-col bg-white">
      <Topbar document={doc} provider={provider} />
      <div className="flex-1 overflow-hidden relative">
        {doc.doc_type === 'doc' && (
          <DocEditor documentId={String(docId)} ydoc={ydoc} provider={provider} synced={synced} />
        )}
        {doc.doc_type === 'sheet' && (
          <SheetEditor documentId={String(docId)} ydoc={ydoc} provider={provider} synced={synced} />
        )}
        {doc.doc_type === 'slide' && (
          <SlideEditor documentId={String(docId)} ydoc={ydoc} provider={provider} synced={synced} />
        )}
      </div>
      <div className="border-t border-gray-100 px-4 py-1.5 flex items-center justify-between bg-white">
        <SyncStatus isOnline={isOnline} pendingUpdates={pendingUpdates} synced={synced} />
        <span className="text-xs text-gray-400">
          {connected ? '연결됨' : '연결 중...'}
        </span>
      </div>
    </div>
  )
}
