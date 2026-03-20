import apiClient from '@/lib/apiClient';
import type {
  ApiCategory,
  SliceResponse,
  PostListItem,
  PostDetail,
  CommentItem,
  LikeStatus,
  MyStrategy,
} from '../types/community';

// ────── 내 전략 목록 ──────

export const getMyStrategies = async (): Promise<MyStrategy[]> => {
  const res = await apiClient.get('/api/posts/my-strategies');
  return res.data;
};

// ────── 게시글 ──────

export const getPosts = async (
  category?: ApiCategory,
  lastId?: number,
  size: number = 10,
): Promise<SliceResponse<PostListItem>> => {
  const params: Record<string, string | number> = { size };
  if (category) params.category = category;
  if (lastId) params.lastId = lastId;
  const res = await apiClient.get('/api/posts', { params });
  return res.data;
};

export const getPostDetail = async (postId: number): Promise<PostDetail> => {
  const res = await apiClient.get(`/api/posts/${postId}`);
  return res.data;
};

export const createPost = async (data: {
  title: string;
  content: string;
  category: ApiCategory;
  portfolioId?: number | null;
}): Promise<PostDetail> => {
  const res = await apiClient.post('/api/posts', data);
  return res.data;
};

export const updatePost = async (
  postId: number,
  data: { title: string; content: string; portfolioId?: number | null },
): Promise<PostDetail> => {
  const res = await apiClient.put(`/api/posts/${postId}`, data);
  return res.data;
};

export const deletePost = async (postId: number): Promise<void> => {
  await apiClient.delete(`/api/posts/${postId}`);
};

// ────── 댓글 ──────

export const addComment = async (
  postId: number,
  data: { content: string; parentId?: number | null },
): Promise<CommentItem> => {
  const res = await apiClient.post(`/api/posts/${postId}/comments`, data);
  return res.data;
};

export const updateComment = async (
  commentId: number,
  data: { content: string },
): Promise<CommentItem> => {
  const res = await apiClient.put(`/api/posts/comments/${commentId}`, data);
  return res.data;
};

export const deleteComment = async (commentId: number): Promise<void> => {
  await apiClient.delete(`/api/posts/comments/${commentId}`);
};

// ────── 좋아요 ──────

export const toggleLike = async (postId: number): Promise<LikeStatus> => {
  const res = await apiClient.post(`/api/posts/${postId}/like`);
  return res.data;
};
