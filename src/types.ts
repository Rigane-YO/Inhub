export type UserRole = 'student' | 'teacher' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  role: UserRole;
  major?: string;
  level?: string;
  studentId?: string;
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
  majorId?: string | null;
  imageUrl?: string | null;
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
  description?: string;
}

export interface Resource {
  id: string;
  title: string;
  type: 'pdf' | 'video' | 'tutorial';
  url: string;
  majorId: string;
  category?: string;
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

export type AcademicStatus = 'valide' | 'ajourne' | 'en_cours';

export interface AcademicRecord {
  id: string;
  studentId: string;
  studentName?: string;
  courseCode: string;
  courseTitle: string;
  semester: string;
  level?: string;
  grade: number;
  credits: number;
  status: AcademicStatus;
  academicYear?: string;
  authorId: string;
  createdAt: string;
}

export type AdminRequestType =
  | 'inscription'
  | 'accuse_reception'
  | 'convocation'
  | 'releve_notes'
  | 'attestation';

export type AdminRequestStatus = 'en_attente' | 'en_cours' | 'valide' | 'rejete';

export interface AdminRequest {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  type: AdminRequestType;
  level?: string;
  major?: string;
  notes?: string;
  status: AdminRequestStatus;
  referenceNumber: string;
  responseNote?: string;
  createdAt: string;
  updatedAt: string;
}

export type FeeType = 'ec' | 'droit_examen' | 'reinscription' | 'bibliotheque';
export type PaymentMethod = 'mvola' | 'orange_money' | 'airtel_money' | 'virement';
export type PaymentStatus = 'en_attente' | 'confirme' | 'rejete';

export interface PaymentRecord {
  id: string;
  userId: string;
  userName?: string;
  feeType: FeeType;
  label: string;
  amountAriary: number;
  method: PaymentMethod;
  phoneOrRef: string;
  status: PaymentStatus;
  receiptNumber: string;
  createdAt: string;
  updatedAt: string;
}
