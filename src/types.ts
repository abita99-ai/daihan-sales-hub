export type UserRole = 'admin' | 'reseller';
export type ResellerTier = 'Gold' | 'Silver' | 'Authorized';
export type AccountStatus = 'active' | 'suspended';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  password?: string; // Local mode only
  role: UserRole;
  tier: ResellerTier;
  country: string;
  status: AccountStatus;
  mustChangePassword: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  sortOrder: number;
}

export interface ModelItem {
  model: string;
  articleNo: string;
  keySpec: string;
}

export interface ProductImage {
  filename: string;
  label: string;
  svg?: string;
  dataUrl?: string;
}

export interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

export interface ProductSeries {
  id: string;
  categoryId: string;
  name: string;
  tagline: string;
  videoUrl: string;
  videoScript: string;
  overviewBullets: string[];
  models: ModelItem[];
  images: ProductImage[];
  faqs: FAQItem[];
  isNew: boolean;
}

export interface Flashcard {
  id: string;
  categoryId: string;
  term: string;
  meaning: string;
  example: string;
}

export type FlashcardStatus = 'review' | 'known';

export interface AnalyticsEvent {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  tier: ResellerTier;
  country: string;
  seriesId: string;
  seriesName: string;
  eventType: 'view_series' | 'play_video' | 'copy_overview' | 'download_images';
  createdAt: string;
}
