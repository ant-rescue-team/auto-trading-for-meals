import { create } from 'zustand';
import { Post } from '../types/community';
import { INITIAL_POSTS } from '../mock/posts';

export type { Post };

interface CommunityStore {
  posts: Post[];
  deletePost: (id: number) => void;
  updatePost: (id: number, updatedPost: Partial<Post>) => void;
  addPost: (post: Omit<Post, 'id' | 'author' | 'time' | 'likes' | 'comments' | 'views'>) => void;
}

export const useCommunityStore = create<CommunityStore>((set) => ({
  posts: INITIAL_POSTS,
  deletePost: (id: number) =>
    set((state) => ({
      posts: state.posts.filter((post) => post.id !== id),
    })),
  updatePost: (id: number, updatedPost: Partial<Post>) =>
    set((state) => ({
      posts: state.posts.map((post) => (post.id === id ? { ...post, ...updatedPost } : post)),
    })),
  addPost: (newPostData) =>
    set((state) => {
      const newId = state.posts.length > 0 ? Math.max(...state.posts.map((p) => p.id)) + 1 : 1;
      const newPost: Post = {
        ...newPostData,
        id: newId,
        author: '나',
        time: '방금 전',
        likes: 0,
        comments: 0,
        views: '0',
      };
      return { posts: [newPost, ...state.posts] };
    }),
}));
