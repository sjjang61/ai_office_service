import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import type { WebsocketProvider } from 'y-websocket'
import { commentsApi } from '@/api/comments'

export function useComments(documentId: number, provider: WebsocketProvider | null) {
  const queryClient = useQueryClient()

  const { data: comments = [], isLoading } = useQuery({
    queryKey: ['comments', documentId],
    queryFn: () => commentsApi.list(documentId),
    enabled: !!documentId,
  })

  // WebSocket 댓글 이벤트 수신
  useEffect(() => {
    if (!provider) return

    const handleMessage = (event: MessageEvent) => {
      try {
        const msg = JSON.parse(event.data)
        if (msg.t === 6 && (msg.event === 'comment_added' || msg.event === 'comment_resolved')) {
          queryClient.invalidateQueries({ queryKey: ['comments', documentId] })
        }
      } catch {
        // binary message
      }
    }

    const ws = (provider as unknown as { ws: WebSocket | null }).ws
    if (ws) {
      ws.addEventListener('message', handleMessage)
      return () => ws.removeEventListener('message', handleMessage)
    }
  }, [provider, documentId, queryClient])

  const addComment = useMutation({
    mutationFn: (data: {
      body: string
      parent_id?: number
      anchor_json?: Record<string, unknown>
    }) => commentsApi.create({ document_id: documentId, ...data }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['comments', documentId] }),
  })

  const resolveComment = useMutation({
    mutationFn: (commentId: number) => commentsApi.resolve(commentId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['comments', documentId] }),
  })

  const deleteComment = useMutation({
    mutationFn: (commentId: number) => commentsApi.delete(commentId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['comments', documentId] }),
  })

  return { comments, isLoading, addComment, resolveComment, deleteComment }
}
