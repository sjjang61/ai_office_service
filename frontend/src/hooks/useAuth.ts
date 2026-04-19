import { useMutation, useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { authApi } from '@/api/auth'
import client from '@/api/client'
import { useAuthStore } from '@/stores/authStore'
import type { User } from '@/types/user'

export function useLogin() {
  const { setTokens, setUser } = useAuthStore()
  const navigate = useNavigate()

  return useMutation({
    mutationFn: authApi.login,
    onSuccess: async (data) => {
      setTokens(data.access_token, data.refresh_token)
      const user = await client.get<User>('/users/me').then((r) => r.data)
      setUser(user)
      navigate('/')
    },
  })
}

export function useRegister() {
  const navigate = useNavigate()
  return useMutation({
    mutationFn: authApi.register,
    onSuccess: () => navigate('/login'),
  })
}

export function useLogout() {
  const { logout, refreshToken } = useAuthStore()
  const navigate = useNavigate()

  return useMutation({
    mutationFn: () => authApi.logout(refreshToken ?? ''),
    onSettled: () => {
      logout()
      navigate('/login')
    },
  })
}

export function useCurrentUser() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated())
  const setUser = useAuthStore((s) => s.setUser)

  return useQuery({
    queryKey: ['me'],
    queryFn: () => client.get<User>('/users/me').then((r) => r.data),
    enabled: isAuthenticated,
    onSuccess: setUser,
  } as Parameters<typeof useQuery>[0])
}
