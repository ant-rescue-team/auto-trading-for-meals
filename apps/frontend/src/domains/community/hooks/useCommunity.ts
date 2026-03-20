'use client';

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import * as api from '../api/communityApi';
import type {
  ApiCategory,
  PostListItem,
  SliceResponse,
  PostDetail,
  LikeStatus,
} from '../types/community';

// ────── 내 전략 목록 (드롭다운용) ──────

export function useMyStrategies() {
  return useQuery({
    queryKey: ['myStrategies'],
    queryFn: api.getMyStrategies,
  });
}

// ────── 게시글 목록 (무한 스크롤) ──────

export function usePosts(category?: ApiCategory) {
  return useInfiniteQuery<SliceResponse<PostListItem>>({
    queryKey: ['posts', category || 'ALL'],
    queryFn: ({ pageParam }) => api.getPosts(category, pageParam as number | undefined),
    getNextPageParam: (lastPage) => {
      if (lastPage.last || lastPage.content.length === 0) return undefined;
      return lastPage.content[lastPage.content.length - 1].id;
    },
    initialPageParam: undefined as number | undefined,
  });
}

// ────── 게시글 상세 ──────

export function usePostDetail(postId: number) {
  return useQuery({
    queryKey: ['post', postId],
    queryFn: () => api.getPostDetail(postId),
    enabled: !!postId,
  });
}

// ────── 게시글 작성/수정/삭제 Mutations ──────

export function useCreatePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.createPost,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
  });
}

export function useUpdatePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      postId,
      data,
    }: {
      postId: number;
      data: { title: string; content: string; portfolioId?: number | null };
    }) => api.updatePost(postId, data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      queryClient.invalidateQueries({ queryKey: ['post', variables.postId] });
    },
  });
}

export function useDeletePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.deletePost,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
  });
}

// ────── 댓글 Mutations ──────

export function useAddComment(postId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { content: string; parentId?: number | null }) =>
      api.addComment(postId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['post', postId] });
    },
  });
}

export function useUpdateComment(postId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ commentId, data }: { commentId: number; data: { content: string } }) =>
      api.updateComment(commentId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['post', postId] });
    },
  });
}

export function useDeleteComment(postId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.deleteComment,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['post', postId] });
    },
  });
}

// ────── 좋아요 ──────

export function useToggleLike(postId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.toggleLike(postId),
    onSuccess: (newStatus: LikeStatus) => {
      // 상세 정보 캐시 수동 갱신 (서버 조회를 발생시키지 않아 조회수 오르는 것 방지)
      queryClient.setQueryData(['post', postId], (old: PostDetail | undefined) => {
        if (!old) return old;
        return {
          ...old,
          isLiked: newStatus.isLiked,
          likes: newStatus.count,
        };
      });

      // 게시글 목록 캐시도 같이 갱신하여 수치 동기화
      queryClient.setQueryData(
        ['posts'],
        (old: InfiniteData<SliceResponse<PostListItem>> | undefined) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((page: SliceResponse<PostListItem>) => ({
              ...page,
              content: page.content.map((post: PostListItem) =>
                post.id === postId
                  ? { ...post, likes: newStatus.count, isLiked: newStatus.isLiked } // PostListItem에는 isLiked가 없으므로 likes만 동기화 하거나 생략 가능
                  : post,
              ),
            })),
          };
        },
      );
    },
  });
}
