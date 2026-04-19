import type { WebsocketProvider } from 'y-websocket'
import { useCollaborators } from '@/hooks/useCollaborators'
import type { CollabUser } from '@/types/collab'

interface Props {
  provider: WebsocketProvider
}

function Avatar({ user }: { user: CollabUser }) {
  return (
    <div
      className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold border-2 border-white shadow-sm cursor-default"
      style={{ background: user.color }}
      title={`${user.name} (${user.permission === 'edit' ? '편집' : user.permission === 'comment' ? '댓글' : '보기'})`}
    >
      {user.avatar ? (
        <img src={user.avatar} alt={user.name} className="w-full h-full rounded-full object-cover" />
      ) : (
        user.name[0]?.toUpperCase()
      )}
    </div>
  )
}

export function UserAvatars({ provider }: Props) {
  const collaborators = useCollaborators(provider)

  if (collaborators.length === 0) return null

  const visible = collaborators.slice(0, 5)
  const overflow = collaborators.length - 5

  return (
    <div className="flex items-center -space-x-2">
      {visible.map((user) => (
        <Avatar key={user.id} user={user} />
      ))}
      {overflow > 0 && (
        <div className="w-8 h-8 rounded-full bg-gray-200 border-2 border-white flex items-center justify-center text-xs text-gray-500 font-medium">
          +{overflow}
        </div>
      )}
    </div>
  )
}
