import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  DEFAULT_DEPARTMENTS,
  DEFAULT_NOTICE_CATEGORIES,
  EVENT_CATEGORIES,
  isSportsEventCategory,
} from '../types';
import type {
  AdminOverviewData,
  BuiltinOptionalRegistrationField,
  CampusEvent,
  CampusNotice,
  CampusResource,
  CampusSociety,
  CampusUpdate,
  ContactMessage,
  EventCategory,
  EventFeedbackItem,
  ManagedUser,
  ParticipantRole,
  PortalSettings,
  RegistrationFieldConfig,
  RegistrationStatus,
  StudentRegistration,
  UserAccessStatus,
  UserRole,
} from '../types';
import { todayYmd } from '../utils/formatters';

export const DEFAULT_PORTAL_SETTINGS: PortalSettings = {
  id: 'portal',
  portalName: 'Campus Connect',
  campusName: 'University of the Punjab',
  campusSubtitle: 'Pothohar Campus · Gujar Khan',
  contactEmail: 'barkatalisadiq@gmail.com',
  contactPhone: '+92 51 3510000',
  contactAddress: 'University of the Punjab, Pothohar Campus, GT Road, Gujar Khan',
  officeHours: 'Monday – Friday · 08:30 AM – 04:30 PM',
  helpdeskShort: 'Mon–Fri · 08:30–16:30',
  contactDescription:
    'Have a question about event eligibility, society bookings, or registration corrections? Send a note directly to the Student Affairs Coordinator.',
  departments: [...DEFAULT_DEPARTMENTS],
  eventCategories: [...EVENT_CATEGORIES],
  noticeCategories: [...DEFAULT_NOTICE_CATEGORIES],
  requireUserApproval: true,
  customRegistrationFields: [],
  hiddenBuiltinFields: [],
};

const VALID_BUILTIN_OPTIONAL: BuiltinOptionalRegistrationField[] = [
  'email',
  'department',
  'semester',
  'notes',
];

