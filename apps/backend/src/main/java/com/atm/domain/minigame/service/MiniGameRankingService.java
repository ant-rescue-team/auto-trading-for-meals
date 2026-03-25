package com.atm.domain.minigame.service;

import com.atm.domain.minigame.dto.request.MiniGameRankingCreateRequest;
import com.atm.domain.minigame.dto.response.MiniGameRankingResponse;
import com.atm.domain.minigame.dto.response.MiniGameScoreSaveResponse;
import com.atm.domain.minigame.entity.MiniGameRanking;
import com.atm.domain.minigame.repository.MiniGameRankingRepository;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MiniGameRankingService {

    private final MiniGameRankingRepository miniGameRankingRepository;
    private final UserRepository userRepository;

    @Transactional
    public MiniGameScoreSaveResponse createRanking(Long userId, MiniGameRankingCreateRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        return miniGameRankingRepository.findFirstByUserIdOrderByScoreDescUpdatedAtAscIdAsc(userId)
                .map(existing -> {
                    Integer previousBestScore = existing.getScore();
                    if (request.getScore() > previousBestScore) {
                        existing.updateScore(request.getScore());
                        return MiniGameScoreSaveResponse.builder()
                                .newRecord(true)
                                .previousBestScore(previousBestScore)
                                .bestScore(existing.getScore())
                                .build();
                    }
                    return MiniGameScoreSaveResponse.builder()
                            .newRecord(false)
                            .previousBestScore(previousBestScore)
                            .bestScore(previousBestScore)
                            .build();
                })
                .orElseGet(() -> {
                    MiniGameRanking ranking = MiniGameRanking.builder()
                            .user(user)
                            .score(request.getScore())
                            .build();
                    MiniGameRanking saved = miniGameRankingRepository.save(ranking);
                    return MiniGameScoreSaveResponse.builder()
                            .newRecord(true)
                            .previousBestScore(null)
                            .bestScore(saved.getScore())
                            .build();
                });
    }

    public List<MiniGameRankingResponse> getRankings(int limit) {
        int safeLimit = Math.min(Math.max(limit, 1), 50);

        return miniGameRankingRepository.findTopRankingsDistinctUsers(safeLimit)
                .stream()
                .map(MiniGameRankingResponse::from)
                .toList();
    }
}
