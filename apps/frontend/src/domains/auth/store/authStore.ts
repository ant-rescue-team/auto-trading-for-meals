import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { UserProfile } from '@/domains/user/api/userApi';

interface AuthState {
  user: UserProfile | null;
  isLoggedIn: boolean;
  setUser: (user: UserProfile | null) => void;
  setIsLoggedIn: (isLoggedIn: boolean) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isLoggedIn: false,
      setUser: (user) => set({ user, isLoggedIn: !!user }),
      setIsLoggedIn: (isLoggedIn) => set({ isLoggedIn }),
      logout: () => {
        set({ user: null, isLoggedIn: false });
        // 토큰 삭제는 authToken.ts의 clearAccessToken() 호출로 별도 처리
      },
    }),
    {
      name: 'auth-storage', // 로컬 스토리지 키 이름
    },
  ),
);
