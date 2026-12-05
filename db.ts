import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import type { Pool, RowDataPacket } from 'mysql2/promise';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  password: string;
  role: 'student' | 'admin';
  created_at: string;
}

export interface StoredEvent {
  id: string;
  title: string;
  category: string;
  event_date: string;
  event_time: string;
  venue: string;
  description: string;
  deadline: string;
  participant_limit: number;
  image: string;
  created_at: string;
}

export interface StoredRegistration {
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
  status: 'confirmed' | 'cancel_requested' | 'cancelled';
  registration_date: string;
}

export interface StoredFeedback {
  id: string;
  user_id: string;
  user_name: string;
  event_id: string;
  rating: number;
  comments: string;
  created_at: string;
}

export interface StoredNotice {
  id: string;
  title: string;
  category: string;
  date: string;
  summary: string;
  author: string;
  pinned: boolean;
}

export interface StoredMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'unread' | 'resolved';
  created_at: string;
}

export interface SeedPayload {
  events: StoredEvent[];
  feedback: StoredFeedback[];
  notices: StoredNotice[];
}

type DataFileKey =
  | 'users.json'
  | 'events.json'
  | 'registrations.json'
  | 'feedback.json'
  | 'notices.json'
  | 'messages.json';

const DATA_DIR = path.resolve(process.cwd(), 'data');

export interface DatabaseAdapter {
  driver: 'mysql' | 'json';
  describe(): string;
  hasAdminUser(): Promise<boolean>;
  findUserByEmail(email: string): Promise<StoredUser | null>;
  insertUser(user: StoredUser): Promise<void>;
  claimBootstrapAdmin(user: StoredUser): Promise<'created' | 'admin_exists' | 'email_exists'>;
  listEvents(search?: string, category?: string): Promise<StoredEvent[]>;
  findEventById(id: string): Promise<StoredEvent | null>;
  insertEvent(event: StoredEvent): Promise<void>;
  updateEvent(event: StoredEvent): Promise<boolean>;
  deleteEventCascade(eventId: string): Promise<boolean>;
  listAllRegistrations(): Promise<StoredRegistration[]>;
  listRegistrationsByEvent(eventId: string): Promise<StoredRegistration[]>;
  listRegistrationsByUser(userId: string): Promise<StoredRegistration[]>;
  findRegistrationByIdAndUser(id: string, userId: string): Promise<StoredRegistration | null>;
  insertRegistration(reg: StoredRegistration): Promise<void>;
  updateRegistrationStatus(
    id: string,
    status: StoredRegistration['status']
  ): Promise<StoredRegistration | null>;
  listAllFeedback(): Promise<StoredFeedback[]>;
  listFeedbackByEvent(eventId: string): Promise<StoredFeedback[]>;
  listFeedbackByUser(userId: string): Promise<StoredFeedback[]>;
  hasFeedbackByUserForEvent(userId: string, eventId: string): Promise<boolean>;
  insertFeedback(fb: StoredFeedback): Promise<void>;
  listNotices(): Promise<StoredNotice[]>;
  insertNotice(notice: StoredNotice): Promise<void>;
  deleteNotice(id: string): Promise<boolean>;
  listMessages(): Promise<StoredMessage[]>;
  insertMessage(msg: StoredMessage): Promise<void>;
  updateMessageStatus(
    id: string,
    status: StoredMessage['status']
  ): Promise<StoredMessage | null>;
  deleteMessage(id: string): Promise<boolean>;
}

// --- JSON FILE ADAPTER (fallback when MySQL is unavailable in cloud preview) ---

function ensureJsonFiles(seeds: SeedPayload): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const defaults: Record<DataFileKey, unknown[]> = {
    'users.json': [],
    'events.json': seeds.events,
    'registrations.json': [],
    'feedback.json': seeds.feedback,
    'notices.json': seeds.notices,
    'messages.json': [],
  };

  for (const [filename, initialValue] of Object.entries(defaults) as [DataFileKey, unknown[]][]) {
    const targetPath = path.join(DATA_DIR, filename);
    if (!fs.existsSync(targetPath)) {
      fs.writeFileSync(targetPath, JSON.stringify(initialValue, null, 2), 'utf-8');
    }
  }
}

