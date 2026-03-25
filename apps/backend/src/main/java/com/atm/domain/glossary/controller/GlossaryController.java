package com.atm.domain.glossary.controller;

import com.atm.domain.glossary.dto.GlossarySearchResponse;
import com.atm.domain.glossary.service.GlossarySearchService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.atm.domain.glossary.service.GlossaryBookmarkService;

import java.util.List;

@RestController
@RequestMapping("/api/v1/glossary")
@RequiredArgsConstructor
public class GlossaryController {

    private final GlossarySearchService glossarySearchService;
    private final GlossaryBookmarkService glossaryBookmarkService;

    @GetMapping("/bookmarks")
    public ResponseEntity<List<String>> getBookmarks(@AuthenticationPrincipal Long userId) {
        return ResponseEntity.ok(glossaryBookmarkService.getBookmarks(userId));
    }

    @PostMapping("/{glossaryId}/bookmarks")
    public ResponseEntity<Void> addBookmark(
            @AuthenticationPrincipal Long userId,
            @PathVariable String glossaryId) {
        glossaryBookmarkService.addBookmark(userId, glossaryId);
        return ResponseEntity.ok().build();
    }

    @DeleteMapping("/{glossaryId}/bookmarks")
    public ResponseEntity<Void> removeBookmark(
            @AuthenticationPrincipal Long userId,
            @PathVariable String glossaryId) {
        glossaryBookmarkService.removeBookmark(userId, glossaryId);
        return ResponseEntity.ok().build();
    }

    @GetMapping
    public ResponseEntity<List<GlossarySearchResponse>> getAll() {
        List<GlossarySearchResponse> results = glossarySearchService.getAll();
        return ResponseEntity.ok(results);
    }

    @GetMapping("/search")
    public ResponseEntity<List<GlossarySearchResponse>> search(
            @RequestParam("query") String query,
            @RequestParam(value = "limit", defaultValue = "10") int limit) {
        
        List<GlossarySearchResponse> results = glossarySearchService.search(query, limit);
        return ResponseEntity.ok(results);
    }
}
