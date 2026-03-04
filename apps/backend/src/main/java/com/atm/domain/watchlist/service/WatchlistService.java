package com.atm.domain.watchlist.service;

import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.symbol.repository.SymbolRepository;
import com.atm.domain.watchlist.dto.WatchlistItemAddRequest;
import com.atm.domain.watchlist.dto.WatchlistItemResponse;
import com.atm.domain.watchlist.entity.Watchlist;
import com.atm.domain.watchlist.entity.WatchlistItem;
import com.atm.domain.watchlist.exception.WatchlistErrorCode;
import com.atm.domain.watchlist.repository.WatchlistItemRepository;
import com.atm.domain.watchlist.repository.WatchlistRepository;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class WatchlistService {

    private final WatchlistRepository watchlistRepository;
    private final WatchlistItemRepository watchlistItemRepository;
    private final SymbolRepository symbolRepository;

    /**
     * 유저의 관심 종목 리스트를 가져온다 (없으면 예외)
     */
    private Watchlist getWatchlist(Long userId) {
        return watchlistRepository.findByUserId(userId)
                .orElseThrow(() -> new BusinessException(WatchlistErrorCode.WATCHLIST_NOT_FOUND));
    }

    /**
     * 관심 종목 목록 조회
     */
    public List<WatchlistItemResponse> getWatchlistItems(Long userId) {
        Watchlist watchlist = getWatchlist(userId);
        return watchlistItemRepository.findItemsWithSymbol(watchlist.getId());
    }

    /**
     * 관심 종목 추가
     */
    @Transactional
    public void addItem(Long userId, WatchlistItemAddRequest request) {
        Watchlist watchlist = getWatchlist(userId);

        // 종목 존재 확인
        Symbol symbol = symbolRepository.findById(request.getSymbolId())
                .orElseThrow(() -> new BusinessException(WatchlistErrorCode.SYMBOL_NOT_FOUND));

        // 중복 체크
        if (watchlistItemRepository.existsByWatchlistIdAndSymbolId(
                watchlist.getId(), symbol.getId())) {
            throw new BusinessException(WatchlistErrorCode.ALREADY_IN_WATCHLIST);
        }

        WatchlistItem item = WatchlistItem.builder()
                .watchlist(watchlist)
                .symbol(symbol)
                .build();

        watchlistItemRepository.save(item);
    }

    /**
     * 관심 종목 삭제
     */
    @Transactional
    public void removeItem(Long userId, Long symbolId) {
        Watchlist watchlist = getWatchlist(userId);

        WatchlistItem item = watchlistItemRepository
                .findByWatchlistIdAndSymbolId(watchlist.getId(), symbolId)
                .orElseThrow(() -> new BusinessException(WatchlistErrorCode.WATCHLIST_ITEM_NOT_FOUND));

        watchlistItemRepository.delete(item);
    }
}