function sanitizeRegistrationFields(rawList: unknown): RegistrationFieldConfig[] {
  if (!Array.isArray(rawList)) return [];
  const seenIds = new Set<string>();
  const cleaned: RegistrationFieldConfig[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<RegistrationFieldConfig>;
    const rawLabel = typeof obj.label === 'string' ? obj.label.trim().slice(0, 60) : '';
    if (rawLabel.length < 2) continue;
    const rawId = typeof obj.id === 'string' ? obj.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) : '';
    const id = rawId || `fld_${cleaned.length + 1}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const allowedTypes = new Set(['text', 'number', 'select', 'textarea', 'date']);
    const type =
      typeof obj.type === 'string' && allowedTypes.has(obj.type)
        ? (obj.type as RegistrationFieldConfig['type'])
        : 'text';
    const width = obj.width === 'full' ? 'full' : 'half';
    const placeholder =
      typeof obj.placeholder === 'string' ? obj.placeholder.trim().slice(0, 100) : '';
    const options = Array.isArray(obj.options)
      ? obj.options
          .map((o) => String(o || '').trim().slice(0, 60))
          .filter(Boolean)
          .slice(0, 20)
      : [];

    cleaned.push({
      id,
      label: rawLabel,
      type,
      width,
      placeholder,
      required: Boolean(obj.required),
      options,
    });
    if (cleaned.length >= 20) break;
  }
  return cleaned;
}

function sanitizeHiddenBuiltinFields(rawList: unknown): BuiltinOptionalRegistrationField[] {
  if (!Array.isArray(rawList)) return [];
  const allowed = new Set<string>(VALID_BUILTIN_OPTIONAL);
  const out: BuiltinOptionalRegistrationField[] = [];
  for (const item of rawList) {
    if (typeof item === 'string' && allowed.has(item) && !out.includes(item as BuiltinOptionalRegistrationField)) {
      out.push(item as BuiltinOptionalRegistrationField);
    }
  }
  return out;
}

interface RawEventDoc {
  id: string;
  title: string;
  category: EventCategory;
  event_date: string;
  event_time: string;
  venue: string;
  description: string;
  deadline: string;
  participant_limit: number;
  registered_count: number;
  image: string;
  created_at: string;
}

const SEED_EVENTS: Omit<RawEventDoc, 'registered_count'>[] = [
  {
    id: 'evt_hackathon_2026',
    title: 'Annual AI & Software Engineering Hackathon',
    category: 'Technical',
    event_date: '2026-12-18',
    event_time: '09:30',
    venue: 'IT Block, Computing Labs 1 & 2',
    description:
      'A full-day campus build sprint where BS IT and Software teams design practical civic and academic tools evaluated by faculty and industry alumni.',
    deadline: '2026-12-14',
    participant_limit: 40,
    image: '/src/assets/images/event_tech_symposium_1796154649936.jpg',
    created_at: '2026-11-20T09:00:00.000Z',
  },
  {
    id: 'evt_moot_court_2026',
    title: 'Pothohar Inter-University Moot Court',
    category: 'Academic',
    event_date: '2026-12-22',
    event_time: '10:00',
    venue: 'Department of Law Auditorium',
    description:
      'Constitutional and appellate advocacy competition hosted by the Pothohar Law Society, adjudicated by senior advocates from the Rawalpindi & Gujar Khan Bar.',
    deadline: '2026-12-19',
    participant_limit: 32,
    image: '/src/assets/images/event_law_moot_1796154649233.jpg',
    created_at: '2026-11-21T10:00:00.000Z',
  },
  {
    id: 'evt_web_bootcamp_2026',
    title: 'Full-Stack Web & Cloud Deployment Workshop',
    category: 'Technical',
    event_date: '2026-12-24',
    event_time: '11:00',
    venue: 'IT Block, Seminar Lab 2',
    description:
      'Practical hands-on session covering TypeScript, React interfaces, cloud Firestore security rules, and production web hosting for semester projects.',
    deadline: '2026-12-21',
    participant_limit: 45,
    image: '/src/assets/images/event_tech_symposium_1796154649936.jpg',
    created_at: '2026-11-21T14:00:00.000Z',
  },
  {
    id: 'evt_mushaira_2026',
    title: 'Bazm-e-Sukhan: Annual Mushaira & Cultural Night',
    category: 'Cultural',
    event_date: '2026-12-28',
    event_time: '17:30',
    venue: 'Main Brick Courtyard',
    description:
      'An evening of classical Urdu and Pothohari poetry, calligraphy showcases, and traditional campus hospitality under lantern light.',
    deadline: '2026-12-25',
    participant_limit: 120,
    image: '/src/assets/images/event_cultural_gala_1796154648459.jpg',
    created_at: '2026-11-22T11:00:00.000Z',
  },
  {
    id: 'evt_badminton_2027',
    title: 'Winter Badminton & Table Tennis Championship',
    category: 'Sports',
    event_date: '2027-01-05',
    event_time: '13:30',
    venue: 'Campus Indoor Sports Complex',
    description:
      'Singles and doubles knockout championship open to male and female students across IT and Law departments.',
    deadline: '2027-01-02',
    participant_limit: 64,
    image: '/src/assets/images/event_sports_cricket_1796154650018.jpg',
    created_at: '2026-11-22T15:00:00.000Z',
  },
  {
    id: 'evt_cricket_cup_2027',
    title: "Chancellor's Trophy Inter-Department Cricket Cup",
    category: 'Sports',
    event_date: '2027-01-08',
    event_time: '14:00',
    venue: 'Campus Cricket Oval, Gujar Khan',
    description:
      'Knockout tape-ball and hard-ball T15 tournament bringing together semester squads from IT and Law faculties.',
    deadline: '2027-01-04',
    participant_limit: 44,
    image: '/src/assets/images/event_sports_cricket_1796154650018.jpg',
    created_at: '2026-11-23T08:00:00.000Z',
  },
  {
    id: 'evt_law_seminar_2027',
    title: 'Constitutional Law & Judicial Writing Seminar',
    category: 'Academic',
    event_date: '2027-01-12',
    event_time: '10:30',
    venue: 'Law Block, Room 104',
    description:
      'Interactive seminar on statutory interpretation, case brief drafting, and appellate reasoning led by visiting High Court practitioners.',
    deadline: '2027-01-09',
    participant_limit: 60,
    image: '/src/assets/images/event_law_moot_1796154649233.jpg',
    created_at: '2026-11-23T12:00:00.000Z',
  },
  {
    id: 'evt_career_summit_2027',
    title: 'Alumni Leadership & Career Symposium',
    category: 'Career',
    event_date: '2027-01-15',
    event_time: '11:00',
    venue: 'Jinnah Hall Auditorium',
    description:
      'Panel talks, CV clinics, and graduate internship interviews led by PU Pothohar Campus alumni working across Islamabad and Rawalpindi.',
    deadline: '2027-01-12',
    participant_limit: 80,
    image: '/src/assets/images/event_career_summit_1796154648907.jpg',
    created_at: '2026-11-24T09:00:00.000Z',
  },
  {
    id: 'evt_startup_expo_2027',
    title: 'Pothohar Innovation & FYP Project Showcase',
    category: 'Technical',
    event_date: '2027-01-19',
    event_time: '10:00',
    venue: 'Main Exhibition Hall & IT Corridor',
    description:
      'Final-year and semester project exhibition featuring live software demos, legal-tech prototypes, and seed mentorship reviews.',
    deadline: '2027-01-15',
    participant_limit: 70,
    image: '/src/assets/images/event_career_summit_1796154648907.jpg',
    created_at: '2026-11-24T15:00:00.000Z',
  },
  {
    id: 'evt_debate_trials_2027',
    title: 'Student Societies Orientation & Debate Trials',
    category: 'Student Activities',
    event_date: '2027-01-22',
    event_time: '10:30',
    venue: 'Academic Block, Seminar Room B',
    description:
      'Introductory session and bilingual parliamentary debate auditions for incoming Fall & Spring semester students.',
    deadline: '2027-01-18',
    participant_limit: 50,
    image: '/src/assets/images/event_debate_trials_1796844384412.jpg',
    created_at: '2026-11-25T10:00:00.000Z',
  },
  {
    id: 'evt_seerah_quiz_2027',
    title: 'Inter-Semester Quiz & Calligraphy Exhibition',
    category: 'Cultural',
    event_date: '2027-01-29',
    event_time: '11:30',
    venue: 'Central Library Atrium',
    description:
      'Buzzer-round general knowledge and Islamic history competition paired with student-curated Urdu & Arabic calligraphy boards.',
    deadline: '2027-01-25',
    participant_limit: 75,
    image: '/src/assets/images/event_cultural_gala_1796154648459.jpg',
    created_at: '2026-11-26T09:00:00.000Z',
  },
  {
    id: 'evt_civic_drive_2027',
    title: 'Pothohar Green Campus & Community Drive',
    category: 'Student Activities',
    event_date: '2027-02-04',
    event_time: '09:00',
    venue: 'Campus Front Lawn & Botanical Strip',
    description:
      'Student volunteer plantation campaign, recycling awareness booths, and campus clean-up coordinated by the Civic Engagement Society.',
    deadline: '2027-02-01',
    participant_limit: 100,
    image: '/src/assets/images/event_green_campus_1796844384216.jpg',
    created_at: '2026-11-27T09:00:00.000Z',
  },
  {
    id: 'evt_legal_colloquium_2026',
    title: 'Fall 2026 Legal Research & Ethics Colloquium',
    category: 'Academic',
    event_date: '2026-11-12',
    event_time: '11:00',
    venue: 'Law Block Seminar Hall',
    description:
      'Faculty-moderated symposium examining digital privacy statutes, judicial drafting, and ethical practice for LLB scholars.',
    deadline: '2026-11-08',
    participant_limit: 45,
    image: '/src/assets/images/event_law_moot_1796154649233.jpg',
    created_at: '2026-10-15T09:00:00.000Z',
  },
  {
    id: 'evt_linux_bootcamp_2026',
    title: 'Cybersecurity & Linux Systems Bootcamp',
    category: 'Technical',
    event_date: '2026-10-24',
    event_time: '09:00',
    venue: 'IT Block, Computer Lab 3',
    description:
      'Hands-on workshop covering shell hardening, network diagnostics, and secure web deployment fundamentals.',
    deadline: '2026-10-20',
    participant_limit: 30,
    image: '/src/assets/images/event_tech_symposium_1796154649936.jpg',
    created_at: '2026-10-01T09:00:00.000Z',
  },
];

const SEED_NOTICES: CampusNotice[] = [
  {
    id: 'ntc_1',
    title: 'Hackathon Team Roster & Lab Access Guidelines',
    category: 'Technical',
    date: '2026-12-03',
    summary:
      'Registered BS IT participants must carry their University ID card to Computing Labs 1 & 2 by 09:00 AM on 18 December. Power strips and local servers will be provided on site.',
    author: 'Department of Information Technology',
    pinned: true,
  },
  {
    id: 'ntc_2',
    title: 'Moot Court Memorial Submission Window',
    category: 'Academic',
    date: '2026-12-02',
    summary:
      'Teams participating in the Pothohar Inter-University Moot Court should submit bound written memorials to the Law Coordinator office three days before oral rounds.',
    author: 'Pothohar Law Society',
    pinned: true,
  },
  {
    id: 'ntc_3',
    title: 'Fall Semester Final Examination Datesheet Draft',
    category: 'Academic',
    date: '2026-12-01',
    summary:
      'Tentative examination datesheets for BS IT and LLB (5-Year) programs have been posted on department notice boards. Any timetable clash must be reported by 10 December.',
    author: 'Office of Examinations',
    pinned: true,
  },
  {
    id: 'ntc_4',
    title: 'Central Library Extended Evening Reading Hours',
    category: 'Campus Operations',
    date: '2026-11-29',
    summary:
      'In view of upcoming semester assessments and moot preparations, the Pothohar Campus reading room remains open Monday to Friday until 06:30 PM.',
    author: 'Office of Campus Administration',
    pinned: false,
  },
  {
    id: 'ntc_5',
    title: 'Transport Route B Morning Departure Revision',
    category: 'Campus Operations',
    date: '2026-11-28',
    summary:
      'Rawalpindi–Gujar Khan shuttle Route B now departs Saddar Terminal at 07:15 AM sharp to align with 08:30 AM morning lectures.',
    author: 'Transport Committee',
    pinned: false,
  },
  {
    id: 'ntc_6',
    title: 'Alumni Career Symposium CV Review Desk Open',
    category: 'Academic',
    date: '2026-11-27',
    summary:
      'Final-semester students planning to attend the January Career Symposium may drop draft CVs at the Student Affairs Desk for early formatting feedback.',
    author: 'Career Placement Cell',
    pinned: false,
  },
  {
    id: 'ntc_7',
    title: 'Cricket Cup & Badminton Squad Registration Rules',
    category: 'Sports',
    date: '2026-11-26',
    summary:
      'Departmental team captains must submit verified semester roll lists along with jersey numbers prior to the January sports fixtures draw.',
    author: 'Directorate of Sports',
    pinned: false,
  },
  {
    id: 'ntc_8',
    title: 'Bazm-e-Sukhan Poetry & Calligraphy Submissions',
    category: 'Campus Operations',
    date: '2026-11-25',
    summary:
      'Students wishing to recite original Urdu or Pothohari verse or display calligraphy frames at the December Cultural Night should register before 22 December.',
    author: 'Literary & Cultural Society',
    pinned: false,
  },
  {
    id: 'ntc_9',
    title: 'IT Computing Labs Weekend Maintenance Window',
    category: 'Technical',
    date: '2026-11-24',
    summary:
      'Labs 1, 2, and 3 will undergo scheduled network switch upgrades this Saturday from 09:00 AM to 01:00 PM. Remote lab access will resume immediately after testing.',
    author: 'Campus Network Operations',
    pinned: false,
  },
  {
    id: 'ntc_10',
    title: 'Student Smart ID Card Verification Notice',
    category: 'Campus Operations',
    date: '2026-11-22',
    summary:
      'All students entering campus events and evening library sessions are reminded to display their valid University of the Punjab ID card at the main gate.',
    author: 'Campus Security & Proctorial Board',
    pinned: false,
  },
];

const SEED_FEEDBACK: EventFeedbackItem[] = [
  {
    id: 'fb_seed_1',
    user_id: 'seed_student_1',
    user_name: 'Hamza Tariq',
    event_id: 'evt_legal_colloquium_2026',
    rating: 5,
    comments: 'Well-structured constitutional case studies and thoughtful Q&A with guest advocates.',
    created_at: '2026-11-13T14:20:00.000Z',
  },
  {
    id: 'fb_seed_2',
    user_id: 'seed_student_2',
    user_name: 'Ayesha Siddiqa',
    event_id: 'evt_legal_colloquium_2026',
    rating: 4,
    comments:
      'Very informative session on legal citation standards; would love printed handouts next term.',
    created_at: '2026-11-14T09:10:00.000Z',
  },
  {
    id: 'fb_seed_3',
    user_id: 'seed_student_3',
    user_name: 'Bilal Mahmood',
    event_id: 'evt_linux_bootcamp_2026',
    rating: 5,
    comments: 'Practical lab exercises made Linux permissions and SSH configuration crystal clear.',
    created_at: '2026-10-25T16:00:00.000Z',
  },
];

const SEED_SOCIETIES: CampusSociety[] = [
  {
    id: 'soc_computing_ai',
    name: 'Pothohar Computing & AI Society',
    department: 'IT',
    advisor: 'Dr. Kamran Haider',
    president: 'Zainab Farooq (BS IT)',
    schedule: 'Wednesdays · 02:00 PM · IT Lab 1',
    description:
      'Student-led technical chapter organizing hackathons, competitive coding clinics, open-source sprints, and FYP architecture reviews.',
  },
  {
    id: 'soc_law_moot',
    name: 'Pothohar Law & Moot Court Society',
    department: 'Law',
    advisor: 'Adv. Salman Qureshi',
    president: 'Usman Khalid (LLB Hons)',
    schedule: 'Thursdays · 01:30 PM · Law Auditorium',
    description:
      'Conducts constitutional moots, appellate advocacy training, legal aid awareness clinics, and inter-university moot court delegations.',
  },
  {
    id: 'soc_bazm_sukhan',
    name: 'Bazm-e-Sukhan Literary & Debate Society',
    department: 'Campus-Wide',
    advisor: 'Prof. Nadia Rasheed',
    president: 'Maham Tariq',
    schedule: 'Tuesdays · 02:30 PM · Jinnah Hall',
    description:
      'Promotes bilingual parliamentary debates, Urdu & Pothohari poetry mushairas, essay competitions, and cultural exhibitions.',
  },
  {
    id: 'soc_sports_green',
    name: 'Green Campus & Sports Club',
    department: 'Campus-Wide',
    advisor: 'Directorate of Student Affairs',
    president: 'Hamza Nawaz',
    schedule: 'Fridays · 03:00 PM · Main Cricket Oval',
    description:
      'Coordinates inter-departmental cricket, badminton, table tennis leagues, plantation drives, and community volunteering.',
  },
];

const SEED_RESOURCES: CampusResource[] = [
  {
    id: 'res_exam_datesheet',
    title: 'Fall Semester Final Examination Datesheet & Guidelines',
    category: 'Academic & Exams',
    description:
      'Official examination timetable, roll number slip instructions, and seating block plans for BS IT and LLB programs.',
    url: '',
    date: '2026-12-01',
  },
  {
    id: 'res_transport_routes',
    title: 'Rawalpindi – Gujar Khan Campus Shuttle Route Schedule',
    category: 'Transport & Operations',
    description:
      'Morning and afternoon departure timings covering Saddar Terminal, Chaklala Scheme III, Rawat, and Gujar Khan Main Stop.',
    url: '',
    date: '2026-11-28',
  },
  {
    id: 'res_library_portal',
    title: 'PU Digital Library & HEC Research Database Access',
    category: 'Library & Research',
    description:
      'Access campus reading room hours, IEEE/ACM journal portals, and PLD law digest terminals on the campus intranet.',
    url: 'https://pu.edu.pk',
    date: '2026-11-25',
  },
  {
    id: 'res_student_handbook',
    title: 'Student Code of Conduct & Event Participation Charter',
    category: 'Student Affairs',
    description:
      'Official eligibility rules for Players and Supporters, society membership forms, and proctorial campus guidelines.',
    url: '',
    date: '2026-11-20',
  },
];

export function resolveEventFallbackImage(category: EventCategory, title: string, id?: string): string {
  if (id === 'evt_debate_trials_2027') return '/src/assets/images/event_debate_trials_1796844384412.jpg';
  if (id === 'evt_civic_drive_2027') return '/src/assets/images/event_green_campus_1796844384216.jpg';
  const lower = title.toLowerCase();
  if (lower.includes('green') || lower.includes('plant') || lower.includes('civic')) {
    return '/src/assets/images/event_green_campus_1796844384216.jpg';
  }
  if (lower.includes('debate') || lower.includes('orientation') || lower.includes('societies')) {
    return '/src/assets/images/event_debate_trials_1796844384412.jpg';
  }
  switch (category) {
    case 'Technical':
      return '/src/assets/images/event_tech_symposium_1796154649936.jpg';
    case 'Academic':
      return '/src/assets/images/event_law_moot_1796154649233.jpg';
    case 'Sports':
      return '/src/assets/images/event_sports_cricket_1796154650018.jpg';
    case 'Cultural':
      return '/src/assets/images/event_cultural_gala_1796154648459.jpg';
    case 'Career':
      return '/src/assets/images/event_career_summit_1796154648907.jpg';
    default:
      return '/src/assets/images/event_debate_trials_1796844384412.jpg';
  }
}

function formatFirebaseErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    try {
      const parsed = JSON.parse(err.message) as { error?: string };
      if (parsed?.error) return parsed.error;
    } catch {
      return err.message;
    }
    return err.message;
  }
  return 'Request failed.';
}

export { formatFirebaseErrorMessage };

function cleanUniqueList(items: string[], fallback: string[], maxCount: number): string[] {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of items) {
    const val = raw.trim().slice(0, 60);
    if (val.length >= 2 && !seen.has(val.toLowerCase())) {
      seen.add(val.toLowerCase());
      cleaned.push(val);
    }
    if (cleaned.length >= maxCount) break;
  }
  return cleaned.length > 0 ? cleaned : fallback;
}

export async function fetchPortalSettings(): Promise<PortalSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'portal'));
    if (!snap.exists()) {
      return DEFAULT_PORTAL_SETTINGS;
    }
    const raw = snap.data() as Partial<PortalSettings>;
    return {
      id: 'portal',
      portalName: raw.portalName || DEFAULT_PORTAL_SETTINGS.portalName,
      campusName: raw.campusName || DEFAULT_PORTAL_SETTINGS.campusName,
      campusSubtitle: raw.campusSubtitle || DEFAULT_PORTAL_SETTINGS.campusSubtitle,
      contactEmail: raw.contactEmail ?? DEFAULT_PORTAL_SETTINGS.contactEmail,
      contactPhone: raw.contactPhone ?? DEFAULT_PORTAL_SETTINGS.contactPhone,
      contactAddress: raw.contactAddress || DEFAULT_PORTAL_SETTINGS.contactAddress,
      officeHours: raw.officeHours || DEFAULT_PORTAL_SETTINGS.officeHours,
      helpdeskShort: raw.helpdeskShort || DEFAULT_PORTAL_SETTINGS.helpdeskShort,
      contactDescription: raw.contactDescription || DEFAULT_PORTAL_SETTINGS.contactDescription,
      departments:
        Array.isArray(raw.departments) && raw.departments.length > 0
          ? raw.departments
          : DEFAULT_PORTAL_SETTINGS.departments,
      eventCategories:
        Array.isArray(raw.eventCategories) && raw.eventCategories.length > 0
          ? raw.eventCategories
          : DEFAULT_PORTAL_SETTINGS.eventCategories,
      noticeCategories:
        Array.isArray(raw.noticeCategories) && raw.noticeCategories.length > 0
          ? raw.noticeCategories
          : DEFAULT_PORTAL_SETTINGS.noticeCategories,
      requireUserApproval:
        typeof raw.requireUserApproval === 'boolean'
          ? raw.requireUserApproval
          : DEFAULT_PORTAL_SETTINGS.requireUserApproval,
      customRegistrationFields: sanitizeRegistrationFields(raw.customRegistrationFields),
      hiddenBuiltinFields: sanitizeHiddenBuiltinFields(raw.hiddenBuiltinFields),
    };
  } catch {
    return DEFAULT_PORTAL_SETTINGS;
  }
}

export async function savePortalSettings(
  payload: Omit<PortalSettings, 'id'>
): Promise<PortalSettings> {
  const sanitized: PortalSettings = {
    id: 'portal',
    portalName: (payload.portalName.trim() || DEFAULT_PORTAL_SETTINGS.portalName).slice(0, 80),
    campusName: (payload.campusName.trim() || DEFAULT_PORTAL_SETTINGS.campusName).slice(0, 120),
    campusSubtitle: (
      payload.campusSubtitle.trim() || DEFAULT_PORTAL_SETTINGS.campusSubtitle
    ).slice(0, 120),
    contactEmail: payload.contactEmail.trim().slice(0, 190),
    contactPhone: payload.contactPhone.trim().slice(0, 40),
    contactAddress: (
      payload.contactAddress.trim() || DEFAULT_PORTAL_SETTINGS.contactAddress
    ).slice(0, 240),
    officeHours: (payload.officeHours.trim() || DEFAULT_PORTAL_SETTINGS.officeHours).slice(0, 120),
    helpdeskShort: (payload.helpdeskShort.trim() || DEFAULT_PORTAL_SETTINGS.helpdeskShort).slice(
      0,
      80
    ),
    contactDescription: (
      payload.contactDescription.trim() || DEFAULT_PORTAL_SETTINGS.contactDescription
    ).slice(0, 500),
    departments: cleanUniqueList(payload.departments, DEFAULT_DEPARTMENTS, 30),
    eventCategories: cleanUniqueList(payload.eventCategories, EVENT_CATEGORIES, 20),
    noticeCategories: cleanUniqueList(payload.noticeCategories, DEFAULT_NOTICE_CATEGORIES, 20),
    requireUserApproval: Boolean(payload.requireUserApproval),
    customRegistrationFields: sanitizeRegistrationFields(payload.customRegistrationFields),
    hiddenBuiltinFields: sanitizeHiddenBuiltinFields(payload.hiddenBuiltinFields),
  };

  try {
    await setDoc(doc(db, 'settings', 'portal'), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
    return sanitized;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/portal');
  }
}

export async function patchMissingEventImages(): Promise<number> {
  try {
    const snap = await getDocs(query(collection(db, 'events'), limit(500)));
    const batch = writeBatch(db);
    let patched = 0;

    for (const d of snap.docs) {
      const ev = d.data() as RawEventDoc;
      if (!ev.image || ev.image.trim() === '') {
        const replacement = resolveEventFallbackImage(ev.category, ev.title, ev.id);
        batch.update(d.ref, { image: replacement });
        patched += 1;
      }
    }

    if (patched > 0) {
      await batch.commit();
    }
    return patched;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'events');
  }
}

export async function seedSampleCampusData(onlyWhenSparse = false): Promise<boolean> {
  try {
    const [
      existingEventsSnap,
      existingNoticesSnap,
      existingFeedbackSnap,
      existingSocietiesSnap,
      existingResourcesSnap,
      settingsSnap,
    ] = await Promise.all([
      getDocs(collection(db, 'events')),
      getDocs(collection(db, 'notices')),
      getDocs(collection(db, 'feedback')),
      getDocs(collection(db, 'societies')),
      getDocs(collection(db, 'resources')),
      getDoc(doc(db, 'settings', 'portal')),
    ]);

    if (!settingsSnap.exists()) {
      await setDoc(doc(db, 'settings', 'portal'), {
        ...DEFAULT_PORTAL_SETTINGS,
        updatedAt: serverTimestamp(),
      });
    }

    // Ensure any events missing cover images get patched
    await patchMissingEventImages().catch(() => 0);

    // Seed societies & resources when empty
    const missingSocieties = existingSocietiesSnap.empty ? SEED_SOCIETIES : [];
    const missingResources = existingResourcesSnap.empty ? SEED_RESOURCES : [];

    if (missingSocieties.length > 0 || missingResources.length > 0) {
      const lifeBatch = writeBatch(db);
      for (const s of missingSocieties) {
        lifeBatch.set(doc(db, 'societies', s.id), { ...s, createdAt: serverTimestamp() });
      }
      for (const r of missingResources) {
        lifeBatch.set(doc(db, 'resources', r.id), { ...r, createdAt: serverTimestamp() });
      }
      await lifeBatch.commit();
    }

    if (onlyWhenSparse && existingEventsSnap.size >= 3 && !existingNoticesSnap.empty) {
      return missingSocieties.length > 0 || missingResources.length > 0;
    }

    const existingEventIds = new Set(existingEventsSnap.docs.map((d) => d.id));
    const existingNoticeIds = new Set(existingNoticesSnap.docs.map((d) => d.id));
    const existingFeedbackIds = new Set(existingFeedbackSnap.docs.map((d) => d.id));

    const missingEvents = SEED_EVENTS.filter((ev) => !existingEventIds.has(ev.id));
    const missingNotices = SEED_NOTICES.filter((n) => !existingNoticeIds.has(n.id));
    const missingFeedback = SEED_FEEDBACK.filter((fb) => !existingFeedbackIds.has(fb.id));

    if (missingEvents.length === 0 && missingNotices.length === 0 && missingFeedback.length === 0) {
      return missingSocieties.length > 0 || missingResources.length > 0;
    }

    if (missingEvents.length > 0 || missingNotices.length > 0) {
      const eventsAndNoticesBatch = writeBatch(db);
      for (const ev of missingEvents) {
        eventsAndNoticesBatch.set(doc(db, 'events', ev.id), {
          ...ev,
          registered_count: 0,
          createdAt: serverTimestamp(),
        });
      }
      for (const n of missingNotices) {
        eventsAndNoticesBatch.set(doc(db, 'notices', n.id), {
          ...n,
          createdAt: serverTimestamp(),
        });
      }
      await eventsAndNoticesBatch.commit();
    }

    if (missingFeedback.length > 0) {
      const feedbackBatch = writeBatch(db);
      for (const fb of missingFeedback) {
        feedbackBatch.set(doc(db, 'feedback', fb.id), {
          ...fb,
          createdAt: serverTimestamp(),
        });
      }
      await feedbackBatch.commit();
    }

    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'events');
  }
}

export async function seedInitialCampusDataIfEmpty(): Promise<boolean> {
  return seedSampleCampusData(true);
}

export async function fetchEvents(currentUserId: string | null): Promise<CampusEvent[]> {
  let rawEvents: RawEventDoc[] = [];
  let allFeedback: EventFeedbackItem[] = [];
  let userRegs: StudentRegistration[] = [];

  try {
    const evSnap = await getDocs(
      query(collection(db, 'events'), orderBy('event_date', 'asc'), limit(500))
    );
    rawEvents = evSnap.docs.map((d) => d.data() as RawEventDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'events');
  }

  try {
    const fbSnap = await getDocs(query(collection(db, 'feedback'), limit(500)));
    allFeedback = fbSnap.docs.map((d) => d.data() as EventFeedbackItem);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'feedback');
  }

  if (currentUserId) {
    try {
      const regSnap = await getDocs(
        query(collection(db, 'registrations'), where('user_id', '==', currentUserId))
      );
      userRegs = regSnap.docs.map((d) => d.data() as StudentRegistration);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'registrations');
    }
  }

  return rawEvents.map((ev) => {
    const userReg = userRegs.find((r) => r.event_id === ev.id && r.status !== 'cancelled');
    const eventFeedback = allFeedback.filter((f) => f.event_id === ev.id);
    const avgRating =
      eventFeedback.length > 0
        ? Number(
            (
              eventFeedback.reduce((sum, item) => sum + item.rating, 0) / eventFeedback.length
            ).toFixed(1)
          )
        : null;

    return {
      ...ev,
      registered_count: Number(ev.registered_count || 0),
      is_registered: Boolean(userReg),
      user_registration_status: userReg ? userReg.status : null,
      avg_rating: avgRating,
      feedback_count: eventFeedback.length,
    };
  });
}

export async function fetchEventDetail(
  eventId: string,
  currentUserId: string | null
): Promise<{ event: CampusEvent; feedback: EventFeedbackItem[] }> {
  let rawEv: RawEventDoc | null = null;
  try {
    const evSnap = await getDoc(doc(db, 'events', eventId));
    if (!evSnap.exists()) {
      throw new Error('Event not found.');
    }
    rawEv = evSnap.data() as RawEventDoc;
  } catch (err) {
    if (err instanceof Error && err.message === 'Event not found.') throw err;
    handleFirestoreError(err, OperationType.GET, `events/${eventId}`);
  }

  let eventFeedback: EventFeedbackItem[] = [];
  try {
    const fbSnap = await getDocs(
      query(collection(db, 'feedback'), where('event_id', '==', eventId))
    );
    eventFeedback = fbSnap.docs
      .map((d) => d.data() as EventFeedbackItem)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'feedback');
  }

  let userReg: StudentRegistration | undefined;
  if (currentUserId) {
    try {
      const regSnap = await getDoc(doc(db, 'registrations', `${eventId}__${currentUserId}`));
      if (regSnap.exists()) {
        const regData = regSnap.data() as StudentRegistration;
        if (regData.status !== 'cancelled') userReg = regData;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `registrations/${eventId}__${currentUserId}`);
    }
  }

  const avgRating =
    eventFeedback.length > 0
      ? Number(
          (
            eventFeedback.reduce((sum, item) => sum + item.rating, 0) / eventFeedback.length
          ).toFixed(1)
        )
      : null;

  return {
    event: {
      ...rawEv,
      registered_count: Number(rawEv.registered_count || 0),
      is_registered: Boolean(userReg),
      user_registration_status: userReg ? userReg.status : null,
      avg_rating: avgRating,
      feedback_count: eventFeedback.length,
    },
    feedback: eventFeedback,
  };
}

export async function createRegistration(
  userId: string,
  payload: {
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
  }
): Promise<void> {
  const regId = `${payload.event_id}__${userId}`;
  const eventRef = doc(db, 'events', payload.event_id);
  const regRef = doc(db, 'registrations', regId);

  let ev: RawEventDoc | null = null;
  try {
    const evSnap = await getDoc(eventRef);
    if (!evSnap.exists()) throw new Error('Event not found.');
    ev = evSnap.data() as RawEventDoc;
  } catch (err) {
    if (err instanceof Error && err.message === 'Event not found.') throw err;
    handleFirestoreError(err, OperationType.GET, `events/${payload.event_id}`);
  }

  const today = todayYmd();
  if (ev.event_date < today) throw new Error('This event has already ended.');
  if (ev.deadline < today) throw new Error('Registration for this event is closed.');
  if (Number(ev.registered_count || 0) >= ev.participant_limit) {
    throw new Error('Sorry, this event is full.');
  }

  let isReRegistration = false;
  try {
    const existingReg = await getDoc(regRef);
    if (existingReg.exists()) {
      if (existingReg.data().status !== 'cancelled') {
        throw new Error('You are already registered for this event.');
      }
      isReRegistration = true;
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('already registered')) throw err;
    handleFirestoreError(err, OperationType.GET, `registrations/${regId}`);
  }

  const cleanDept = payload.department.trim().slice(0, 60);
  const isSports = isSportsEventCategory(ev.category);
  const safeRole: ParticipantRole = isSports
    ? payload.participant_role === 'Supporter'
      ? 'Supporter'
      : 'Player'
    : 'Participant';

  const cleanCustomFields: Record<string, string> = {};
  if (payload.custom_fields && typeof payload.custom_fields === 'object') {
    for (const [k, v] of Object.entries(payload.custom_fields)) {
      const cleanKey = k.trim().slice(0, 60);
      const cleanVal = String(v ?? '').trim().slice(0, 300);
      if (cleanKey && cleanVal) {
        cleanCustomFields[cleanKey] = cleanVal;
      }
      if (Object.keys(cleanCustomFields).length >= 20) break;
    }
  }

  try {
    const batch = writeBatch(db);
    if (isReRegistration) {
      batch.update(regRef, {
        first_name: payload.first_name.trim().slice(0, 50),
        last_name: payload.last_name.trim().slice(0, 50),
        email: payload.email.trim().slice(0, 190),
        phone: payload.phone.trim().slice(0, 20),
        department: cleanDept,
        roll_number: payload.roll_number.trim().slice(0, 30),
        semester: Number(payload.semester),
        participant_role: safeRole,
        notes: payload.notes.trim().slice(0, 255),
        custom_fields: cleanCustomFields,
        status: 'confirmed',
      });
    } else {
      batch.set(regRef, {
        id: regId,
        user_id: userId,
        event_id: payload.event_id,
        first_name: payload.first_name.trim().slice(0, 50),
        last_name: payload.last_name.trim().slice(0, 50),
        email: payload.email.trim().slice(0, 190),
        phone: payload.phone.trim().slice(0, 20),
        department: cleanDept,
        roll_number: payload.roll_number.trim().slice(0, 30),
        semester: Number(payload.semester),
        participant_role: safeRole,
        notes: payload.notes.trim().slice(0, 255),
        custom_fields: cleanCustomFields,
        status: 'confirmed',
        registration_date: new Date().toISOString(),
        createdAt: serverTimestamp(),
      });
    }
    batch.update(eventRef, {
      registered_count: increment(1),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `registrations/${regId}`);
  }
}

export async function fetchMyRegistrations(userId: string): Promise<StudentRegistration[]> {
  let regs: StudentRegistration[] = [];
  let events: RawEventDoc[] = [];
  let feedback: EventFeedbackItem[] = [];

  try {
    const regSnap = await getDocs(
      query(collection(db, 'registrations'), where('user_id', '==', userId))
    );
    regs = regSnap.docs.map((d) => d.data() as StudentRegistration);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'registrations');
  }

  try {
    const evSnap = await getDocs(query(collection(db, 'events'), limit(500)));
    events = evSnap.docs.map((d) => d.data() as RawEventDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'events');
  }

  try {
    const fbSnap = await getDocs(
      query(collection(db, 'feedback'), where('user_id', '==', userId))
    );
    feedback = fbSnap.docs.map((d) => d.data() as EventFeedbackItem);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'feedback');
  }

  return regs
    .map((reg) => {
      const ev = events.find((e) => e.id === reg.event_id);
      if (!ev) return null;
      const fb = feedback.find((f) => f.event_id === reg.event_id && f.user_id === userId);
      return {
        ...reg,
        event: {
          id: ev.id,
          title: ev.title,
          category: ev.category,
          event_date: ev.event_date,
          event_time: ev.event_time,
          venue: ev.venue,
          deadline: ev.deadline,
          image: ev.image,
        },
        my_feedback: fb
          ? { rating: fb.rating, comments: fb.comments, created_at: fb.created_at }
          : null,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => a.event.event_date.localeCompare(b.event.event_date));
}

export async function requestCancellation(regId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'registrations', regId), {
      status: 'cancel_requested',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `registrations/${regId}`);
  }
}

export async function submitFeedback(
  userId: string,
  userName: string,
  eventId: string,
  rating: number,
  comments: string
): Promise<void> {
  const fbId = `${eventId}__${userId}`;
  try {
    await setDoc(doc(db, 'feedback', fbId), {
      id: fbId,
      user_id: userId,
      user_name: userName.trim().slice(0, 100),
      event_id: eventId,
      rating: Number(rating),
      comments: comments.trim().slice(0, 1000),
      created_at: new Date().toISOString(),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `feedback/${fbId}`);
  }
}

export async function fetchNotices(): Promise<CampusNotice[]> {
  try {
    const snap = await getDocs(query(collection(db, 'notices'), limit(500)));
    return snap.docs
      .map((d) => d.data() as CampusNotice)
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.date.localeCompare(a.date);
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'notices');
  }
}

export async function sendContactMessage(
  senderUid: string,
  payload: { name: string; email: string; subject: string; message: string }
): Promise<void> {
  const msgId = `msg_${crypto.randomUUID().replace(/-/g, '')}`;
  try {
    await setDoc(doc(db, 'messages', msgId), {
      id: msgId,
      sender_uid: senderUid,
      name: payload.name.trim().slice(0, 80),
      email: payload.email.trim().slice(0, 190),
      subject: (payload.subject.trim() || 'General Campus Inquiry').slice(0, 160),
      message: payload.message.trim().slice(0, 2000),
      status: 'unread',
      created_at: new Date().toISOString(),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `messages/${msgId}`);
  }
}

// --- ADMIN OPERATIONS ---

export async function fetchAllUsers(): Promise<ManagedUser[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(500)));
    const statusPriority: Record<UserAccessStatus, number> = {
      pending: 0,
      blocked: 1,
      approved: 2,
    };

    return snap.docs
      .map((d) => {
        const raw = d.data() as Partial<ManagedUser> & { uid?: string };
        return {
          uid: raw.uid || d.id,
          name: raw.name || 'Campus Member',
          email: raw.email || '',
          phoneNumber: raw.phoneNumber || '',
          department: raw.department || '',
          providerId: raw.providerId || 'password',
          role: raw.role === 'admin' ? ('admin' as UserRole) : ('student' as UserRole),
          accessStatus:
            raw.accessStatus === 'pending' ||
            raw.accessStatus === 'approved' ||
            raw.accessStatus === 'blocked'
              ? raw.accessStatus
              : ('approved' as UserAccessStatus),
          lastLoginAt: raw.lastLoginAt || '',
          createdAt: raw.createdAt,
        };
      })
      .sort((a, b) => {
        const diff = statusPriority[a.accessStatus] - statusPriority[b.accessStatus];
        if (diff !== 0) return diff;
        return (b.lastLoginAt || '').localeCompare(a.lastLoginAt || '');
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function updateUserAccessStatus(
  targetUser: ManagedUser,
  accessStatus: UserAccessStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUser.uid), {
      accessStatus,
      phoneNumber: targetUser.phoneNumber || '',
      providerId: targetUser.providerId || 'password',
      lastLoginAt: targetUser.lastLoginAt || new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

export async function deleteUserRecord(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}

export async function fetchAdminOverview(events: CampusEvent[]): Promise<AdminOverviewData> {
  let registrations: StudentRegistration[] = [];
  let feedback: EventFeedbackItem[] = [];
  let messages: ContactMessage[] = [];
  let users: ManagedUser[] = [];

  try {
    const regSnap = await getDocs(collection(db, 'registrations'));
    registrations = regSnap.docs.map((d) => d.data() as StudentRegistration);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'registrations');
  }

  try {
    const fbSnap = await getDocs(collection(db, 'feedback'));
    feedback = fbSnap.docs.map((d) => d.data() as EventFeedbackItem);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'feedback');
  }

  try {
    const msgSnap = await getDocs(collection(db, 'messages'));
    messages = msgSnap.docs.map((d) => d.data() as ContactMessage);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'messages');
  }

  users = await fetchAllUsers();

  const today = todayYmd();
  const activeRegs = registrations.filter((r) => r.status !== 'cancelled');
  const pendingCancellations = registrations.filter((r) => r.status === 'cancel_requested');
  const eventMap = new Map(events.map((e) => [e.id, e]));

  const sportsActiveRegs = activeRegs.filter((r) =>
    isSportsEventCategory(eventMap.get(r.event_id)?.category)
  );
  const playerCount = sportsActiveRegs.filter(
    (r) => (r.participant_role || 'Player') === 'Player'
  ).length;
  const supporterCount = sportsActiveRegs.filter((r) => r.participant_role === 'Supporter').length;
  const avgRating =
    feedback.length > 0
      ? Number((feedback.reduce((s, f) => s + f.rating, 0) / feedback.length).toFixed(1))
      : null;

  const enrichedRegs = registrations
    .map((r) => {
      const ev = eventMap.get(r.event_id);
      const isSports = isSportsEventCategory(ev?.category);
      const resolvedRole: ParticipantRole = isSports
        ? r.participant_role === 'Supporter'
          ? 'Supporter'
          : 'Player'
        : 'Participant';
      return {
        ...r,
        participant_role: resolvedRole,
        event_title: ev ? ev.title : 'Removed Event',
        event_date: ev ? ev.event_date : '',
        event_category: ev ? ev.category : 'General',
      };
    })
    .sort((a, b) => b.registration_date.localeCompare(a.registration_date));

  const enrichedFeedback = feedback
    .map((f) => {
      const ev = eventMap.get(f.event_id);
      return {
        ...f,
        event_title: ev ? ev.title : 'Removed Event',
      };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const sortedMessages = [...messages].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return {
    metrics: {
      totalEvents: events.length,
      upcomingEvents: events.filter((e) => e.event_date >= today).length,
      activeRegistrations: activeRegs.length,
      pendingCancellations: pendingCancellations.length,
      playerCount,
      supporterCount,
      totalFeedback: feedback.length,
      avgRating,
      unreadMessages: messages.filter((m) => m.status === 'unread').length,
      totalUsers: users.length,
      pendingUsers: users.filter((u) => u.accessStatus === 'pending').length,
      blockedUsers: users.filter((u) => u.accessStatus === 'blocked').length,
    },
    registrations: enrichedRegs,
    feedback: enrichedFeedback,
    messages: sortedMessages,
    users,
  };
}

export async function saveAdminEvent(
  eventId: string | null,
  payload: {
    title: string;
    category: EventCategory;
    event_date: string;
    event_time: string;
    venue: string;
    description: string;
    deadline: string;
    participant_limit: number;
    image: string;
  }
): Promise<string> {
  const safeTime = payload.event_time.trim().slice(0, 5);
  const safeLimit = Math.max(1, Math.min(2000, Math.round(Number(payload.participant_limit) || 50)));
  const cleanCategory = payload.category.trim().slice(0, 60) || 'Academic';
  const cleanTitle = payload.title.trim().slice(0, 140);
  const resolvedImg =
    payload.image.trim().slice(0, 500) ||
    resolveEventFallbackImage(cleanCategory, cleanTitle, eventId || undefined);

  if (eventId) {
    try {
      await updateDoc(doc(db, 'events', eventId), {
        title: cleanTitle,
        category: cleanCategory,
        event_date: payload.event_date,
        event_time: safeTime,
        venue: payload.venue.trim().slice(0, 140),
        description: payload.description.trim().slice(0, 1500),
        deadline: payload.deadline,
        participant_limit: safeLimit,
        image: resolvedImg,
      });
      return 'Event updated.';
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `events/${eventId}`);
    }
  } else {
    const newId = `evt_${crypto.randomUUID().replace(/-/g, '')}`;
    try {
      await setDoc(doc(db, 'events', newId), {
        id: newId,
        title: cleanTitle,
        category: cleanCategory,
        event_date: payload.event_date,
        event_time: safeTime,
        venue: payload.venue.trim().slice(0, 140),
        description: payload.description.trim().slice(0, 1500),
        deadline: payload.deadline,
        participant_limit: safeLimit,
        registered_count: 0,
        image: resolvedImg,
        created_at: new Date().toISOString(),
        createdAt: serverTimestamp(),
      });
      await publishCampusUpdate({
        title: `New Event: ${cleanTitle}`,
        body: `${cleanCategory} · ${payload.event_date} at ${payload.venue.trim()}`,
        type: 'event',
        targetPage: 'events',
      }).catch(() => undefined);
      return 'Event published & notification pushed to signed-in users.';
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `events/${newId}`);
    }
  }
}

export async function deleteAdminEvent(eventId: string): Promise<void> {
  try {
    const [regSnap, fbSnap] = await Promise.all([
      getDocs(query(collection(db, 'registrations'), where('event_id', '==', eventId))),
      getDocs(query(collection(db, 'feedback'), where('event_id', '==', eventId))),
    ]);
    const batch = writeBatch(db);
    batch.delete(doc(db, 'events', eventId));
    regSnap.docs.forEach((d) => batch.delete(d.ref));
    fbSnap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `events/${eventId}`);
  }
}

export async function decideCancellation(
  regId: string,
  eventId: string,
  currentStatus: RegistrationStatus,
  decision: 'approve' | 'reject'
): Promise<string> {
  const nextStatus: RegistrationStatus = decision === 'approve' ? 'cancelled' : 'confirmed';
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'registrations', regId), { status: nextStatus });

    const evSnap = await getDoc(doc(db, 'events', eventId));
    if (evSnap.exists()) {
      const evData = evSnap.data() as RawEventDoc;
      const currentCount = Number(evData.registered_count || 0);
      if (decision === 'approve' && currentStatus !== 'cancelled') {
        batch.update(doc(db, 'events', eventId), {
          registered_count: Math.max(0, currentCount - 1),
        });
      } else if (decision === 'reject' && currentStatus === 'cancelled') {
        batch.update(doc(db, 'events', eventId), {
          registered_count: Math.min(evData.participant_limit, currentCount + 1),
        });
      }
    }

    await batch.commit();
    return decision === 'approve'
      ? 'Cancellation approved. Seat has been released.'
      : 'Cancellation declined. Registration remains confirmed.';
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `registrations/${regId}`);
  }
}

export async function cancelAdminRegistration(
  regId: string,
  eventId: string,
  currentStatus: RegistrationStatus
): Promise<string> {
  if (currentStatus === 'cancelled') {
    return 'This registration is already cancelled.';
  }
  await decideCancellation(regId, eventId, currentStatus, 'approve');
  return 'Student seat cancelled and capacity released.';
}

export async function restoreAdminRegistration(
  regId: string,
  eventId: string,
  currentStatus: RegistrationStatus
): Promise<string> {
  if (currentStatus === 'confirmed') {
    return 'Registration is already confirmed.';
  }
  if (currentStatus === 'cancelled') {
    const evSnap = await getDoc(doc(db, 'events', eventId));
    if (evSnap.exists()) {
      const evData = evSnap.data() as RawEventDoc;
      if (Number(evData.registered_count || 0) >= Number(evData.participant_limit || 0)) {
        throw new Error('Cannot restore seat because this event is already at full capacity.');
      }
    }
  }
  await decideCancellation(regId, eventId, currentStatus, 'reject');
  return 'Student seat restored and pass confirmed.';
}

export async function deleteAdminFeedback(feedbackId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'feedback', feedbackId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `feedback/${feedbackId}`);
  }
}

export async function updateAdminRegistrationRole(
  regId: string,
  participantRole: ParticipantRole
): Promise<void> {
  try {
    await updateDoc(doc(db, 'registrations', regId), {
      participant_role: participantRole,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `registrations/${regId}`);
  }
}

export async function createAdminNotice(payload: {
  title: string;
  category: string;
  author: string;
  summary: string;
  pinned: boolean;
}): Promise<void> {
  const id = `ntc_${crypto.randomUUID().replace(/-/g, '')}`;
  const cleanTitle = payload.title.trim().slice(0, 140);
  try {
    await setDoc(doc(db, 'notices', id), {
      id,
      title: cleanTitle,
      category: payload.category.trim().slice(0, 60),
      date: todayYmd(),
      summary: payload.summary.trim().slice(0, 1200),
      author: (payload.author.trim() || 'Campus Administration').slice(0, 120),
      pinned: Boolean(payload.pinned),
      createdAt: serverTimestamp(),
    });
    await publishCampusUpdate({
      title: `Notice: ${cleanTitle}`,
      body: payload.summary.trim().slice(0, 180),
      type: 'notice',
      targetPage: 'notices',
    }).catch(() => undefined);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `notices/${id}`);
  }
}

export async function updateAdminNotice(
  id: string,
  payload: {
    title: string;
    category: string;
    author: string;
    summary: string;
    pinned: boolean;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'notices', id), {
      title: payload.title.trim().slice(0, 140),
      category: payload.category.trim().slice(0, 60),
      summary: payload.summary.trim().slice(0, 1200),
      author: (payload.author.trim() || 'Campus Administration').slice(0, 120),
      pinned: Boolean(payload.pinned),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notices/${id}`);
  }
}