function readJsonOptional<T>(file: DataFileKey): T[] | null {
  const targetPath = path.join(DATA_DIR, file);
  if (!fs.existsSync(targetPath)) return null;
  try {
    const raw = fs.readFileSync(targetPath, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : null;
  } catch {
    return null;
  }
}

function readJson<T>(file: DataFileKey): T[] {
  const targetPath = path.join(DATA_DIR, file);
  const raw = fs.readFileSync(targetPath, 'utf-8');
  return JSON.parse(raw) as T[];
}

function writeJson<T>(file: DataFileKey, data: T[]): void {
  const targetPath = path.join(DATA_DIR, file);
  const tmpPath = path.join(DATA_DIR, `.${file}.${process.pid}.tmp`);
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, targetPath);
}

function createJsonAdapter(seeds: SeedPayload): DatabaseAdapter {
  ensureJsonFiles(seeds);

  return {
    driver: 'json',
    describe: () => 'Local JSON store (/data)',

    async hasAdminUser() {
      return readJson<StoredUser>('users.json').some((u) => u.role === 'admin');
    },
    async findUserByEmail(email) {
      const clean = email.trim().toLowerCase();
      return readJson<StoredUser>('users.json').find((u) => u.email.toLowerCase() === clean) ?? null;
    },
    async insertUser(user) {
      const users = readJson<StoredUser>('users.json');
      users.push(user);
      writeJson('users.json', users);
    },
    async claimBootstrapAdmin(user) {
      const users = readJson<StoredUser>('users.json');
      if (users.some((u) => u.role === 'admin')) return 'admin_exists';
      if (users.some((u) => u.email.toLowerCase() === user.email.toLowerCase())) {
        return 'email_exists';
      }
      users.push(user);
      writeJson('users.json', users);
      return 'created';
    },

    async listEvents(search = '', category = '') {
      let events = readJson<StoredEvent>('events.json');
      const s = search.trim().toLowerCase();
      if (s) {
        events = events.filter(
          (e) =>
            e.title.toLowerCase().includes(s) ||
            e.description.toLowerCase().includes(s) ||
            e.venue.toLowerCase().includes(s)
        );
      }
      if (category && category !== 'All') {
        events = events.filter((e) => e.category === category);
      }
      events.sort((a, b) => a.event_date.localeCompare(b.event_date));
      return events;
    },
    async findEventById(id) {
      return readJson<StoredEvent>('events.json').find((e) => e.id === id) ?? null;
    },
    async insertEvent(event) {
      const events = readJson<StoredEvent>('events.json');
      events.push(event);
      writeJson('events.json', events);
    },
    async updateEvent(event) {
      const events = readJson<StoredEvent>('events.json');
      const idx = events.findIndex((e) => e.id === event.id);
      if (idx === -1) return false;
      events[idx] = event;
      writeJson('events.json', events);
      return true;
    },
    async deleteEventCascade(eventId) {
      const events = readJson<StoredEvent>('events.json');
      if (!events.some((e) => e.id === eventId)) return false;
      writeJson(
        'events.json',
        events.filter((e) => e.id !== eventId)
      );
      writeJson(
        'registrations.json',
        readJson<StoredRegistration>('registrations.json').filter((r) => r.event_id !== eventId)
      );
      writeJson(
        'feedback.json',
        readJson<StoredFeedback>('feedback.json').filter((f) => f.event_id !== eventId)
      );
      return true;
    },

    async listAllRegistrations() {
      return readJson<StoredRegistration>('registrations.json');
    },
    async listRegistrationsByEvent(eventId) {
      return readJson<StoredRegistration>('registrations.json').filter(
        (r) => r.event_id === eventId
      );
    },
    async listRegistrationsByUser(userId) {
      return readJson<StoredRegistration>('registrations.json').filter(
        (r) => r.user_id === userId
      );
    },
    async findRegistrationByIdAndUser(id, userId) {
      return (
        readJson<StoredRegistration>('registrations.json').find(
          (r) => r.id === id && r.user_id === userId
        ) ?? null
      );
    },
    async insertRegistration(reg) {
      const regs = readJson<StoredRegistration>('registrations.json');
      regs.push(reg);
      writeJson('registrations.json', regs);
    },
    async updateRegistrationStatus(id, status) {
      const regs = readJson<StoredRegistration>('registrations.json');
      const idx = regs.findIndex((r) => r.id === id);
      if (idx === -1) return null;
      regs[idx] = { ...regs[idx], status };
      writeJson('registrations.json', regs);
      return regs[idx];
    },

    async listAllFeedback() {
      return readJson<StoredFeedback>('feedback.json');
    },
    async listFeedbackByEvent(eventId) {
      return readJson<StoredFeedback>('feedback.json')
        .filter((f) => f.event_id === eventId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async listFeedbackByUser(userId) {
      return readJson<StoredFeedback>('feedback.json').filter((f) => f.user_id === userId);
    },
    async hasFeedbackByUserForEvent(userId, eventId) {
      return readJson<StoredFeedback>('feedback.json').some(
        (f) => f.user_id === userId && f.event_id === eventId
      );
    },
    async insertFeedback(fb) {
      const list = readJson<StoredFeedback>('feedback.json');
      list.push(fb);
      writeJson('feedback.json', list);
    },

    async listNotices() {
      return readJson<StoredNotice>('notices.json').sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.date.localeCompare(a.date);
      });
    },
    async insertNotice(notice) {
      const notices = readJson<StoredNotice>('notices.json');
      notices.unshift(notice);
      writeJson('notices.json', notices);
    },
    async deleteNotice(id) {
      const notices = readJson<StoredNotice>('notices.json');
      const filtered = notices.filter((n) => n.id !== id);
      if (filtered.length === notices.length) return false;
      writeJson('notices.json', filtered);
      return true;
    },

    async listMessages() {
      return readJson<StoredMessage>('messages.json').sort((a, b) =>
        b.created_at.localeCompare(a.created_at)
      );
    },
    async insertMessage(msg) {
      const messages = readJson<StoredMessage>('messages.json');
      messages.push(msg);
      writeJson('messages.json', messages);
    },
    async updateMessageStatus(id, status) {
      const messages = readJson<StoredMessage>('messages.json');
      const idx = messages.findIndex((m) => m.id === id);
      if (idx === -1) return null;
      messages[idx] = { ...messages[idx], status };
      writeJson('messages.json', messages);
      return messages[idx];
    },
    async deleteMessage(id) {
      const messages = readJson<StoredMessage>('messages.json');
      const filtered = messages.filter((m) => m.id !== id);
      if (filtered.length === messages.length) return false;
      writeJson('messages.json', filtered);
      return true;
    },
  };
}

