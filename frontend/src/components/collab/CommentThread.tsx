import { useState } from 'react'
import type { WebsocketProvider } from 'y-websocket'
import { X, MessageSquare, Check, Reply, Trash2 } from 'lucide-react'
import { useComments } from '@/hooks/useComments'
import { useAuthStore } from '@/stores/authStore'
import { formatDistanceToNow } from 'date-fns'
import { ko } from 'date-fns/locale'
import type { Comment } from '@/types/document'

interface Props {
  documentId: number
  provider: WebsocketProvider | null
}

export function CommentThread({ documentId, provider }: Props) {
  const user = useAuthStore((s) => s.user)
  const { comments, addComment, resolveComment, deleteComment } = useComments(documentId, provider)
  const [newComment, setNewComment] = useState('')
  const [replyTo, setReplyTo] = useState<number | null>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newComment.trim()) return
    addComment.mutate(
      { body: newComment, parent_id: replyTo ?? undefined },
      {
        onSuccess: () => {
          setNewComment('')
          setReplyTo(null)
        },
      }
    )
  }

  return (
    <div className="w-72 border-l border-gray-200 bg-white flex flex-col shrink-0">
      <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-medium text-gray-800">댓글</span>
          <span className="text-xs text-gray-400">({comments.length})</span>
        </div>
      </div>

      {/* 댓글 목록 */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {comments.length === 0 && (
          <div className="text-center text-gray-400 text-sm py-8">
            아직 댓글이 없습니다.
          </div>
        )}
        {comments.map((comment) => (
          <CommentItem
            key={comment.id}
            comment={comment}
            currentUserId={user?.id}
            onResolve={() => resolveComment.mutate(comment.id)}
            onDelete={() => deleteComment.mutate(comment.id)}
            onReply={() => setReplyTo(comment.id)}
          />
        ))}
      </div>

      {/* 새 댓글 입력 */}
      <div className="border-t border-gray-200 p-3">
        {replyTo && (
          <div className="text-xs text-blue-600 mb-2 flex items-center justify-between">
            <span>#{replyTo} 댓글에 답글</span>
            <button onClick={() => setReplyTo(null)} className="text-gray-400 hover:text-gray-600">
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
        <form onSubmit={handleSubmit}>
          <textarea
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="댓글 추가... @멘션 지원"
            rows={3}
            className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          />
          <button
            type="submit"
            disabled={!newComment.trim() || addComment.isPending}
            className="mt-2 w-full py-1.5 bg-blue-600 text-white text-sm rounded-lg disabled:opacity-50 hover:bg-blue-700 transition-colors"
          >
            {addComment.isPending ? '등록 중...' : '댓글 등록'}
          </button>
        </form>
      </div>
    </div>
  )
}

function CommentItem({
  comment,
  currentUserId,
  onResolve,
  onDelete,
  onReply,
}: {
  comment: Comment
  currentUserId: number | undefined
  onResolve: () => void
  onDelete: () => void
  onReply: () => void
}) {
  return (
    <div className={`${comment.resolved ? 'opacity-50' : ''}`}>
      <div className="flex items-start gap-2">
        <div
          className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs shrink-0"
          style={{ background: '#5c7cfa' }}
        >
          {comment.user?.name?.[0] ?? '?'}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1">
            <span className="text-xs font-semibold text-gray-800">{comment.user?.name}</span>
            <span className="text-xs text-gray-400">
              {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true, locale: ko })}
            </span>
          </div>
          <p className="text-sm text-gray-700 mt-0.5 break-words">{comment.body}</p>

          <div className="flex items-center gap-2 mt-1">
            {!comment.resolved && (
              <button
                onClick={onReply}
                className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-0.5"
              >
                <Reply className="w-3 h-3" /> 답글
              </button>
            )}
            {!comment.resolved && (
              <button
                onClick={onResolve}
                className="text-xs text-gray-400 hover:text-green-600 flex items-center gap-0.5"
              >
                <Check className="w-3 h-3" /> 해결
              </button>
            )}
            {comment.user_id === currentUserId && (
              <button
                onClick={onDelete}
                className="text-xs text-gray-400 hover:text-red-500 flex items-center gap-0.5"
              >
                <Trash2 className="w-3 h-3" /> 삭제
              </button>
            )}
            {comment.resolved && (
              <span className="text-xs text-green-600 flex items-center gap-0.5">
                <Check className="w-3 h-3" /> 해결됨
              </span>
            )}
          </div>

          {/* 대댓글 */}
          {comment.replies.length > 0 && (
            <div className="mt-2 pl-3 border-l-2 border-gray-100 space-y-2">
              {comment.replies.map((reply) => (
                <div key={reply.id} className="flex items-start gap-2">
                  <div
                    className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[10px] shrink-0"
                    style={{ background: '#94a3b8' }}
                  >
                    {reply.user?.name?.[0] ?? '?'}
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-gray-700">{reply.user?.name}</span>
                    <p className="text-xs text-gray-600">{reply.body}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
