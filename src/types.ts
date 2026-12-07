export type ItemCategory =
  | 'Jewelry'
  | 'Bags & Purses'
  | 'Electronics'
  | 'Footwear'
  | 'Accessories & IDs'
  | 'Other';

export type ItemColor =
  | 'Gold'
  | 'Black'
  | 'Brown'
  | 'White'
  | 'Silver'
  | 'Blue'
  | 'Grey';

export type ItemSize = 'Small' | 'Medium' | 'Large';

export type ItemStatus = 'Available' | 'Claimed' | 'Returned';

export type UserRole = 'Student' | 'Admin Staff';

export interface DemoUserSession {
  fullName: string;
  scholarId: string;
  role: UserRole;
  email: string;
  signedInAt: string;
}

export interface FoundItem {
  id: string;
  title: string;
  category: ItemCategory;
  color: string;
  size: ItemSize;
  locationFound: string;
  foundAt: string;
  description: string;
  status: ItemStatus;
  heldLocation: string;
  posterLabel: string;
  posterEmail?: string;
  campusZone?: string;
  createdBy: string;
  isPreloaded: boolean;
  createdAtIso?: string;
  updatedAtIso?: string;
}

export interface GeminiMatchItem {
  itemId: string;
  matchScore: number;
  locationAndDetailReason: string;
  keyDetailsToVerify: string[];
}

export type OwlMood = 'idle' | 'searching' | 'happy' | 'curious' | 'sorry';

export interface GeminiMatchResponse {
  owlMood: 'happy' | 'curious' | 'sorry';
  owlMessage: string;
  matches: GeminiMatchItem[];
}

export interface ClaimRecord {
  id: string;
  itemId: string;
  itemTitle: string;
  claimantName: string;
  claimantEmail: string;
  claimantScholarId: string;
  claimantPhone: string;
  verificationNote: string;
  matchScore: number;
  status: 'Pending' | 'Approved' | 'Rejected';
  notificationStatus: string;
  createdAtIso: string;
}

export interface ClaimSubmissionReceipt {
  claim: ClaimRecord;
  item: FoundItem;
  recipientEmail: string;
  deliveryMethod: 'smtp' | 'recorded_fallback';
  deliveryStatus: 'sent' | 'recorded';
  mailtoUrl: string;
}

export type AppView = 'finder' | 'catalog' | 'admin' | 'claim-submitted';