export async function deleteAdminNotice(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notices', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `notices/${id}`);
  }
}

export async function updateAdminMessageStatus(
  id: string,
  status: 'unread' | 'resolved'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'messages', id), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `messages/${id}`);
  }
}

export async function deleteAdminMessage(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'messages', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `messages/${id}`);
  }
}

// --- CO-ADMIN ROLE MANAGEMENT (ZERO FIREBASE CONSOLE NEEDED) ---

export async function grantAdminAccess(targetUser: ManagedUser, actorUid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'admins', targetUser.uid), {
      uid: targetUser.uid,
      email: targetUser.email.trim().slice(0, 190),
      name: targetUser.name.trim().slice(0, 100),
      addedBy: actorUid,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', targetUser.uid), {
      role: 'admin',
      accessStatus: 'approved',
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${targetUser.uid}`);
  }
}

export async function revokeAdminAccess(targetUser: ManagedUser): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'admins', targetUser.uid));
    batch.update(doc(db, 'users', targetUser.uid), {
      role: 'student',
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${targetUser.uid}`);
  }
}

// --- REAL-TIME WEBSITE UPDATES & DEVICE NOTIFICATIONS ---

export async function publishCampusUpdate(payload: {
  title: string;
  body: string;
  type: CampusUpdate['type'];
  targetPage: string;
}): Promise<CampusUpdate> {
  const id = `upd_${crypto.randomUUID().replace(/-/g, '')}`;
  const created_at = new Date().toISOString();
  const docData: CampusUpdate = {
    id,
    title: payload.title.trim().slice(0, 140),
    body: payload.body.trim().slice(0, 500),
    type: payload.type,
    targetPage: payload.targetPage.trim().slice(0, 40) || 'events',
    created_at,
  };
  try {
    await setDoc(doc(db, 'updates', id), {
      ...docData,
      createdAt: serverTimestamp(),
    });
    return docData;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `updates/${id}`);
  }
}

