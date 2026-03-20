package com.atm.domain.community.controller;

import com.atm.domain.community.dto.request.CommentRequest;
import com.atm.domain.community.dto.request.PostCreateRequest;
import com.atm.domain.community.dto.request.PostUpdateRequest;
import com.atm.domain.community.dto.response.CommentResponse;
import com.atm.domain.community.dto.response.LikeStatusResponse;
import com.atm.domain.community.dto.response.MyStrategyResponse;
import com.atm.domain.community.dto.response.PostDetailResponse;
import com.atm.domain.community.dto.response.PostListResponse;
import com.atm.domain.community.entity.PostCategory;
import com.atm.domain.community.service.CommunityService;
import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.repository.StrategyDraftRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Slice;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/posts")
@RequiredArgsConstructor
public class CommunityController {

    private final CommunityService communityService;
    private final StrategyDraftRepository strategyDraftRepository;

    /**
     * 글 작성/수정 시 드롭다운에 표시할 '내 전략 목록' 반환
     */
    @GetMapping("/my-strategies")
    public ResponseEntity<List<MyStrategyResponse>> getMyStrategies(
            @AuthenticationPrincipal Long userId) {
        List<StrategyDraft> drafts = strategyDraftRepository.findByUserIdOrderByDisplayOrderAsc(userId);
        List<MyStrategyResponse> result = drafts.stream()
                .map(d -> new MyStrategyResponse(d.getId(), d.getName()))
                .toList();
        return ResponseEntity.ok(result);
    }

    @GetMapping
    public ResponseEntity<Slice<PostListResponse>> getPosts(
            @RequestParam(value = "category", required = false) PostCategory category,
            @RequestParam(value = "lastId", required = false) Long lastId,
            @RequestParam(value = "size", defaultValue = "10") int size) {
        Slice<PostListResponse> response = communityService.getPosts(category, lastId, size);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{postId}")
    public ResponseEntity<PostDetailResponse> getPostDetail(
            @PathVariable("postId") Long postId,
            @AuthenticationPrincipal Long userId) {
        PostDetailResponse response = communityService.getPostDetail(postId, userId);
        return ResponseEntity.ok(response);
    }

    @PostMapping
    public ResponseEntity<PostDetailResponse> createPost(
            @AuthenticationPrincipal Long userId,
            @RequestBody PostCreateRequest request) {
        PostDetailResponse response = communityService.createPost(userId, request);
        return ResponseEntity.ok(response);
    }

    @PutMapping("/{postId}")
    public ResponseEntity<PostDetailResponse> updatePost(
            @PathVariable("postId") Long postId,
            @AuthenticationPrincipal Long userId,
            @RequestBody PostUpdateRequest request) {
        PostDetailResponse response = communityService.updatePost(postId, userId, request);
        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/{postId}")
    public ResponseEntity<Void> deletePost(
            @PathVariable("postId") Long postId,
            @AuthenticationPrincipal Long userId) {
        communityService.deletePost(postId, userId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{postId}/comments")
    public ResponseEntity<CommentResponse> addComment(
            @PathVariable("postId") Long postId,
            @AuthenticationPrincipal Long userId,
            @RequestBody CommentRequest request) {
        CommentResponse response = communityService.addComment(postId, userId, request);
        return ResponseEntity.ok(response);
    }

    @PutMapping("/comments/{commentId}")
    public ResponseEntity<CommentResponse> updateComment(
            @PathVariable("commentId") Long commentId,
            @AuthenticationPrincipal Long userId,
            @RequestBody CommentRequest request) {
        CommentResponse response = communityService.updateComment(commentId, userId, request);
        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/comments/{commentId}")
    public ResponseEntity<Void> deleteComment(
            @PathVariable("commentId") Long commentId,
            @AuthenticationPrincipal Long userId) {
        communityService.deleteComment(commentId, userId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{postId}/like")
    public ResponseEntity<LikeStatusResponse> toggleLike(
            @PathVariable("postId") Long postId,
            @AuthenticationPrincipal Long userId) {
        LikeStatusResponse response = communityService.toggleLike(postId, userId);
        return ResponseEntity.ok(response);
    }
}
