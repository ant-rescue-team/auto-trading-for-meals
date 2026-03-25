export interface LeaderboardUser {
  id: string;
  nickname: string;
  returnRate: number; // e.g., 48.5 for 48.5%
  winRate: number; // e.g., 65.2 for 65.2%
  mdd: number; // e.g., 12.5 for 12.5%
  rankChange: number; // positive => UP, negative => DOWN, 0 => NO CHANGE
  rank: number;
  recentFlow?: number[]; // Array of recent return rates for Sparkline chart
  profileImage?: string; // Optional if we just use placeholders or defaults
}

export interface LeaderboardStats {
  participantsCount: number;
  disclosureRate: number; // e.g., 85.2 for 85.2%
  asOfDate?: string | null;
}