export function subscribeCampusUpdates(
  onUpdates: (items: CampusUpdate[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'updates'), orderBy('createdAt', 'desc'), limit(15));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as CampusUpdate);
      onUpdates(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function deleteCampusUpdate(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'updates', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `updates/${id}`);
  }
}

// --- STUDENT SOCIETIES & OFFICIAL RESOURCES (ADMIN-MANAGED) ---

export async function fetchSocieties(): Promise<CampusSociety[]> {
  try {
    const snap = await getDocs(query(collection(db, 'societies'), limit(200)));
    return snap.docs
      .map((d) => d.data() as CampusSociety)
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'societies');
  }
}

export async function saveCampusSociety(
  societyId: string | null,
  payload: Omit<CampusSociety, 'id'>
): Promise<string> {
  const cleanName = payload.name.trim().slice(0, 120);
  if (societyId) {
    try {
      await updateDoc(doc(db, 'societies', societyId), {
        name: cleanName,
        department: payload.department.trim().slice(0, 60),
        advisor: payload.advisor.trim().slice(0, 100),
        president: payload.president.trim().slice(0, 100),
        schedule: payload.schedule.trim().slice(0, 120),
        description: payload.description.trim().slice(0, 800),
      });
      return 'Society updated.';
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `societies/${societyId}`);
    }
  } else {
    const id = `soc_${crypto.randomUUID().replace(/-/g, '')}`;
    try {
      await setDoc(doc(db, 'societies', id), {
        id,
        name: cleanName,
        department: payload.department.trim().slice(0, 60),
        advisor: payload.advisor.trim().slice(0, 100),
        president: payload.president.trim().slice(0, 100),
        schedule: payload.schedule.trim().slice(0, 120),
        description: payload.description.trim().slice(0, 800),
        createdAt: serverTimestamp(),
      });
      await publishCampusUpdate({
        title: `New Campus Society: ${cleanName}`,
        body: `${payload.department.trim()} · Meets ${payload.schedule.trim()}`,
        type: 'society',
        targetPage: 'campus-life',
      }).catch(() => undefined);
      return 'Society published.';
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `societies/${id}`);
    }
  }
}

