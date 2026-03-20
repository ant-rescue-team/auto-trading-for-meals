import { create } from 'zustand';

// UI 전용 상태만 남겨둡니다. (데이터 패칭/조작은 React Query로 전환됨)
interface CommunityUIStore {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const useCommunityUIStore = create<CommunityUIStore>((set) => ({
  activeTab: '전체',
  setActiveTab: (tab: string) => set({ activeTab: tab }),
}));
