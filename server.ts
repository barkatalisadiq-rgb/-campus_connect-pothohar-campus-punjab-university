import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { createServer as createViteServer } from 'vite';
import { initializeDatabase } from './db.ts';
import type {
  DatabaseAdapter,
  StoredEvent,
  StoredFeedback,
  StoredMessage,
  StoredNotice,
  StoredRegistration,
  StoredUser,
} from './db.ts';

const PORT = Number(process.env.PORT) || 3000;
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

const VALID_CATEGORIES = [
  'Academic',
  'Technical',
  'Sports',
  'Cultural',
  'Career',
  'Student Activities',
] as const;

interface JwtPayloadUser {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'admin';
}

interface AuthenticatedRequest extends Request {
  user?: JwtPayloadUser;
}

const SEED_EVENTS: StoredEvent[] = [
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
    image: '',
    created_at: '2026-11-25T10:00:00.000Z',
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

const SEED_FEEDBACK: StoredFeedback[] = [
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
    comments: 'Very informative session on legal citation standards; would love printed handouts next term.',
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

const SEED_NOTICES: StoredNotice[] = [
  {
    id: 'ntc_1',
    title: 'Hackathon Team Roster & Lab Access Guidelines',
    category: 'Technical',
    date: '2026-12-01',
    summary:
      'Registered BS IT participants must carry their University ID card to Computing Labs 1 & 2 by 09:00 AM on 18 December. Power strips and local servers will be provided on site.',
    author: 'Department of Information Technology',
    pinned: true,
  },
  {
    id: 'ntc_2',
    title: 'Moot Court Memorial Submission Window',
    category: 'Academic',
    date: '2026-11-29',
    summary:
      'Teams participating in the Pothohar Inter-University Moot Court should submit bound written memorials to the Law Coordinator office three days before oral rounds.',
    author: 'Pothohar Law Society',
    pinned: true,
  },
  {
    id: 'ntc_3',
    title: 'Central Library Extended Evening Reading Hours',
    category: 'Campus Operations',
    date: '2026-11-26',
    summary:
      'In view of upcoming semester assessments and moot preparations, the Pothohar Campus reading room remains open Monday to Friday until 06:30 PM.',
    author: 'Office of Campus Administration',
    pinned: false,
  },
  {
    id: 'ntc_4',
    title: 'Transport Route B Morning Departure Revision',
    category: 'Campus Operations',
    date: '2026-11-24',
    summary:
      'Rawalpindi–Gujar Khan shuttle Route B now departs Saddar Terminal at 07:15 AM sharp to align with 08:30 AM morning lectures.',
    author: 'Transport Committee',
    pinned: false,
  },
];

const asyncHandler =
  (fn: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>) =>
  (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch((err) => {
      console.error('API request error:', (err as Error).message);
      if (!res.headersSent) {
        res.status(500).json({ message: 'Internal server error. Please try again.' });
      }
    });
  };

function todayYmd(): string {
  return new Date().toISOString().slice(0, 10);
}

function isStrongPassword(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Z]/.test(password)) return 'Password must include at least one uppercase letter (A-Z).';
  if (!/[a-z]/.test(password)) return 'Password must include at least one lowercase letter (a-z).';
  if (!/[0-9]/.test(password)) return 'Password must include at least one number (0-9).';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must include at least one special character (@#$!).';
  return null;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function sanitizeImageUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (trimmed === '') return '';
  if (trimmed.startsWith('/src/assets/images/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return '';
  }
  return '';
}

function extractUserFromHeader(req: Request): JwtPayloadUser | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayloadUser;
    if (!decoded || typeof decoded.id !== 'string' || typeof decoded.role !== 'string') {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function authenticateToken(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const user = extractUserFromHeader(req);
  if (!user) {
    res.status(401).json({ message: 'Please log in to continue.' });
    return;
  }
  req.user = user;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const user = extractUserFromHeader(req);
  if (!user) {
    res.status(401).json({ message: 'Please log in as an administrator.' });
    return;
  }
  if (user.role !== 'admin') {
    res.status(403).json({ message: 'Administrator permissions required.' });
    return;
  }
  req.user = user;
  next();
}

function signUserToken(user: JwtPayloadUser): string {
  return jwt.sign(
    { id: user.id, name: user.name, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

async function enrichEvents(
  db: DatabaseAdapter,
  events: StoredEvent[],
  currentUserId: string | null
) {
  const [registrations, feedback] = await Promise.all([
    db.listAllRegistrations(),
    db.listAllFeedback(),
  ]);

  return events.map((event) => {
    const activeRegs = registrations.filter(
      (r) => r.event_id === event.id && r.status !== 'cancelled'
    );
    const userReg = currentUserId
      ? registrations.find(
          (r) => r.event_id === event.id && r.user_id === currentUserId && r.status !== 'cancelled'
        )
      : undefined;
    const eventFeedback = feedback.filter((f) => f.event_id === event.id);
    const avgRating =
      eventFeedback.length > 0
        ? Number(
            (
              eventFeedback.reduce((sum, item) => sum + item.rating, 0) / eventFeedback.length
            ).toFixed(1)
          )
        : null;

    return {
      ...event,
      registered_count: activeRegs.length,
      is_registered: Boolean(userReg),
      user_registration_status: userReg ? userReg.status : null,
      avg_rating: avgRating,
      feedback_count: eventFeedback.length,
    };
  });
}

async function startServer(): Promise<void> {
  const db = await initializeDatabase({
    events: SEED_EVENTS,
    feedback: SEED_FEEDBACK,
    notices: SEED_NOTICES,
  });

  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // --- AUTH ROUTES ---
  app.get(
    '/api/auth/admin-status',
    asyncHandler(async (_req, res) => {
      const adminExists = await db.hasAdminUser();
      const passcodeConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
      res.json({ adminExists, passcodeConfigured });
    })
  );

  app.post(
    '/api/auth/bootstrap-admin',
    asyncHandler(async (req, res) => {
      const passcodeConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
      if (passcodeConfigured) {
        res.status(409).json({
          message:
            'Admin access is configured via server passcode. Please sign in with the passcode.',
        });
        return;
      }

      if (await db.hasAdminUser()) {
        res.status(409).json({
          message: 'An administrator account has already been claimed. Please sign in normally.',
        });
        return;
      }

      const { name, email, password, confirm } = req.body ?? {};
      if (
        typeof name !== 'string' ||
        typeof email !== 'string' ||
        typeof password !== 'string' ||
        typeof confirm !== 'string'
      ) {
        res.status(400).json({ message: 'All fields are required.' });
        return;
      }

      const cleanName = name.trim();
      const cleanEmail = email.trim().toLowerCase();

      if (cleanName.length < 2 || cleanName.length > 80) {
        res.status(400).json({ message: 'Name must be between 2 and 80 characters.' });
        return;
      }
      if (!isValidEmail(cleanEmail)) {
        res.status(400).json({ message: 'Please enter a valid email address.' });
        return;
      }
      const passwordProblem = isStrongPassword(password);
      if (passwordProblem) {
        res.status(400).json({ message: passwordProblem });
        return;
      }
      if (password !== confirm) {
        res.status(400).json({ message: 'Passwords do not match.' });
        return;
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const adminUser: StoredUser = {
        id: `usr_${crypto.randomUUID()}`,
        name: cleanName,
        email: cleanEmail,
        password: hashedPassword,
        role: 'admin',
        created_at: new Date().toISOString(),
      };

      const outcome = await db.claimBootstrapAdmin(adminUser);
      if (outcome === 'admin_exists') {
        res.status(409).json({
          message: 'An administrator account has already been claimed. Please sign in normally.',
        });
        return;
      }
      if (outcome === 'email_exists') {
        res.status(400).json({ message: 'An account with this email already exists.' });
        return;
      }

      const payload: JwtPayloadUser = {
        id: adminUser.id,
        name: adminUser.name,
        email: adminUser.email,
        role: 'admin',
      };
      const token = signUserToken(payload);
      res.status(201).json({
        message: 'Administrator account claimed and activated.',
        token,
        user: payload,
      });
    })
  );

  app.post('/api/auth/admin-passcode', (req: Request, res: Response) => {
    const configuredPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (!configuredPasscode) {
      res.status(404).json({ message: 'Passcode login is not configured.' });
      return;
    }
    const { passcode } = req.body ?? {};
    if (typeof passcode !== 'string' || passcode.length === 0) {
      res.status(400).json({ message: 'Please enter the administrator passcode.' });
      return;
    }

    const expectedHash = crypto.createHash('sha256').update(configuredPasscode).digest();
    const providedHash = crypto.createHash('sha256').update(passcode).digest();
    if (!crypto.timingSafeEqual(expectedHash, providedHash)) {
      res.status(401).json({ message: 'Invalid administrator passcode.' });
      return;
    }

    const payload: JwtPayloadUser = {
      id: 'env_admin',
      name: 'Campus Administrator',
      email: 'admin@pothohar.pu.edu.pk',
      role: 'admin',
    };
    const token = signUserToken(payload);
    res.json({ message: 'Administrator verified.', token, user: payload });
  });

  app.post(
    '/api/auth/signup',
    asyncHandler(async (req, res) => {
      const { name, email, password, confirm } = req.body ?? {};
      if (
        typeof name !== 'string' ||
        typeof email !== 'string' ||
        typeof password !== 'string' ||
        typeof confirm !== 'string'
      ) {
        res.status(400).json({ message: 'All fields are required.' });
        return;
      }

      const cleanName = name.trim();
      const cleanEmail = email.trim().toLowerCase();

      if (cleanName.length < 2 || cleanName.length > 80) {
        res.status(400).json({ message: 'Name must be between 2 and 80 characters.' });
        return;
      }
      if (!isValidEmail(cleanEmail)) {
        res.status(400).json({ message: 'Please enter a valid email address.' });
        return;
      }
      const passwordProblem = isStrongPassword(password);
      if (passwordProblem) {
        res.status(400).json({ message: passwordProblem });
        return;
      }
      if (password !== confirm) {
        res.status(400).json({ message: 'Passwords do not match.' });
        return;
      }

      const existing = await db.findUserByEmail(cleanEmail);
      if (existing) {
        res.status(400).json({ message: 'An account with this email already exists.' });
        return;
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const newUser: StoredUser = {
        id: `usr_${crypto.randomUUID()}`,
        name: cleanName,
        email: cleanEmail,
        password: hashedPassword,
        role: 'student',
        created_at: new Date().toISOString(),
      };

      await db.insertUser(newUser);

      const payload: JwtPayloadUser = {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: 'student',
      };
      const token = signUserToken(payload);
      res
        .status(201)
        .json({ message: 'Account created! Welcome to Campus Connect.', token, user: payload });
    })
  );

  app.post(
    '/api/auth/login',
    asyncHandler(async (req, res) => {
      const { email, password } = req.body ?? {};
      if (typeof email !== 'string' || typeof password !== 'string') {
        res.status(400).json({ message: 'Please enter your email and password.' });
        return;
      }
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password) {
        res.status(400).json({ message: 'Please enter your email and password.' });
        return;
      }

      const user = await db.findUserByEmail(cleanEmail);
      if (!user || !(await bcrypt.compare(password, user.password))) {
        res.status(401).json({ message: 'Incorrect email or password.' });
        return;
      }

      const payload: JwtPayloadUser = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      };
      const token = signUserToken(payload);
      res.json({ message: 'Login successful.', token, user: payload });
    })
  );

  app.get('/api/auth/me', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.user });
  });

  // --- PUBLIC EVENTS ROUTES ---
  app.get(
    '/api/events',
    asyncHandler(async (req, res) => {
      const currentUser = extractUserFromHeader(req);
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';

      const events = await db.listEvents(search, category);
      res.json(await enrichEvents(db, events, currentUser?.id ?? null));
    })
  );

  app.get(
    '/api/events/:id',
    asyncHandler(async (req, res) => {
      const currentUser = extractUserFromHeader(req);
      const eventId = String(req.params.id);
      const event = await db.findEventById(eventId);
      if (!event) {
        res.status(404).json({ message: 'Event not found.' });
        return;
      }
      const [enriched] = await enrichEvents(db, [event], currentUser?.id ?? null);
      const feedback = await db.listFeedbackByEvent(event.id);
      res.json({ event: enriched, feedback });
    })
  );

  // --- STUDENT REGISTRATIONS & FEEDBACK ---
  app.post(
    '/api/registrations',
    authenticateToken,
    asyncHandler(async (req, res) => {
      const userId = req.user!.id;
      const {
        event_id,
        first_name,
        last_name,
        email,
        phone,
        department,
        roll_number,
        semester,
        notes,
      } = req.body ?? {};

      if (typeof event_id !== 'string' || !event_id.trim()) {
        res.status(400).json({ message: 'Event selection is required.' });
        return;
      }

      const event = await db.findEventById(event_id);
      const today = todayYmd();

      if (!event) {
        res.status(404).json({ message: 'Event not found.' });
        return;
      }
      if (event.event_date < today) {
        res.status(400).json({ message: 'This event has already ended.' });
        return;
      }
      if (event.deadline < today) {
        res.status(400).json({ message: 'Registration for this event is closed.' });
        return;
      }

      const eventRegs = await db.listRegistrationsByEvent(event_id);
      const activeEventRegs = eventRegs.filter((r) => r.status !== 'cancelled');

      if (activeEventRegs.length >= event.participant_limit) {
        res.status(400).json({ message: 'Sorry, this event is full.' });
        return;
      }

      if (activeEventRegs.some((r) => r.user_id === userId)) {
        res.status(400).json({ message: 'You are already registered for this event.' });
        return;
      }

      const firstName = typeof first_name === 'string' ? first_name.trim() : '';
      const lastName = typeof last_name === 'string' ? last_name.trim() : '';
      const emailClean = typeof email === 'string' ? email.trim() : '';
      const phoneRaw = typeof phone === 'string' ? phone.trim() : '';
      const phoneClean = phoneRaw.replace(/[\s-]/g, '');
      const dept = typeof department === 'string' ? department.trim() : '';
      const rollNum = typeof roll_number === 'string' ? roll_number.trim() : '';
      const semesterNum = Number(semester);
      const notesClean = typeof notes === 'string' ? notes.trim() : '';

      if (firstName.length < 2 || firstName.length > 50) {
        res.status(400).json({ message: 'First name must be between 2 and 50 characters.' });
        return;
      }
      if (lastName.length < 2 || lastName.length > 50) {
        res.status(400).json({ message: 'Last name must be between 2 and 50 characters.' });
        return;
      }
      if (emailClean !== '' && !isValidEmail(emailClean)) {
        res.status(400).json({ message: 'Please enter a valid email address, or leave it empty.' });
        return;
      }
      if (!/^(\+92|0)3[0-9]{9}$/.test(phoneClean)) {
        res
          .status(400)
          .json({ message: 'Please enter a valid mobile number, for example 03001234567.' });
        return;
      }
      if (dept !== 'IT' && dept !== 'Law') {
        res.status(400).json({ message: 'Please select your department (IT or Law).' });
        return;
      }
      if (!/^[A-Za-z0-9\-\/]{3,30}$/.test(rollNum)) {
        res
          .status(400)
          .json({ message: 'Please enter a valid roll number (3–30 letters, numbers, - or /).' });
        return;
      }
      if (!Number.isInteger(semesterNum) || semesterNum < 1 || semesterNum > 8) {
        res.status(400).json({ message: 'Please select your semester (1–8).' });
        return;
      }
      if (notesClean.length > 255) {
        res.status(400).json({ message: 'Notes must be 255 characters or fewer.' });
        return;
      }

      if (
        activeEventRegs.some((r) => r.roll_number.toLowerCase() === rollNum.toLowerCase())
      ) {
        res
          .status(400)
          .json({ message: 'This roll number is already registered for this event.' });
        return;
      }

      const newReg: StoredRegistration = {
        id: `reg_${crypto.randomUUID()}`,
        user_id: userId,
        event_id,
        first_name: firstName,
        last_name: lastName,
        email: emailClean,
        phone: phoneClean,
        department: dept,
        roll_number: rollNum,
        semester: semesterNum,
        notes: notesClean,
        status: 'confirmed',
        registration_date: new Date().toISOString(),
      };

      await db.insertRegistration(newReg);

      res.status(201).json({ message: 'Registration successful!', registration: newReg });
    })
  );

  app.get(
    '/api/my-registrations',
    authenticateToken,
    asyncHandler(async (req, res) => {
      const userId = req.user!.id;
      const [registrations, events, feedback] = await Promise.all([
        db.listRegistrationsByUser(userId),
        db.listEvents(),
        db.listFeedbackByUser(userId),
      ]);

      const items = registrations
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

      res.json(items);
    })
  );

  app.post(
    '/api/registrations/:id/cancel-request',
    authenticateToken,
    asyncHandler(async (req, res) => {
      const userId = req.user!.id;
      const regId = String(req.params.id);
      const reg = await db.findRegistrationByIdAndUser(regId, userId);

      if (!reg) {
        res.status(404).json({ message: 'Registration not found.' });
        return;
      }

      const ev = await db.findEventById(reg.event_id);
      if (!ev) {
        res.status(404).json({ message: 'Associated event not found.' });
        return;
      }

      if (ev.event_date < todayYmd()) {
        res.status(400).json({ message: 'You cannot cancel after the event has ended.' });
        return;
      }

      if (reg.status === 'cancel_requested') {
        res
          .status(400)
          .json({ message: 'A cancellation request is already waiting for the admin.' });
        return;
      }
      if (reg.status === 'cancelled') {
        res.status(400).json({ message: 'This registration is already cancelled.' });
        return;
      }

      const updated = await db.updateRegistrationStatus(reg.id, 'cancel_requested');

      res.json({
        message: 'Cancellation request sent. The admin will review it.',
        registration: updated ?? { ...reg, status: 'cancel_requested' },
      });
    })
  );

  app.post(
    '/api/feedback',
    authenticateToken,
    asyncHandler(async (req, res) => {
      const user = req.user!;
      const { event_id, rating, comments } = req.body ?? {};
      const ratingNum = Number(rating);
      const commentsClean = typeof comments === 'string' ? comments.trim() : '';

      if (typeof event_id !== 'string' || !event_id.trim()) {
        res.status(400).json({ message: 'Event ID is required.' });
        return;
      }

      const userRegs = await db.listRegistrationsByUser(user.id);
      const reg = userRegs.find((r) => r.event_id === event_id && r.status !== 'cancelled');
      if (!reg) {
        res.status(403).json({ message: 'You can only review events you registered for.' });
        return;
      }

      const ev = await db.findEventById(event_id);
      if (!ev) {
        res.status(404).json({ message: 'Event not found.' });
        return;
      }

      if (ev.event_date >= todayYmd()) {
        res.status(400).json({ message: 'You can send feedback after the event has ended.' });
        return;
      }

      if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
        res.status(400).json({ message: 'Please choose a rating from 1 to 5.' });
        return;
      }

      if (commentsClean.length > 1000) {
        res.status(400).json({ message: 'Comments are too long (maximum 1000 characters).' });
        return;
      }

      if (await db.hasFeedbackByUserForEvent(user.id, event_id)) {
        res.status(400).json({ message: 'You have already sent feedback for this event.' });
        return;
      }

      const newFeedback: StoredFeedback = {
        id: `fb_${crypto.randomUUID()}`,
        user_id: user.id,
        user_name: user.name,
        event_id,
        rating: ratingNum,
        comments: commentsClean,
        created_at: new Date().toISOString(),
      };
      await db.insertFeedback(newFeedback);

      res.status(201).json({ message: 'Thank you for your feedback!', feedback: newFeedback });
    })
  );

  // --- NOTICES & CONTACT ---
  app.get(
    '/api/notices',
    asyncHandler(async (_req, res) => {
      const notices = await db.listNotices();
      res.json(notices);
    })
  );

  app.post(
    '/api/contact',
    asyncHandler(async (req, res) => {
      const { name, email, subject, message } = req.body ?? {};
      if (
        typeof name !== 'string' ||
        typeof email !== 'string' ||
        typeof message !== 'string'
      ) {
        res.status(400).json({ message: 'Name, email, and message are required.' });
        return;
      }
      const cleanName = name.trim();
      const cleanEmail = email.trim();
      const cleanSubject = typeof subject === 'string' ? subject.trim() : 'General Inquiry';
      const cleanMessage = message.trim();

      if (cleanName.length < 2 || cleanName.length > 80) {
        res.status(400).json({ message: 'Please enter your name (2–80 characters).' });
        return;
      }
      if (!isValidEmail(cleanEmail)) {
        res.status(400).json({ message: 'Please enter a valid email address.' });
        return;
      }
      if (cleanMessage.length < 5 || cleanMessage.length > 2000) {
        res.status(400).json({ message: 'Message must be between 5 and 2000 characters.' });
        return;
      }

      const newMsg: StoredMessage = {
        id: `msg_${crypto.randomUUID()}`,
        name: cleanName,
        email: cleanEmail,
        subject: cleanSubject || 'General Inquiry',
        message: cleanMessage,
        status: 'unread',
        created_at: new Date().toISOString(),
      };
      await db.insertMessage(newMsg);

      res.status(201).json({ message: 'Message sent successfully to Campus Administration.' });
    })
  );

  // --- ADMIN ROUTES ---
  app.get(
    '/api/admin/overview',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const [events, registrations, feedback, messages] = await Promise.all([
        db.listEvents(),
        db.listAllRegistrations(),
        db.listAllFeedback(),
        db.listMessages(),
      ]);
      const today = todayYmd();

      const activeRegs = registrations.filter((r) => r.status !== 'cancelled');
      const pendingCancellations = registrations.filter((r) => r.status === 'cancel_requested');
      const avgRating =
        feedback.length > 0
          ? Number((feedback.reduce((s, f) => s + f.rating, 0) / feedback.length).toFixed(1))
          : null;

      const eventMap = new Map(events.map((e) => [e.id, e]));

      const enrichedRegs = registrations
        .map((r) => {
          const ev = eventMap.get(r.event_id);
          return {
            ...r,
            event_title: ev ? ev.title : 'Removed Event',
            event_date: ev ? ev.event_date : '',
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

      const sortedMessages = [...messages].sort((a, b) =>
        b.created_at.localeCompare(a.created_at)
      );

      res.json({
        metrics: {
          totalEvents: events.length,
          upcomingEvents: events.filter((e) => e.event_date >= today).length,
          activeRegistrations: activeRegs.length,
          pendingCancellations: pendingCancellations.length,
          totalFeedback: feedback.length,
          avgRating,
          unreadMessages: messages.filter((m) => m.status === 'unread').length,
        },
        registrations: enrichedRegs,
        feedback: enrichedFeedback,
        messages: sortedMessages,
      });
    })
  );

  app.post(
    '/api/admin/events',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const {
        title,
        category,
        event_date,
        event_time,
        venue,
        description,
        deadline,
        participant_limit,
        image,
      } = req.body ?? {};

      const cleanTitle = typeof title === 'string' ? title.trim() : '';
      const cleanCategory = typeof category === 'string' ? category.trim() : '';
      const cleanDate = typeof event_date === 'string' ? event_date.trim() : '';
      const cleanTime = typeof event_time === 'string' ? event_time.trim() : '';
      const cleanVenue = typeof venue === 'string' ? venue.trim() : '';
      const cleanDescription = typeof description === 'string' ? description.trim() : '';
      const cleanDeadline = typeof deadline === 'string' ? deadline.trim() : '';
      const limit = Number(participant_limit);
      const cleanImage = sanitizeImageUrl(image);

      if (cleanTitle.length < 3 || cleanTitle.length > 140) {
        res.status(400).json({ message: 'Event title must be between 3 and 140 characters.' });
        return;
      }
      if (!VALID_CATEGORIES.includes(cleanCategory as (typeof VALID_CATEGORIES)[number])) {
        res.status(400).json({ message: 'Please select a valid event category.' });
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
        res.status(400).json({ message: 'Please provide a valid event date (YYYY-MM-DD).' });
        return;
      }
      if (!/^\d{2}:\d{2}$/.test(cleanTime)) {
        res.status(400).json({ message: 'Please provide a valid event time (HH:MM).' });
        return;
      }
      if (cleanVenue.length < 2 || cleanVenue.length > 140) {
        res.status(400).json({ message: 'Venue must be between 2 and 140 characters.' });
        return;
      }
      if (cleanDescription.length < 10 || cleanDescription.length > 1500) {
        res
          .status(400)
          .json({ message: 'Description must be between 10 and 1500 characters.' });
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDeadline) || cleanDeadline > cleanDate) {
        res
          .status(400)
          .json({ message: 'Deadline must be a valid date on or before the event date.' });
        return;
      }
      if (!Number.isInteger(limit) || limit < 1 || limit > 2000) {
        res.status(400).json({ message: 'Participant limit must be between 1 and 2000.' });
        return;
      }

      const newEvent: StoredEvent = {
        id: `evt_${crypto.randomUUID()}`,
        title: cleanTitle,
        category: cleanCategory,
        event_date: cleanDate,
        event_time: cleanTime,
        venue: cleanVenue,
        description: cleanDescription,
        deadline: cleanDeadline,
        participant_limit: limit,
        image: cleanImage,
        created_at: new Date().toISOString(),
      };

      await db.insertEvent(newEvent);
      res.status(201).json({ message: 'Event published.', event: newEvent });
    })
  );

  app.put(
    '/api/admin/events/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const eventId = String(req.params.id);
      const existing = await db.findEventById(eventId);
      if (!existing) {
        res.status(404).json({ message: 'Event not found.' });
        return;
      }

      const {
        title,
        category,
        event_date,
        event_time,
        venue,
        description,
        deadline,
        participant_limit,
        image,
      } = req.body ?? {};

      const cleanTitle = typeof title === 'string' ? title.trim() : '';
      const cleanCategory = typeof category === 'string' ? category.trim() : '';
      const cleanDate = typeof event_date === 'string' ? event_date.trim() : '';
      const cleanTime = typeof event_time === 'string' ? event_time.trim() : '';
      const cleanVenue = typeof venue === 'string' ? venue.trim() : '';
      const cleanDescription = typeof description === 'string' ? description.trim() : '';
      const cleanDeadline = typeof deadline === 'string' ? deadline.trim() : '';
      const limit = Number(participant_limit);
      const cleanImage = sanitizeImageUrl(image);

      if (cleanTitle.length < 3 || cleanTitle.length > 140) {
        res.status(400).json({ message: 'Event title must be between 3 and 140 characters.' });
        return;
      }
      if (!VALID_CATEGORIES.includes(cleanCategory as (typeof VALID_CATEGORIES)[number])) {
        res.status(400).json({ message: 'Please select a valid event category.' });
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
        res.status(400).json({ message: 'Please provide a valid event date.' });
        return;
      }
      if (!/^\d{2}:\d{2}$/.test(cleanTime)) {
        res.status(400).json({ message: 'Please provide a valid event time.' });
        return;
      }
      if (cleanVenue.length < 2 || cleanVenue.length > 140) {
        res.status(400).json({ message: 'Venue is required.' });
        return;
      }
      if (cleanDescription.length < 10 || cleanDescription.length > 1500) {
        res
          .status(400)
          .json({ message: 'Description must be between 10 and 1500 characters.' });
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDeadline) || cleanDeadline > cleanDate) {
        res.status(400).json({ message: 'Deadline must be on or before the event date.' });
        return;
      }
      if (!Number.isInteger(limit) || limit < 1 || limit > 2000) {
        res.status(400).json({ message: 'Participant limit must be between 1 and 2000.' });
        return;
      }

      const updated: StoredEvent = {
        ...existing,
        title: cleanTitle,
        category: cleanCategory,
        event_date: cleanDate,
        event_time: cleanTime,
        venue: cleanVenue,
        description: cleanDescription,
        deadline: cleanDeadline,
        participant_limit: limit,
        image: cleanImage,
      };

      await db.updateEvent(updated);
      res.json({ message: 'Event updated.', event: updated });
    })
  );

  app.delete(
    '/api/admin/events/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const targetId = String(req.params.id);
      const deleted = await db.deleteEventCascade(targetId);
      if (!deleted) {
        res.status(404).json({ message: 'Event not found.' });
        return;
      }
      res.json({ message: 'Event and its associated records deleted.' });
    })
  );

  app.post(
    '/api/admin/registrations/:id/decision',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const { decision } = req.body ?? {};
      if (decision !== 'approve' && decision !== 'reject') {
        res.status(400).json({ message: 'Decision must be approve or reject.' });
        return;
      }

      const regId = String(req.params.id);
      const updated = await db.updateRegistrationStatus(
        regId,
        decision === 'approve' ? 'cancelled' : 'confirmed'
      );
      if (!updated) {
        res.status(404).json({ message: 'Registration not found.' });
        return;
      }

      res.json({
        message:
          decision === 'approve'
            ? 'Cancellation approved. Seat has been released.'
            : 'Cancellation declined. Registration remains confirmed.',
        registration: updated,
      });
    })
  );

  app.post(
    '/api/admin/notices',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const { title, category, summary, author, pinned } = req.body ?? {};
      const cleanTitle = typeof title === 'string' ? title.trim() : '';
      const cleanCategory =
        typeof category === 'string' ? category.trim() : 'Campus Operations';
      const cleanSummary = typeof summary === 'string' ? summary.trim() : '';
      const cleanAuthor =
        typeof author === 'string' && author.trim() ? author.trim() : 'Campus Administration';

      if (cleanTitle.length < 3 || cleanTitle.length > 140) {
        res.status(400).json({ message: 'Notice title must be between 3 and 140 characters.' });
        return;
      }
      if (cleanSummary.length < 10 || cleanSummary.length > 1200) {
        res
          .status(400)
          .json({ message: 'Notice summary must be between 10 and 1200 characters.' });
        return;
      }

      const newNotice: StoredNotice = {
        id: `ntc_${crypto.randomUUID()}`,
        title: cleanTitle,
        category: cleanCategory,
        date: todayYmd(),
        summary: cleanSummary,
        author: cleanAuthor,
        pinned: Boolean(pinned),
      };
      await db.insertNotice(newNotice);

      res.status(201).json({ message: 'Notice published.', notice: newNotice });
    })
  );

  app.delete(
    '/api/admin/notices/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const deleted = await db.deleteNotice(String(req.params.id));
      if (!deleted) {
        res.status(404).json({ message: 'Notice not found.' });
        return;
      }
      res.json({ message: 'Notice deleted.' });
    })
  );

  app.patch(
    '/api/admin/messages/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const { status } = req.body ?? {};
      if (status !== 'unread' && status !== 'resolved') {
        res.status(400).json({ message: 'Invalid status.' });
        return;
      }
      const updated = await db.updateMessageStatus(String(req.params.id), status);
      if (!updated) {
        res.status(404).json({ message: 'Message not found.' });
        return;
      }
      res.json({ message: 'Message updated.', item: updated });
    })
  );

  app.delete(
    '/api/admin/messages/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const deleted = await db.deleteMessage(String(req.params.id));
      if (!deleted) {
        res.status(404).json({ message: 'Message not found.' });
        return;
      }
      res.json({ message: 'Message deleted.' });
    })
  );

  // --- PROJECT EXPORT DOWNLOADS ---
  app.get('/campus_connect_complete.zip', (_req: Request, res: Response) => {
    const zipPath = path.resolve(process.cwd(), 'public', 'campus_connect_complete.zip');
    if (!fs.existsSync(zipPath)) {
      res.status(404).send('Archive not found.');
      return;
    }
    res.download(zipPath, 'campus_connect_complete.zip');
  });

  app.get('/CAMPUS_CONNECT_ALL_FILES.txt', (_req: Request, res: Response) => {
    const txtPath = path.resolve(process.cwd(), 'CAMPUS_CONNECT_ALL_FILES.txt');
    if (!fs.existsSync(txtPath)) {
      res.status(404).send('Bundle not found.');
      return;
    }
    res.download(txtPath, 'CAMPUS_CONNECT_ALL_FILES.txt');
  });

  // --- VITE / STATIC SERVING ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Campus Connect database: ${db.describe()}`);
    console.log(`Campus Connect server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Campus Connect server:', err);
  process.exit(1);
});
