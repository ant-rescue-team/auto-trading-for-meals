import React from 'react';
import LeaderboardHeader from '@/domains/leaderboard/components/LeaderboardHeader';
import LeaderboardTable from '@/domains/leaderboard/components/LeaderboardTable';
import { mockLeaderboardData } from '@/domains/leaderboard/mock/leaderboardData';

export default function LeaderboardPage() {
  // In a real implementation, this data would be fetched from an API
  const stats = {
    participantsCount: 12450,
    disclosureRate: 85.2,
  };

  // Mocking current user id to test "My Rank" sticky bar
  const currentUserId = 'user-001';

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-8">
      <LeaderboardHeader stats={stats} />
      <LeaderboardTable users={mockLeaderboardData} currentUserId={currentUserId} />
    </div>
  );
}
