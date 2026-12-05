export type UserRole = 'student' | 'admin';

export type EventCategory =
  | 'Academic'
  | 'Technical'
  | 'Sports'
  | 'Cultural'
  | 'Career'
  | 'Student Activities';

export const EVENT_CATEGORIES: EventCategory[] = [
  'Academic',
  'Technical',
  'Sports',
  'Cultural',
  'Career',
  'Student Activities',
];

export type RegistrationStatus = 'confirmed' | 'cancel_requested' | 'cancelled';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phoneNumber?: string;
  verified: boolean;
  providerId: string;
  role: UserRole;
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
  department: 'IT' | 'Law';
  roll_number: string;
  semester: number;
  notes: string;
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

export interface AdminOverviewData {
  metrics: {
    totalEvents: number;
    upcomingEvents: number;
    activeRegistrations: number;
    pendingCancellations: number;
    totalFeedback: number;
    avgRating: number | null;
    unreadMessages: number;
  };
  registrations: (StudentRegistration & { event_title: string; event_date: string })[];
  feedback: (EventFeedbackItem & { event_title: string })[];
  messages: ContactMessage[];
}

export interface AdminStatusResponse {
  adminExists: boolean;
  passcodeConfigured: boolean;
}
