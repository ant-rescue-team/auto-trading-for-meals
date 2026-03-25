package com.atm.domain.glossary.service;

import com.atm.domain.glossary.entity.Glossary;
import com.atm.domain.glossary.entity.GlossaryBookmark;
import com.atm.domain.glossary.repository.GlossaryBookmarkRepository;
import com.atm.domain.glossary.repository.GlossaryRepository;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.repository.UserRepository;
import com.atm.domain.user.exception.UserErrorCode;
import com.atm.domain.glossary.exception.GlossaryErrorCode;
import com.atm.global.exception.BusinessException;
import com.atm.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class GlossaryBookmarkService {

    private final GlossaryBookmarkRepository glossaryBookmarkRepository;
    private final GlossaryRepository glossaryRepository;
    private final UserRepository userRepository;

    public List<String> getBookmarks(Long userId) {
        return glossaryBookmarkRepository.findGlossaryIdsByUserId(userId);
    }

    @Transactional
    public void addBookmark(Long userId, String glossaryId) {
        if (glossaryBookmarkRepository.existsByUserIdAndGlossaryId(userId, glossaryId)) {
            return; // Already bookmarked, idempotent
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(UserErrorCode.USER_NOT_FOUND));

        Glossary glossary = glossaryRepository.findById(glossaryId)
                .orElseThrow(() -> new BusinessException(GlossaryErrorCode.GLOSSARY_NOT_FOUND));

        GlossaryBookmark bookmark = GlossaryBookmark.builder()
                .user(user)
                .glossary(glossary)
                .build();
                
        glossaryBookmarkRepository.save(bookmark);
    }

    @Transactional
    public void removeBookmark(Long userId, String glossaryId) {
        if (!glossaryBookmarkRepository.existsByUserIdAndGlossaryId(userId, glossaryId)) {
            return; // Already removed, idempotent
        }
        
        glossaryBookmarkRepository.deleteByUserIdAndGlossaryId(userId, glossaryId);
    }
}
