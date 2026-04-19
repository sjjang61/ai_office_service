export interface User {
  id: number
  email: string
  name: string
  avatar_url: string | null
  is_active: boolean
  created_at: string
}

export interface UserBrief {
  id: number
  name: string
  email: string
  avatar_url: string | null
}
