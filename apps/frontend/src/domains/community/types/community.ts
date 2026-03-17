export interface Post {
  id: number;
  category: string;
  author: string;
  time: string;
  title: string;
  content: string;
  roi?: string;
  mdd?: string;
  winRate?: string;
  likes: number;
  comments: number;
  views: string;
}