// --- XAMPP MYSQL ADAPTER ---

function normalizeNoticeRow(row: RowDataPacket): StoredNotice {
  return {
    id: String(row.id),
    title: String(row.title),
    category: String(row.category),
    date: String(row.date),
    summary: String(row.summary),
    author: String(row.author),
    pinned: Boolean(row.pinned),
  };
}

async function ensureMySqlSchemaAndSeed(pool: Pool, seeds: SeedPayload): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id VARCHAR(64) NOT NULL,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(190) NOT NULL,
      password VARCHAR(255) NOT NULL,
      role ENUM('student', 'admin') NOT NULL DEFAULT 'student',
      created_at VARCHAR(40) NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY uniq_users_email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS events (
      id VARCHAR(64) NOT NULL,
      title VARCHAR(160) NOT NULL,
      category VARCHAR(60) NOT NULL,
      event_date VARCHAR(20) NOT NULL,
      event_time VARCHAR(20) NOT NULL,
      venue VARCHAR(160) NOT NULL,
      description TEXT NOT NULL,
      deadline VARCHAR(20) NOT NULL,
      participant_limit INT NOT NULL,
      image VARCHAR(500) NOT NULL DEFAULT '',
      created_at VARCHAR(40) NOT NULL,
      PRIMARY KEY (id),
      KEY idx_events_date (event_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS registrations (
      id VARCHAR(64) NOT NULL,
      user_id VARCHAR(64) NOT NULL,
      event_id VARCHAR(64) NOT NULL,
      first_name VARCHAR(60) NOT NULL,
      last_name VARCHAR(60) NOT NULL,
      email VARCHAR(190) NOT NULL DEFAULT '',
      phone VARCHAR(30) NOT NULL,
      department ENUM('IT', 'Law') NOT NULL,
      roll_number VARCHAR(40) NOT NULL,
      semester TINYINT NOT NULL,
      notes VARCHAR(255) NOT NULL DEFAULT '',
      status ENUM('confirmed', 'cancel_requested', 'cancelled') NOT NULL DEFAULT 'confirmed',
      registration_date VARCHAR(40) NOT NULL,
      PRIMARY KEY (id),
      KEY idx_reg_event (event_id),
      KEY idx_reg_user (user_id),
      CONSTRAINT fk_reg_event FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS feedback (
      id VARCHAR(64) NOT NULL,
      user_id VARCHAR(64) NOT NULL,
      user_name VARCHAR(100) NOT NULL,
      event_id VARCHAR(64) NOT NULL,
      rating TINYINT NOT NULL,
      comments TEXT NOT NULL,
      created_at VARCHAR(40) NOT NULL,
      PRIMARY KEY (id),
      KEY idx_fb_event (event_id),
      KEY idx_fb_user (user_id),
      CONSTRAINT fk_fb_event FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS notices (
      id VARCHAR(64) NOT NULL,
      title VARCHAR(160) NOT NULL,
      category VARCHAR(60) NOT NULL,
      date VARCHAR(20) NOT NULL,
      summary TEXT NOT NULL,
      author VARCHAR(120) NOT NULL,
      pinned TINYINT(1) NOT NULL DEFAULT 0,
      PRIMARY KEY (id),
      KEY idx_notices_date (date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS messages (
      id VARCHAR(64) NOT NULL,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(190) NOT NULL,
      subject VARCHAR(160) NOT NULL,
      message TEXT NOT NULL,
      status ENUM('unread', 'resolved') NOT NULL DEFAULT 'unread',
      created_at VARCHAR(40) NOT NULL,
      PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Seed events (or import existing local JSON records on first MySQL connect)
  const [eventCountRows] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM events');
  if (Number(eventCountRows[0]?.cnt ?? 0) === 0) {
    const initialEvents = readJsonOptional<StoredEvent>('events.json') ?? seeds.events;
    for (const ev of initialEvents) {
      await pool.execute(
        `INSERT IGNORE INTO events
         (id, title, category, event_date, event_time, venue, description, deadline, participant_limit, image, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ev.id,
          ev.title,
          ev.category,
          ev.event_date,
          ev.event_time,
          ev.venue,
          ev.description,
          ev.deadline,
          ev.participant_limit,
          ev.image || '',
          ev.created_at,
        ]
      );
    }
  }

  const [noticeCountRows] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM notices');
  if (Number(noticeCountRows[0]?.cnt ?? 0) === 0) {
    const initialNotices = readJsonOptional<StoredNotice>('notices.json') ?? seeds.notices;
    for (const n of initialNotices) {
      await pool.execute(
        `INSERT IGNORE INTO notices (id, title, category, date, summary, author, pinned)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [n.id, n.title, n.category, n.date, n.summary, n.author, n.pinned ? 1 : 0]
      );
    }
  }

  const [fbCountRows] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM feedback');
  if (Number(fbCountRows[0]?.cnt ?? 0) === 0) {
    const initialFeedback = readJsonOptional<StoredFeedback>('feedback.json') ?? seeds.feedback;
    for (const fb of initialFeedback) {
      await pool.execute(
        `INSERT IGNORE INTO feedback (id, user_id, user_name, event_id, rating, comments, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [fb.id, fb.user_id, fb.user_name, fb.event_id, fb.rating, fb.comments, fb.created_at]
      );
    }
  }

  // Migrate any existing local users/registrations/messages if MySQL tables are empty
  const [userCountRows] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM users');
  if (Number(userCountRows[0]?.cnt ?? 0) === 0) {
    const localUsers = readJsonOptional<StoredUser>('users.json') ?? [];
    for (const u of localUsers) {
      await pool.execute(
        `INSERT IGNORE INTO users (id, name, email, password, role, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [u.id, u.name, u.email, u.password, u.role, u.created_at]
      );
    }
  }

  const [regCountRows] = await pool.query<RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM registrations'
  );
  if (Number(regCountRows[0]?.cnt ?? 0) === 0) {
    const localRegs = readJsonOptional<StoredRegistration>('registrations.json') ?? [];
    for (const r of localRegs) {
      await pool.execute(
        `INSERT IGNORE INTO registrations
         (id, user_id, event_id, first_name, last_name, email, phone, department, roll_number, semester, notes, status, registration_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          r.id,
          r.user_id,
          r.event_id,
          r.first_name,
          r.last_name,
          r.email || '',
          r.phone,
          r.department,
          r.roll_number,
          r.semester,
          r.notes || '',
          r.status,
          r.registration_date,
        ]
      );
    }
  }

  const [msgCountRows] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM messages');
  if (Number(msgCountRows[0]?.cnt ?? 0) === 0) {
    const localMsgs = readJsonOptional<StoredMessage>('messages.json') ?? [];
    for (const m of localMsgs) {
      await pool.execute(
        `INSERT IGNORE INTO messages (id, name, email, subject, message, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [m.id, m.name, m.email, m.subject, m.message, m.status, m.created_at]
      );
    }
  }
}

function createMySqlAdapter(
  pool: Pool,
  host: string,
  port: number,
  dbName: string
): DatabaseAdapter {
  return {
    driver: 'mysql',
    describe: () => `XAMPP MySQL (${host}:${port}/${dbName})`,

    async hasAdminUser() {
      const [rows] = await pool.execute<RowDataPacket[]>(
        "SELECT 1 FROM users WHERE role = 'admin' LIMIT 1"
      );
      return rows.length > 0;
    },
    async findUserByEmail(email) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT id, name, email, password, role, created_at FROM users WHERE LOWER(email) = ? LIMIT 1',
        [email.trim().toLowerCase()]
      );
      return (rows[0] as StoredUser | undefined) ?? null;
    },
    async insertUser(user) {
      await pool.execute(
        'INSERT INTO users (id, name, email, password, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [user.id, user.name, user.email, user.password, user.role, user.created_at]
      );
    },
    async claimBootstrapAdmin(user) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [adminRows] = await conn.execute<RowDataPacket[]>(
          "SELECT id FROM users WHERE role = 'admin' LIMIT 1 FOR UPDATE"
        );
        if (adminRows.length > 0) {
          await conn.rollback();
          return 'admin_exists';
        }
        const [emailRows] = await conn.execute<RowDataPacket[]>(
          'SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1',
          [user.email.toLowerCase()]
        );
        if (emailRows.length > 0) {
          await conn.rollback();
          return 'email_exists';
        }
        await conn.execute(
          'INSERT INTO users (id, name, email, password, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          [user.id, user.name, user.email, user.password, 'admin', user.created_at]
        );
        await conn.commit();
        return 'created';
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    },

    async listEvents(search = '', category = '') {
      const clauses: string[] = [];
      const params: string[] = [];
      const s = search.trim().toLowerCase();
      if (s) {
        const escaped = s.replace(/[\\%_]/g, '\\$&');
        const pattern = `%${escaped}%`;
        clauses.push('(LOWER(title) LIKE ? OR LOWER(description) LIKE ? OR LOWER(venue) LIKE ?)');
        params.push(pattern, pattern, pattern);
      }
      if (category && category !== 'All') {
        clauses.push('category = ?');
        params.push(category);
      }
      const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT id, title, category, event_date, event_time, venue, description, deadline, participant_limit, image, created_at
         FROM events ${whereSql} ORDER BY event_date ASC`,
        params
      );
      return rows as StoredEvent[];
    },
    async findEventById(id) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT id, title, category, event_date, event_time, venue, description, deadline, participant_limit, image, created_at FROM events WHERE id = ? LIMIT 1',
        [id]
      );
      return (rows[0] as StoredEvent | undefined) ?? null;
    },
    async insertEvent(event) {
      await pool.execute(
        `INSERT INTO events
         (id, title, category, event_date, event_time, venue, description, deadline, participant_limit, image, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          event.id,
          event.title,
          event.category,
          event.event_date,
          event.event_time,
          event.venue,
          event.description,
          event.deadline,
          event.participant_limit,
          event.image,
          event.created_at,
        ]
      );
    },
    async updateEvent(event) {
      const [res] = await pool.execute<mysql.ResultSetHeader>(
        `UPDATE events
         SET title = ?, category = ?, event_date = ?, event_time = ?, venue = ?,
             description = ?, deadline = ?, participant_limit = ?, image = ?
         WHERE id = ?`,
        [
          event.title,
          event.category,
          event.event_date,
          event.event_time,
          event.venue,
          event.description,
          event.deadline,
          event.participant_limit,
          event.image,
          event.id,
        ]
      );
      return res.affectedRows > 0;
    },
    async deleteEventCascade(eventId) {
      const [res] = await pool.execute<mysql.ResultSetHeader>('DELETE FROM events WHERE id = ?', [
        eventId,
      ]);
      return res.affectedRows > 0;
    },

    async listAllRegistrations() {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT id, user_id, event_id, first_name, last_name, email, phone, department, roll_number, semester, notes, status, registration_date FROM registrations'
      );
      return rows as StoredRegistration[];
    },
    async listRegistrationsByEvent(eventId) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT id, user_id, event_id, first_name, last_name, email, phone, department, roll_number, semester, notes, status, registration_date FROM registrations WHERE event_id = ?',
        [eventId]
      );
      return rows as StoredRegistration[];
    },
    async listRegistrationsByUser(userId) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT id, user_id, event_id, first_name, last_name, email, phone, department, roll_number, semester, notes, status, registration_date FROM registrations WHERE user_id = ?',
        [userId]
      );
      return rows as StoredRegistration[];
    },
    async findRegistrationByIdAndUser(id, userId) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT id, user_id, event_id, first_name, last_name, email, phone, department, roll_number, semester, notes, status, registration_date FROM registrations WHERE id = ? AND user_id = ? LIMIT 1',
        [id, userId]
      );
      return (rows[0] as StoredRegistration | undefined) ?? null;
    },
    async insertRegistration(reg) {
      await pool.execute(
        `INSERT INTO registrations
         (id, user_id, event_id, first_name, last_name, email, phone, department, roll_number, semester, notes, status, registration_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          reg.id,
          reg.user_id,
          reg.event_id,
          reg.first_name,
          reg.last_name,
          reg.email,
          reg.phone,
          reg.department,
          reg.roll_number,
          reg.semester,
          reg.notes,
          reg.status,
          reg.registration_date,
        ]
      );
    },
    async updateRegistrationStatus(id, status) {
      const [res] = await pool.execute<mysql.ResultSetHeader>(
        'UPDATE registrations SET status = ? WHERE id = ?',
        [status, id]
      );
      if (res.affectedRows === 0) return null;
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT id, user_id, event_id, first_name, last_name, email, phone, department, roll_number, semester, notes, status, registration_date FROM registrations WHERE id = ? LIMIT 1',
        [id]
      );
      return (rows[0] as StoredRegistration | undefined) ?? null;
    },

    async listAllFeedback() {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT id, user_id, user_name, event_id, rating, comments, created_at FROM feedback'
      );
      return rows as StoredFeedback[];
    },
    async listFeedbackByEvent(eventId) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT id, user_id, user_name, event_id, rating, comments, created_at FROM feedback WHERE event_id = ? ORDER BY created_at DESC',
        [eventId]
      );
      return rows as StoredFeedback[];
    },
    async listFeedbackByUser(userId) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT id, user_id, user_name, event_id, rating, comments, created_at FROM feedback WHERE user_id = ?',
        [userId]
      );
      return rows as StoredFeedback[];
    },
    async hasFeedbackByUserForEvent(userId, eventId) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT 1 FROM feedback WHERE user_id = ? AND event_id = ? LIMIT 1',
        [userId, eventId]
      );
      return rows.length > 0;
    },
    async insertFeedback(fb) {
      await pool.execute(
        'INSERT INTO feedback (id, user_id, user_name, event_id, rating, comments, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [fb.id, fb.user_id, fb.user_name, fb.event_id, fb.rating, fb.comments, fb.created_at]
      );
    },

    async listNotices() {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT id, title, category, date, summary, author, pinned FROM notices ORDER BY pinned DESC, date DESC'
      );
      return rows.map(normalizeNoticeRow);
    },
    async insertNotice(notice) {
      await pool.execute(
        'INSERT INTO notices (id, title, category, date, summary, author, pinned) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          notice.id,
          notice.title,
          notice.category,
          notice.date,
          notice.summary,
          notice.author,
          notice.pinned ? 1 : 0,
        ]
      );
    },
    async deleteNotice(id) {
      const [res] = await pool.execute<mysql.ResultSetHeader>('DELETE FROM notices WHERE id = ?', [
        id,
      ]);
      return res.affectedRows > 0;
    },

    async listMessages() {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT id, name, email, subject, message, status, created_at FROM messages ORDER BY created_at DESC'
      );
      return rows as StoredMessage[];
    },
    async insertMessage(msg) {
      await pool.execute(
        'INSERT INTO messages (id, name, email, subject, message, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [msg.id, msg.name, msg.email, msg.subject, msg.message, msg.status, msg.created_at]
      );
    },
    async updateMessageStatus(id, status) {
      const [res] = await pool.execute<mysql.ResultSetHeader>(
        'UPDATE messages SET status = ? WHERE id = ?',
        [status, id]
      );
      if (res.affectedRows === 0) return null;
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT id, name, email, subject, message, status, created_at FROM messages WHERE id = ? LIMIT 1',
        [id]
      );
      return (rows[0] as StoredMessage | undefined) ?? null;
    },
    async deleteMessage(id) {
      const [res] = await pool.execute<mysql.ResultSetHeader>('DELETE FROM messages WHERE id = ?', [
        id,
      ]);
      return res.affectedRows > 0;
    },
  };
}

export async function initializeDatabase(seeds: SeedPayload): Promise<DatabaseAdapter> {
  const driverMode = (process.env.DB_DRIVER || 'auto').trim().toLowerCase();
  if (driverMode === 'json') {
    return createJsonAdapter(seeds);
  }

  const host = (process.env.DB_HOST || '127.0.0.1').trim();
  const port = Number(process.env.DB_PORT || 3306);
  const user = (process.env.DB_USER || 'root').trim();
  const password = process.env.DB_PASSWORD ?? '';
  const dbName = (process.env.DB_NAME || 'campus_connect').trim();

  if (!/^[A-Za-z0-9_]{1,64}$/.test(dbName)) {
    throw new Error('Invalid DB_NAME: only letters, numbers, and underscores are allowed.');
  }

  try {
    const bootstrapConn = await mysql.createConnection({
      host,
      port,
      user,
      password,
      connectTimeout: 1500,
    });
    await bootstrapConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await bootstrapConn.end();

    const pool = mysql.createPool({
      host,
      port,
      user,
      password,
      database: dbName,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      connectTimeout: 3000,
    });

    await ensureMySqlSchemaAndSeed(pool, seeds);
    return createMySqlAdapter(pool, host, port, dbName);
  } catch (err) {
    if (driverMode === 'mysql') {
      throw new Error(
        `Could not connect to XAMPP MySQL at ${host}:${port} (${dbName}). Ensure MySQL is started in XAMPP Control Panel. ${(err as Error).message}`
      );
    }
    return createJsonAdapter(seeds);
  }
}
