export type UserRole = 'student' | 'admin';

export type UserAccessStatus = 'pending' | 'approved' | 'blocked';

export type EventCategory = string;

export const EVENT_CATEGORIES: string[] = [
  'Academic',
  'Technical',
  'Sports',
  'Cultural',
  'Career',
  'Student Activities',
];

export const DEFAULT_DEPARTMENTS: string[] = ['IT', 'Law'];

export const DEFAULT_NOTICE_CATEGORIES: string[] = [
  'Academic',
  'Technical',
  'Campus Operations',
  'Sports',
];

export type RegistrationStatus = 'confirmed' | 'cancel_requested' | 'cancelled';

export type ParticipantRole = 'Player' | 'Supporter' | 'Participant';

export function isSportsEventCategory(category?: string): boolean {
  return (category || '').trim().toLowerCase().includes('sport');
}

export type RegistrationFieldType = 'text' | 'number' | 'select' | 'textarea' | 'date';
export type RegistrationFieldWidth = 'half' | 'full';
export type BuiltinOptionalRegistrationField = 'email' | 'department' | 'semester' | 'notes';

export interface RegistrationFieldConfig {
  id: string;
  label: string;
  type: RegistrationFieldType;
  width: RegistrationFieldWidth;
  placeholder: string;
  required: boolean;
  options?: string[];
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phoneNumber?: string;
  department?: string;
  verified: boolean;
  providerId: string;
  role: UserRole;
  accessStatus: UserAccessStatus;
}

export interface ManagedUser {
  uid: string;
  name: string;
  email: string;
  phoneNumber: string;
  department?: string;
  providerId: string;
  role: UserRole;
  accessStatus: UserAccessStatus;
  lastLoginAt: string;
  createdAt?: unknown;
}

export interface PortalSettings {
  id: 'portal';
  portalName: string;
  campusName: string;
  campusSubtitle: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  officeHours: string;
  helpdeskShort: string;
  contactDescription: string;
  departments: string[];
  eventCategories: string[];
  noticeCategories: string[];
  requireUserApproval: boolean;
  customRegistrationFields: RegistrationFieldConfig[];
  hiddenBuiltinFields: BuiltinOptionalRegistrationField[];
}

export interface CampusEvent {
  id: string;
  title: string;
  category: EventCategory;
  event_date: string;
  event_time: string;
  venue: string;
  description: string;
  deadline: string;
  participant_limit: number;
  image: string;
  created_at: string;
  registered_count: number;
  is_registered: boolean;
  user_registration_status: RegistrationStatus | null;
  avg_rating: number | null;
  feedback_count: number;
}

export interface EventFeedbackItem {
  id: string;
  user_id: string;
  user_name: string;
  event_id: string;
  event_title?: string;
  rating: number;
  comments: string;
  created_at: string;
}

export interface StudentRegistration {
  id: string;
  user_id: string;
  event_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  department: string;
  roll_number: string;
  semester: number;
  participant_role?: ParticipantRole;
  notes: string;
  custom_fields?: Record<string, string>;
  status: RegistrationStatus;
  registration_date: string;
  event?: {
    id: string;
    title: string;
    category: EventCategory;
    event_date: string;
    event_time: string;
    venue: string;
    deadline: string;
    image: string;
  };
  my_feedback?: {
    rating: number;
    comments: string;
    created_at: string;
  } | null;
}

export interface CampusNotice {
  id: string;
  title: string;
  category: string;
  date: string;
  summary: string;
  author: string;
  pinned: boolean;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'unread' | 'resolved';
  created_at: string;
}

export interface CampusUpdate {
  id: string;
  title: string;
  body: string;
  type: 'event' | 'notice' | 'society' | 'resource' | 'announcement';
  targetPage: string;
  created_at: string;
}

export interface CampusSociety {
  id: string;
  name: string;
  department: string;
  advisor: string;
  president: string;
  schedule: string;
  description: string;
}

export interface CampusResource {
  id: string;
  title: string;
  category: string;
  description: string;
  url: string;
  date: string;
}

export interface AdminOverviewData {
  metrics: {
    totalEvents: number;
    upcomingEvents: number;
    activeRegistrations: number;
    pendingCancellations: number;
    playerCount: number;
    supporterCount: number;
    totalFeedback: number;
    avgRating: number | null;
    unreadMessages: number;
    totalUsers: number;
    pendingUsers: number;
    blockedUsers: number;
  };
  registrations: (StudentRegistration & {
    event_title: string;
    event_date: string;
    event_category: string;
  })[];
  feedback: (EventFeedbackItem & { event_title: string })[];
  messages: ContactMessage[];
  users: ManagedUser[];
}

export interface AdminStatusResponse {
  adminExists: boolean;
  passcodeConfigured: boolean;
}