export async function deleteCampusSociety(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'societies', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `societies/${id}`);
  }
}

export async function fetchResources(): Promise<CampusResource[]> {
  try {
    const snap = await getDocs(query(collection(db, 'resources'), limit(200)));
    return snap.docs
      .map((d) => d.data() as CampusResource)
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'resources');
  }
}

export async function saveCampusResource(
  resourceId: string | null,
  payload: Omit<CampusResource, 'id'>
): Promise<string> {
  const cleanTitle = payload.title.trim().slice(0, 140);
  if (resourceId) {
    try {
      await updateDoc(doc(db, 'resources', resourceId), {
        title: cleanTitle,
        category: payload.category.trim().slice(0, 60),
        description: payload.description.trim().slice(0, 600),
        url: payload.url.trim().slice(0, 500),
        date: payload.date || todayYmd(),
      });
      return 'Resource updated.';
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `resources/${resourceId}`);
    }
  } else {
    const id = `res_${crypto.randomUUID().replace(/-/g, '')}`;
    try {
      await setDoc(doc(db, 'resources', id), {
        id,
        title: cleanTitle,
        category: payload.category.trim().slice(0, 60),
        description: payload.description.trim().slice(0, 600),
        url: payload.url.trim().slice(0, 500),
        date: payload.date || todayYmd(),
        createdAt: serverTimestamp(),
      });
      await publishCampusUpdate({
        title: `New Resource: ${cleanTitle}`,
        body: payload.description.trim().slice(0, 180),
        type: 'resource',
        targetPage: 'campus-life',
      }).catch(() => undefined);
      return 'Resource published.';
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `resources/${id}`);
    }
  }
}

export async function deleteCampusResource(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'resources', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `resources/${id}`);
  }
}
