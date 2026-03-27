package com.atm.domain.community.service;

import com.atm.domain.community.dto.request.CommentRequest;
import com.atm.domain.community.dto.request.PostCreateRequest;
import com.atm.domain.community.dto.request.PostUpdateRequest;
import com.atm.domain.community.dto.response.CommentResponse;
import com.atm.domain.community.dto.response.LikeStatusResponse;
import com.atm.domain.community.dto.response.PostDetailResponse;
import com.atm.domain.community.dto.response.PostListResponse;
import com.atm.domain.community.entity.Comment;
import com.atm.domain.community.entity.Post;
import com.atm.domain.community.entity.PostCategory;
import com.atm.domain.community.entity.PostLike;
import com.atm.domain.community.repository.CommentRepository;
import com.atm.domain.community.repository.PostLikeRepository;
import com.atm.domain.community.repository.PostRepository;
import com.atm.domain.portfolio.entity.PortfolioAccount;
import com.atm.domain.portfolio.repository.PortfolioAccountRepository;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.repository.UserRepository;
import com.atm.domain.user.service.UserNotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Slice;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CommunityService {

    private final PostRepository postRepository;
    private final CommentRepository commentRepository;
    private final PostLikeRepository postLikeRepository;
    private final UserRepository userRepository;
    private final PortfolioAccountRepository portfolioAccountRepository;
    private final UserNotificationService userNotificationService;

    // ────── 게시글 목록 (N+1 해결: @Formula 활용) ──────

    public Slice<PostListResponse> getPosts(PostCategory category, Long lastId, int size) {
        PageRequest pageRequest = PageRequest.of(0, size);
        Slice<Post> posts;

        if (category == null) {
            if (lastId == null) {
                posts = postRepository.findAllByOrderByIdDesc(pageRequest);
            } else {
                posts = postRepository.findByIdLessThanOrderByIdDesc(lastId, pageRequest);
            }
        } else {
            if (lastId == null) {
                posts = postRepository.findByCategoryOrderByIdDesc(category, pageRequest);
            } else {
                posts = postRepository.findByCategoryAndIdLessThanDesc(category, lastId, pageRequest);
            }
        }

        // @Formula로 likesCount, commentsCount가 이미 로드되므로 추가 쿼리 없음
        return posts.map(post -> PostListResponse.from(post, post.getLikesCount(), post.getCommentsCount()));
    }

    // ────── 게시글 상세 ──────

    @Transactional
    public PostDetailResponse getPostDetail(Long postId, Long currentUserId) {
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new IllegalArgumentException("게시글을 찾을 수 없습니다."));

        // 조회수 증가
        post.incrementViewCount();

        // @Formula로 counts 자동 로드
        int likes = post.getLikesCount();
        int comments = post.getCommentsCount();

        // 최상위 댓글만 조회 (대댓글은 children으로 자동 로드)
        List<CommentResponse> commentResponses = commentRepository.findByPostAndParentIsNullOrderByIdAsc(post)
                .stream()
                .map(comment -> CommentResponse.from(comment, currentUserId))
                .collect(Collectors.toList());

        boolean isLiked = false;
        if (currentUserId != null) {
            User user = userRepository.findById(currentUserId).orElse(null);
            if (user != null) {
                isLiked = postLikeRepository.existsByPostAndUser(post, user);
            }
        }

        boolean isOwner = currentUserId != null && post.getUser().getId().equals(currentUserId);
        return PostDetailResponse.from(post, likes, comments, isLiked, commentResponses, isOwner);
    }

    // ────── 게시글 작성 ──────

    @Transactional
    public PostDetailResponse createPost(Long userId, PostCreateRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        PortfolioAccount portfolio = null;
        if (request.getPortfolioId() != null) {
            portfolio = portfolioAccountRepository.findById(request.getPortfolioId())
                    .orElse(null);
        }

        Post post = Post.builder()
                .user(user)
                .category(request.getCategory())
                .title(request.getTitle())
                .content(request.getContent())
                .portfolio(portfolio)
                .build();

        Post savedPost = postRepository.save(post);
        return PostDetailResponse.from(savedPost, 0, 0, false, new ArrayList<>(), true);
    }

    // ────── 게시글 수정 ──────

    @Transactional
    public PostDetailResponse updatePost(Long postId, Long userId, PostUpdateRequest request) {
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new IllegalArgumentException("게시글을 찾을 수 없습니다."));

        if (!post.getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("수정 권한이 없습니다.");
        }

        post.updatePost(request.getTitle(), request.getContent());

        if (request.getPortfolioId() != null) {
            PortfolioAccount portfolio = portfolioAccountRepository.findById(request.getPortfolioId())
                    .orElseThrow(() -> new IllegalArgumentException("선택한 전략을 찾을 수 없습니다."));
            post.updatePortfolio(portfolio);
        } else {
            post.updatePortfolio(null);
        }

        int likes = post.getLikesCount();
        int comments = post.getCommentsCount();
        boolean isLiked = postLikeRepository.existsByPostAndUser(post, post.getUser());

        List<CommentResponse> commentResponses = commentRepository.findByPostAndParentIsNullOrderByIdAsc(post)
                .stream()
                .map(comment -> CommentResponse.from(comment, userId))
                .collect(Collectors.toList());

        return PostDetailResponse.from(post, likes, comments, isLiked, commentResponses, true);
    }

    // ────── 게시글 삭제 ──────

    @Transactional
    public void deletePost(Long postId, Long userId) {
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new IllegalArgumentException("게시글을 찾을 수 없습니다."));

        if (!post.getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("삭제 권한이 없습니다.");
        }

        postRepository.delete(post);
    }

    // ────── 댓글 (대댓글 지원) ──────

    @Transactional
    public CommentResponse addComment(Long postId, Long userId, CommentRequest request) {
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new IllegalArgumentException("게시글을 찾을 수 없습니다."));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        Comment parent = null;
        if (request.getParentId() != null) {
            parent = commentRepository.findById(request.getParentId())
                    .orElseThrow(() -> new IllegalArgumentException("부모 댓글을 찾을 수 없습니다."));
        }

        Comment comment = Comment.builder()
                .post(post)
                .user(user)
                .content(request.getContent())
                .parent(parent)
                .build();

        Comment savedComment = commentRepository.save(comment);
        userNotificationService.createCommunityPostCommentNotification(
                post.getUser().getId(),
                post.getId(),
                savedComment.getId(),
                user.getId(),
                user.getNickname(),
                post.getTitle()
        );
        return CommentResponse.from(savedComment, userId);
    }

    @Transactional
    public CommentResponse updateComment(Long commentId, Long userId, CommentRequest request) {
        Comment comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new IllegalArgumentException("댓글을 찾을 수 없습니다."));

        if (!comment.getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("수정 권한이 없습니다.");
        }

        comment.updateContent(request.getContent());
        return CommentResponse.from(comment, userId);
    }

    @Transactional
    public void deleteComment(Long commentId, Long userId) {
        Comment comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new IllegalArgumentException("댓글을 찾을 수 없습니다."));

        if (!comment.getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("삭제 권한이 없습니다.");
        }

        commentRepository.delete(comment);
    }

    // ────── 좋아요 (최적화: getReferenceById + 산술 카운트) ──────

    @Transactional
    public LikeStatusResponse toggleLike(Long postId, Long userId) {
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new IllegalArgumentException("게시글을 찾을 수 없습니다."));

        // getReferenceById: DB SELECT 없이 프록시 객체로 외래키만 주입
        User user = userRepository.getReferenceById(userId);

        int currentCount = postLikeRepository.countByPost(post);

        boolean isLiked = postLikeRepository.findByPostAndUser(post, user)
                .map(like -> {
                    postLikeRepository.delete(like);
                    return false;
                })
                .orElseGet(() -> {
                    postLikeRepository.save(new PostLike(post, user));
                    return true;
                });

        // 비즈니스 로직 상 산술 연산으로 카운트 반환 (flush 대기 불필요)
        int newCount = isLiked ? currentCount + 1 : currentCount - 1;
        return new LikeStatusResponse(isLiked, newCount);
    }
}
