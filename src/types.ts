export type UserRole = 'student' | 'teacher' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  role: UserRole;
  major?: string;
  bio?: string;
  skills?: string[];
  createdAt: string;
}

export interface NewsItem {
  id: string;
  title: string;
  content: string;
  authorId: string;
  authorName: string;
  category: 'official' | 'association' | 'major';
  majorId?: string;
  imageUrl?: string;
  createdAt: string;
}

export interface ForumQuestion {
  id: string;
  title: string;
  content: string;
  authorId: string;
  authorName: string;
  tags: string[];
  votes: number;
  answerCount: number;
  createdAt: string;
}

export interface ForumAnswer {
  id: string;
  questionId: string;
  content: string;
  authorId: string;
  authorName: string;
  votes: number;
  createdAt: string;
}

export interface UniEvent {
  id: string;
  title: string;
  description: string;
  date: string;
  location: string;
  category: string;
  rsvpCount: number;
  authorId: string;
  createdAt: string;
}

export interface Major {
  id: string;
  name: string;
  description: string;
}

export interface Resource {
  id: string;
  title: string;
  type: 'pdf' | 'video' | 'tutorial';
  url: string;
  majorId: string;
  category: string;
  createdAt: string;
}

export interface ChatSession {
  id: string;
  participants: string[];
  lastMessage?: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  content: string;
  createdAt: string;
}
