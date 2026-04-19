import { useState } from 'react'
import { X, Link, Mail, Copy, Check, Trash2 } from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { shareApi } from '@/api/share'
import type { Permission } from '@/types/document'

interface Props {
  documentId: number
  isOpen: boolean
  onClose: () => void
}

const PERMISSION_LABELS: Record<Permission, string> = {
  view: '보기',
  comment: '댓글',
  edit: '편집',
}

export function ShareModal({ documentId, isOpen, onClose }: Props) {
  const queryClient = useQueryClient()
  const [email, setEmail] = useState('')
  const [permission, setPermission] = useState<Permission>('view')
  const [copied, setCopied] = useState(false)
  const [linkShare, setLinkShare] = useState<string | null>(null)

  const { data: shares = [] } = useQuery({
    queryKey: ['shares', documentId],
    queryFn: () => shareApi.list(documentId),
    enabled: isOpen,
  })

  const invite = useMutation({
    mutationFn: () =>
      shareApi.create(documentId, { email, permission }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shares', documentId] })
      setEmail('')
    },
  })

  const createLink = useMutation({
    mutationFn: () =>
      shareApi.create(documentId, { is_link_share: true, permission }),
    onSuccess: (data) => {
      setLinkShare(data.share_token ?? null)
      queryClient.invalidateQueries({ queryKey: ['shares', documentId] })
    },
  })

  const removeShare = useMutation({
    mutationFn: (shareId: number) => shareApi.delete(shareId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['shares', documentId] }),
  })

  const updateSharePerm = useMutation({
    mutationFn: ({ shareId, perm }: { shareId: number; perm: Permission }) =>
      shareApi.update(shareId, perm),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['shares', documentId] }),
  })

  const copyLink = (token: string) => {
    navigator.clipboard.writeText(`${window.location.origin}/share/${token}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!isOpen) return null

  const userShares = shares.filter((s) => s.user_id)
  const linkShares = shares.filter((s) => s.share_token)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4">
        {/* 헤더 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-base font-semibold text-gray-900">공유</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-4 space-y-5">
          {/* 이메일 초대 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Mail className="w-4 h-4 inline mr-1" />
              이메일로 초대
            </label>
            <div className="flex gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="이메일 주소"
                className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <select
                value={permission}
                onChange={(e) => setPermission(e.target.value as Permission)}
                className="px-2 py-2 border border-gray-200 rounded-lg text-sm bg-white"
              >
                {(Object.keys(PERMISSION_LABELS) as Permission[]).map((p) => (
                  <option key={p} value={p}>
                    {PERMISSION_LABELS[p]}
                  </option>
                ))}
              </select>
              <button
                onClick={() => invite.mutate()}
                disabled={!email || invite.isPending}
                className="px-3 py-2 bg-blue-600 text-white text-sm rounded-lg disabled:opacity-50 hover:bg-blue-700"
              >
                초대
              </button>
            </div>
          </div>

          {/* 공유된 사용자 목록 */}
          {userShares.length > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-2">공유된 사용자</p>
              <div className="space-y-2">
                {userShares.map((share) => (
                  <div key={share.id} className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 text-xs font-medium">
                      {share.user?.name?.[0] ?? '?'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">
                        {share.user?.name}
                      </p>
                      <p className="text-xs text-gray-400 truncate">{share.user?.email}</p>
                    </div>
                    <select
                      value={share.permission}
                      onChange={(e) =>
                        updateSharePerm.mutate({
                          shareId: share.id,
                          perm: e.target.value as Permission,
                        })
                      }
                      className="text-xs border border-gray-200 rounded px-2 py-1 bg-white"
                    >
                      {(Object.keys(PERMISSION_LABELS) as Permission[]).map((p) => (
                        <option key={p} value={p}>
                          {PERMISSION_LABELS[p]}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => removeShare.mutate(share.id)}
                      className="text-gray-400 hover:text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 링크 공유 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-700">
                <Link className="w-4 h-4 inline mr-1" />
                링크로 공유
              </label>
              <button
                onClick={() => createLink.mutate()}
                disabled={createLink.isPending}
                className="text-xs text-blue-600 hover:text-blue-700 font-medium"
              >
                {createLink.isPending ? '생성 중...' : '링크 생성'}
              </button>
            </div>

            {/* 기존 링크 공유 목록 */}
            {linkShares.map((share) => (
              <div key={share.id} className="flex items-center gap-2 mt-2">
                <code className="flex-1 text-xs bg-gray-50 border border-gray-200 rounded px-2 py-1.5 truncate text-gray-600">
                  /share/{share.share_token}
                </code>
                <span className="text-xs text-gray-500">{PERMISSION_LABELS[share.permission as Permission]}</span>
                <button
                  onClick={() => copyLink(share.share_token!)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                </button>
                <button
                  onClick={() => removeShare.mutate(share.id)}
                  className="text-gray-400 hover:text-red-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="px-6 py-3 border-t border-gray-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  )
}
