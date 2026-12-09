import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Ban,
  BarChart3,
  BellRing,
  BookOpen,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  LayoutGrid,
  Mail,
  Megaphone,
  MessageSquare,
  Plus,
  Save,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShieldOff,
  ShieldPlus,
  SlidersHorizontal,
  Star,
  Tag,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AnimatedCounter } from '../components/AnimatedCounter';
import { CampusCrest } from '../components/CampusCrest';
import { EmailVerificationNotice, SignInMethodsPanel } from '../components/SignInMethodsPanel';
import { BOOTSTRAPPED_ADMIN_EMAIL, useAuth } from '../context/AuthContext';
import {
  cancelAdminRegistration,
  createAdminNotice,
  decideCancellation,
  deleteAdminEvent,
  deleteAdminFeedback,
  deleteAdminMessage,
  deleteAdminNotice,
  deleteCampusResource,
  deleteCampusSociety,
  deleteCampusUpdate,
  deleteUserRecord,
  fetchAdminOverview,
  formatFirebaseErrorMessage,
  grantAdminAccess,
  patchMissingEventImages,
  publishCampusUpdate,
  restoreAdminRegistration,
  revokeAdminAccess,
  saveAdminEvent,
  saveCampusResource,
  saveCampusSociety,
  savePortalSettings,
  seedSampleCampusData,
  subscribeCampusUpdates,
  updateAdminMessageStatus,
  updateAdminNotice,
  updateAdminRegistrationRole,
  updateUserAccessStatus,
} from '../services/campusFirestore';
import {
  isSportsEventCategory,
  type AdminOverviewData,
  type BuiltinOptionalRegistrationField,
  type CampusEvent,
  type CampusNotice,
  type CampusResource,
  type CampusSociety,
  type CampusUpdate,
  type EventCategory,
  type ManagedUser,
  type ParticipantRole,
  type PortalSettings,
  type RegistrationFieldConfig,
  type RegistrationFieldType,
  type RegistrationFieldWidth,
  type RegistrationStatus,
  type UserAccessStatus,
} from '../types';
import { formatDateDisplay, todayYmd } from '../utils/formatters';

interface AdminPageProps {
  events: CampusEvent[];
  notices: CampusNotice[];
  societies: CampusSociety[];
  resources: CampusResource[];
  portalSettings: PortalSettings;
  onRefreshAll: () => Promise<void>;
}

const IMAGE_PRESETS = [
  { label: 'Smart Auto-Match by Category', value: '' },
  {
    label: 'IT Lab & Hackathon',
    value: '/src/assets/images/event_tech_symposium_1796154649936.jpg',
  },
  {
    label: 'Law Moot Court Hall',
    value: '/src/assets/images/event_law_moot_1796154649233.jpg',
  },
  {
    label: 'Cultural Courtyard & Mushaira',
    value: '/src/assets/images/event_cultural_gala_1796154648459.jpg',
  },
  {
    label: 'Campus Cricket Oval',
    value: '/src/assets/images/event_sports_cricket_1796154650018.jpg',
  },
  {
    label: 'Jinnah Hall Auditorium',
    value: '/src/assets/images/event_career_summit_1796154648907.jpg',
  },
  {
    label: 'Debate & Societies Auditorium',
    value: '/src/assets/images/event_debate_trials_1796844384412.jpg',
  },
  {
    label: 'Green Campus Drive Courtyard',
    value: '/src/assets/images/event_green_campus_1796844384216.jpg',
  },
];

const BAR_COLORS = [
  'bg-sky-400',
  'bg-emerald-400',
  'bg-amber-400',
  'bg-cyan-400',
  'bg-indigo-300',
  'bg-rose-400',
];

const EASE_EDITORIAL = [0.16, 1, 0.3, 1] as const;

interface EventFormState {
  id: string | null;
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

function getEmptyEventForm(defaultCategory: string): EventFormState {
  return {
    id: null,
    title: '',
    category: defaultCategory || 'Academic',
    event_date: '2027-01-25',
    event_time: '10:00',
    venue: '',
    description: '',
    deadline: '2027-01-20',
    participant_limit: 50,
    image: '',
  };
}

function formatProviderLabel(providerId: string): string {
  if (providerId.includes('google')) return 'Google';
  return 'Email';
}

interface EditableListSectionProps {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  items: string[];
  placeholder: string;
  accentClass: string;
  onChange: (nextItems: string[]) => void;
}

function EditableListManager({
  title,
  subtitle,
  icon,
  items,
  placeholder,
  accentClass,
  onChange,
}: EditableListSectionProps) {
  const [newItem, setNewItem] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [localError, setLocalError] = useState('');

  const handleAdd = () => {
    setLocalError('');
    const trimmed = newItem.trim();
    if (trimmed.length < 2 || trimmed.length > 60) {
      setLocalError('Name must be between 2 and 60 characters.');
      return;
    }
    if (items.some((it) => it.toLowerCase() === trimmed.toLowerCase())) {
      setLocalError('This entry already exists.');
      return;
    }
    onChange([...items, trimmed]);
    setNewItem('');
  };

  const startEdit = (idx: number) => {
    setLocalError('');
    setEditingIndex(idx);
    setEditingValue(items[idx]);
  };

  const commitEdit = () => {
    if (editingIndex === null) return;
    setLocalError('');
    const trimmed = editingValue.trim();
    if (trimmed.length < 2 || trimmed.length > 60) {
      setLocalError('Name must be between 2 and 60 characters.');
      return;
    }
    if (
      items.some(
        (it, idx) => idx !== editingIndex && it.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      setLocalError('Another entry already uses that name.');
      return;
    }
    const next = items.map((it, idx) => (idx === editingIndex ? trimmed : it));
    onChange(next);
    setEditingIndex(null);
    setEditingValue('');
  };

  const handleRemove = (idx: number) => {
    setLocalError('');
    if (items.length <= 1) {
      setLocalError('At least one entry must remain.');
      return;
    }
    onChange(items.filter((_, i) => i !== idx));
  };

  return (
    <div className="rounded-xl border border-[#E5DEC9] bg-white p-5 shadow-xs">
      <div className="flex items-start gap-3">
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${accentClass}`}>
          {icon}
        </div>
        <div>
          <h3 className="font-serif text-lg font-semibold text-[#1C1917]">{title}</h3>
          <p className="text-xs text-[#57534E]">{subtitle}</p>
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        <input
          type="text"
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder={placeholder}
          className="flex-1 rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none"
        />
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172554]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      {localError && (
        <p className="mt-2 text-xs font-medium text-[#9A3412]">{localError}</p>
      )}

      <div className="mt-4 divide-y divide-[#F0EAE0] rounded-lg border border-[#E5DEC9]">
        {items.map((item, idx) => (
          <div
            key={`${item}-${idx}`}
            className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
          >
            {editingIndex === idx ? (
              <div className="flex flex-1 items-center gap-2">
                <input
                  type="text"
                  value={editingValue}
                  onChange={(e) => setEditingValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitEdit();
                    } else if (e.key === 'Escape') {
                      setEditingIndex(null);
                    }
                  }}
                  className="flex-1 rounded border border-[#1E3A8A] bg-white px-2.5 py-1 text-sm text-[#1C1917] focus:outline-none"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={commitEdit}
                  className="inline-flex cursor-pointer items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Check className="h-3.5 w-3.5" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingIndex(null)}
                  className="cursor-pointer rounded border border-[#D6CEBE] px-2 py-1 text-xs text-[#57534E]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <>
                <span className="font-medium text-[#1C1917]">{item}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(idx)}
                    aria-label={`Edit ${item}`}
                    className="cursor-pointer rounded p-1 text-[#1E3A8A] transition-colors hover:bg-[#1E3A8A]/10"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    aria-label={`Delete ${item}`}
                    className="cursor-pointer rounded p-1 text-[#9A3412] transition-colors hover:bg-[#9A3412]/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminPage({
  events,
  notices,
  societies,
  resources,
  portalSettings,
  onRefreshAll,
}: AdminPageProps) {
  const { user, logout } = useAuth();

  const [authError, setAuthError] = useState('');

  // Dashboard state
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [dashLoading, setDashLoading] = useState(false);
  const [dashTab, setDashTab] = useState<
    | 'events'
    | 'users'
    | 'registrations'
    | 'notices'
    | 'campus-life'
    | 'feedback'
    | 'settings'
  >('events');
  const [flash, setFlash] = useState('');
  const [dashError, setDashError] = useState('');
  const [seeding, setSeeding] = useState(false);
  const [fixingImages, setFixingImages] = useState(false);

  // Event filter & modal
  const [eventSearch, setEventSearch] = useState('');
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventForm, setEventForm] = useState<EventFormState>(() =>
    getEmptyEventForm(portalSettings.eventCategories[0] || 'Academic')
  );
  const [eventModalError, setEventModalError] = useState('');
  const [eventSaving, setEventSaving] = useState(false);
  const [confirmDeleteEventId, setConfirmDeleteEventId] = useState<string | null>(null);

  // User access filters & busy tracking
  const [userFilter, setUserFilter] = useState<'all' | UserAccessStatus>('all');
  const [userDeptFilter, setUserDeptFilter] = useState<string>('all');
  const [userSearch, setUserSearch] = useState('');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  // Registration filters & per-student view
  const [regStatusFilter, setRegStatusFilter] = useState<
    'all' | 'cancel_requested' | 'confirmed' | 'cancelled'
  >('all');
  const [regRoleFilter, setRegRoleFilter] = useState<'all' | ParticipantRole>('all');
  const [regViewMode, setRegViewMode] = useState<'per-student' | 'table'>('per-student');
  const [regSearch, setRegSearch] = useState('');
  const [busyRegId, setBusyRegId] = useState<string | null>(null);
  const [confirmDeleteFeedbackId, setConfirmDeleteFeedbackId] = useState<string | null>(null);
  const [deletingFeedbackId, setDeletingFeedbackId] = useState<string | null>(null);

  // Notice create / edit form
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeCategory, setNoticeCategory] = useState(
    portalSettings.noticeCategories[0] || 'Academic'
  );
  const [noticeAuthor, setNoticeAuthor] = useState('Office of Campus Administration');
  const [noticeSummary, setNoticeSummary] = useState('');
  const [noticePinned, setNoticePinned] = useState(false);
  const [noticeSaving, setNoticeSaving] = useState(false);

  // Live Updates Broadcast & Campus Life CRUD state
  const [updatesFeed, setUpdatesFeed] = useState<CampusUpdate[]>([]);
  const [updateTitle, setUpdateTitle] = useState('');
  const [updateBody, setUpdateBody] = useState('');
  const [updateType, setUpdateType] = useState<CampusUpdate['type']>('announcement');
  const [updateTargetPage, setUpdateTargetPage] = useState('events');
  const [updateSending, setUpdateSending] = useState(false);

  const [editingSocietyId, setEditingSocietyId] = useState<string | null>(null);
  const [socName, setSocName] = useState('');
  const [socDept, setSocDept] = useState(portalSettings.departments[0] || 'IT');
  const [socAdvisor, setSocAdvisor] = useState('');
  const [socPresident, setSocPresident] = useState('');
  const [socSchedule, setSocSchedule] = useState('');
  const [socDescription, setSocDescription] = useState('');
  const [socSaving, setSocSaving] = useState(false);

  const [editingResourceId, setEditingResourceId] = useState<string | null>(null);
  const [resTitle, setResTitle] = useState('');
  const [resCategory, setResCategory] = useState('Academic');
  const [resDate, setResDate] = useState(todayYmd());
  const [resUrl, setResUrl] = useState('');
  const [resDescription, setResDescription] = useState('');
  const [resSaving, setResSaving] = useState(false);

  // Portal settings draft
  const [settingsDraft, setSettingsDraft] = useState<PortalSettings>(portalSettings);
  const [settingsSaving, setSettingsSaving] = useState(false);

  // Registration Form Builder state
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<RegistrationFieldType>('text');
  const [newFieldWidth, setNewFieldWidth] = useState<RegistrationFieldWidth>('half');
  const [newFieldPlaceholder, setNewFieldPlaceholder] = useState('');
  const [newFieldRequired, setNewFieldRequired] = useState(false);
  const [newFieldOptions, setNewFieldOptions] = useState('');
  const [formBuilderError, setFormBuilderError] = useState('');

  useEffect(() => {
    setSettingsDraft(portalSettings);
  }, [portalSettings]);

  const loadOverview = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    setDashLoading(true);
    setDashError('');
    try {
      const data = await fetchAdminOverview(events);
      setOverview(data);
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to load admin overview.');
    } finally {
      setDashLoading(false);
    }
  }, [user, events]);

  useEffect(() => {
    if (user?.role === 'admin') {
      void loadOverview();
    }
  }, [user, loadOverview]);

  useEffect(() => {
    if (!user || user.role !== 'admin') return;
    const unsubscribe = subscribeCampusUpdates((items) => {
      setUpdatesFeed(items);
    });
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!eventModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEventModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [eventModalOpen]);

  // Analytics datasets derived from live events, registrations, and users
  const categoryBreakdown = useMemo(() => {
    const counts = new Map<string, { events: number; seatsUsed: number; seatsCap: number }>();
    for (const cat of portalSettings.eventCategories) {
      counts.set(cat, { events: 0, seatsUsed: 0, seatsCap: 0 });
    }
    for (const ev of events) {
      const prev = counts.get(ev.category) || { events: 0, seatsUsed: 0, seatsCap: 0 };
      counts.set(ev.category, {
        events: prev.events + 1,
        seatsUsed: prev.seatsUsed + ev.registered_count,
        seatsCap: prev.seatsCap + ev.participant_limit,
      });
    }
    const entries = Array.from(counts.entries()).map(([label, stats]) => ({
      label,
      ...stats,
    }));
    const maxCount = Math.max(1, ...entries.map((e) => e.events));
    return { entries, maxCount };
  }, [events, portalSettings.eventCategories]);

  const departmentBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const dept of portalSettings.departments) {
      counts.set(dept, 0);
    }
    for (const reg of overview?.registrations || []) {
      if (reg.status === 'cancelled') continue;
      counts.set(reg.department, (counts.get(reg.department) || 0) + 1);
    }
    const entries = Array.from(counts.entries()).map(([label, count]) => ({
      label,
      count,
    }));
    const maxCount = Math.max(1, ...entries.map((e) => e.count));
    return { entries, maxCount };
  }, [overview?.registrations, portalSettings.departments]);

  const loggedInDeptBreakdown = useMemo(() => {
    const counts = new Map<string, { total: number; approved: number; pending: number }>();
    for (const dept of portalSettings.departments) {
      counts.set(dept, { total: 0, approved: 0, pending: 0 });
    }
    const studentAccounts = (overview?.users || []).filter((u) => u.role !== 'admin');
    for (const u of studentAccounts) {
      const deptKey = (u.department || '').trim() || 'Not Specified';
      const prev = counts.get(deptKey) || { total: 0, approved: 0, pending: 0 };
      counts.set(deptKey, {
        total: prev.total + 1,
        approved: prev.approved + (u.accessStatus === 'approved' ? 1 : 0),
        pending: prev.pending + (u.accessStatus === 'pending' ? 1 : 0),
      });
    }
    const entries = Array.from(counts.entries()).map(([label, stats]) => ({
      label,
      ...stats,
    }));
    const maxCount = Math.max(1, ...entries.map((e) => e.total));
    return { entries, maxCount, totalStudents: studentAccounts.length };
  }, [overview?.users, portalSettings.departments]);

  const totalSeatsCapacity = useMemo(
    () => events.reduce((sum, ev) => sum + Math.max(0, ev.participant_limit), 0),
    [events]
  );
  const totalSeatsFilled = useMemo(
    () => events.reduce((sum, ev) => sum + Math.max(0, ev.registered_count), 0),
    [events]
  );
  const overallSeatRatio =
    totalSeatsCapacity > 0 ? Math.round((totalSeatsFilled / totalSeatsCapacity) * 100) : 0;

  const handleAdminSignedIn = (signedUser: { email: string; role: string; verified: boolean }) => {
    setAuthError('');
    if (signedUser.verified && signedUser.role !== 'admin') {
      setAuthError(
        `Signed in as ${signedUser.email || 'this account'}, which does not have administrator privileges.`
      );
    }
  };

  const handleLoadSampleData = async () => {
    setDashError('');
    setFlash('');
    setSeeding(true);
    try {
      const seeded = await seedSampleCampusData(false);
      await onRefreshAll();
      await loadOverview();
      setFlash(
        seeded
          ? 'Sample campus events, notices, and reviews have been loaded into Firestore.'
          : 'All sample campus events and notices are already in Firestore.'
      );
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to load sample campus data.');
    } finally {
      setSeeding(false);
    }
  };

  const openCreateEvent = () => {
    setEventModalError('');
    setEventForm(getEmptyEventForm(portalSettings.eventCategories[0] || 'Academic'));
    setEventModalOpen(true);
  };

  const openEditEvent = (ev: CampusEvent) => {
    setEventModalError('');
    setEventForm({
      id: ev.id,
      title: ev.title,
      category: ev.category,
      event_date: ev.event_date,
      event_time: ev.event_time,
      venue: ev.venue,
      description: ev.description,
      deadline: ev.deadline,
      participant_limit: ev.participant_limit,
      image: ev.image,
    });
    setEventModalOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setEventModalError('');
    setDashError('');
    setFlash('');

    if (eventForm.title.trim().length < 3) {
      setEventModalError('Event title must be at least 3 characters.');
      return;
    }
    if (eventForm.venue.trim().length < 2) {
      setEventModalError('Event venue must be at least 2 characters.');
      return;
    }
    if (eventForm.description.trim().length < 10) {
      setEventModalError('Event description must be at least 10 characters.');
      return;
    }
    if (eventForm.deadline > eventForm.event_date) {
      setEventModalError('Registration deadline must be on or before the event date.');
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(eventForm.event_time.trim().slice(0, 5))) {
      setEventModalError('Please enter a valid start time.');
      return;
    }

    setEventSaving(true);
    try {
      const msg = await saveAdminEvent(eventForm.id, {
        title: eventForm.title.trim(),
        category: eventForm.category,
        event_date: eventForm.event_date,
        event_time: eventForm.event_time,
        venue: eventForm.venue.trim(),
        description: eventForm.description.trim(),
        deadline: eventForm.deadline,
        participant_limit: Number(eventForm.participant_limit),
        image: eventForm.image,
      });
      setFlash(msg);
      setEventModalOpen(false);
      await onRefreshAll();
      await loadOverview();
    } catch (err) {
      setEventModalError(formatFirebaseErrorMessage(err) || 'Unable to save event.');
    } finally {
      setEventSaving(false);
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    setDashError('');
    setFlash('');
    try {
      await deleteAdminEvent(eventId);
      setConfirmDeleteEventId(null);
      setFlash('Event and associated registrations removed.');
      await onRefreshAll();
      await loadOverview();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to delete event.');
    }
  };

  const handleUserStatusChange = async (target: ManagedUser, nextStatus: UserAccessStatus) => {
    setDashError('');
    setFlash('');
    setBusyUserId(target.uid);
    try {
      await updateUserAccessStatus(target, nextStatus);
      const label =
        nextStatus === 'approved'
          ? 'approved for portal login'
          : nextStatus === 'blocked'
            ? 'blocked from portal access'
            : 'moved to pending approval';
      setFlash(`${target.name} has been ${label}.`);
      await loadOverview();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to update user login access.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteUser = async (uid: string) => {
    setDashError('');
    setFlash('');
    setBusyUserId(uid);
    try {
      await deleteUserRecord(uid);
      setConfirmDeleteUserId(null);
      setFlash('User profile record deleted from directory.');
      await loadOverview();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to delete user record.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleCancellationDecision = async (
    regId: string,
    eventId: string,
    currentStatus: RegistrationStatus,
    decision: 'approve' | 'reject'
  ) => {
    setDashError('');
    setFlash('');
    setBusyRegId(regId);
    try {
      const msg = await decideCancellation(regId, eventId, currentStatus, decision);
      setFlash(msg);
      await onRefreshAll();
      await loadOverview();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to update registration.');
    } finally {
      setBusyRegId(null);
    }
  };

  const handleDirectSeatChange = async (
    regId: string,
    eventId: string,
    currentStatus: RegistrationStatus,
    action: 'cancel' | 'restore'
  ) => {
    setDashError('');
    setFlash('');
    setBusyRegId(regId);
    try {
      const msg =
        action === 'cancel'
          ? await cancelAdminRegistration(regId, eventId, currentStatus)
          : await restoreAdminRegistration(regId, eventId, currentStatus);
      setFlash(msg);
      await onRefreshAll();
      await loadOverview();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to update student seat.');
    } finally {
      setBusyRegId(null);
    }
  };

  const handleDeleteFeedback = async (feedbackId: string) => {
    setDashError('');
    setFlash('');
    setDeletingFeedbackId(feedbackId);
    try {
      await deleteAdminFeedback(feedbackId);
      setConfirmDeleteFeedbackId(null);
      setFlash('Student feedback review deleted.');
      await onRefreshAll();
      await loadOverview();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to delete feedback.');
    } finally {
      setDeletingFeedbackId(null);
    }
  };

  const startEditNotice = (n: CampusNotice) => {
    setEditingNoticeId(n.id);
    setNoticeTitle(n.title);
    setNoticeCategory(n.category);
    setNoticeAuthor(n.author);
    setNoticeSummary(n.summary);
    setNoticePinned(n.pinned);
  };

  const cancelEditNotice = () => {
    setEditingNoticeId(null);
    setNoticeTitle('');
    setNoticeCategory(portalSettings.noticeCategories[0] || 'Academic');
    setNoticeAuthor('Office of Campus Administration');
    setNoticeSummary('');
    setNoticePinned(false);
  };

  const handleSaveNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    setDashError('');
    setFlash('');

    if (noticeTitle.trim().length < 3) {
      setDashError('Notice title must be at least 3 characters.');
      return;
    }
    if (noticeSummary.trim().length < 10) {
      setDashError('Notice summary must be at least 10 characters.');
      return;
    }
    if (noticeAuthor.trim().length > 0 && noticeAuthor.trim().length < 2) {
      setDashError('Issuing office must be at least 2 characters.');
      return;
    }

    setNoticeSaving(true);
    try {
      if (editingNoticeId) {
        await updateAdminNotice(editingNoticeId, {
          title: noticeTitle.trim(),
          category: noticeCategory,
          author: noticeAuthor.trim(),
          summary: noticeSummary.trim(),
          pinned: noticePinned,
        });
        setFlash('Campus notice updated.');
      } else {
        await createAdminNotice({
          title: noticeTitle.trim(),
          category: noticeCategory,
          author: noticeAuthor.trim(),
          summary: noticeSummary.trim(),
          pinned: noticePinned,
        });
        setFlash('Campus notice published.');
      }
      cancelEditNotice();
      await onRefreshAll();
      await loadOverview();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to save notice.');
    } finally {
      setNoticeSaving(false);
    }
  };

  const handleDeleteNotice = async (id: string) => {
    setDashError('');
    setFlash('');
    try {
      await deleteAdminNotice(id);
      if (editingNoticeId === id) {
        cancelEditNotice();
      }
      setFlash('Notice deleted.');
      await onRefreshAll();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to delete notice.');
    }
  };

  const handleToggleMessageStatus = async (id: string, nextStatus: 'unread' | 'resolved') => {
    setDashError('');
    try {
      await updateAdminMessageStatus(id, nextStatus);
      await loadOverview();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to update message.');
    }
  };

  const handleDeleteMessage = async (id: string) => {
    setDashError('');
    try {
      await deleteAdminMessage(id);
      await loadOverview();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to delete message.');
    }
  };

  const handleSavePortalSettings = async (e?: React.FormEvent, overrideDraft?: PortalSettings) => {
    if (e) e.preventDefault();
    const target = overrideDraft || settingsDraft;
    setDashError('');
    setFlash('');

    if (target.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target.contactEmail.trim())) {
      setDashError('Please enter a valid contact email address.');
      return;
    }

    setSettingsSaving(true);
    try {
      const saved = await savePortalSettings(target);
      setSettingsDraft(saved);
      await onRefreshAll();
      setFlash('Portal settings, departments, form layout, and contact details updated live.');
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to save portal settings.');
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleAddCustomField = async () => {
    setFormBuilderError('');
    const label = newFieldLabel.trim();
    if (label.length < 2 || label.length > 60) {
      setFormBuilderError('Box / row label must be between 2 and 60 characters.');
      return;
    }
    const existing = settingsDraft.customRegistrationFields || [];
    if (existing.length >= 20) {
      setFormBuilderError('Maximum 20 custom registration rows/boxes are supported.');
      return;
    }
    if (existing.some((f) => f.label.toLowerCase() === label.toLowerCase())) {
      setFormBuilderError('A form box or row with that label already exists.');
      return;
    }

    let options: string[] | undefined;
    if (newFieldType === 'select') {
      options = newFieldOptions
        .split(',')
        .map((opt) => opt.trim())
        .filter((opt) => opt.length > 0)
        .slice(0, 20);
      if (options.length === 0) {
        setFormBuilderError('Dropdown boxes require at least one option (comma-separated).');
        return;
      }
    }

    const newField: RegistrationFieldConfig = {
      id: `fld_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      label,
      type: newFieldType,
      width: newFieldType === 'textarea' ? 'full' : newFieldWidth,
      placeholder: newFieldPlaceholder.trim().slice(0, 100),
      required: newFieldRequired,
      ...(options ? { options } : {}),
    };

    const nextDraft: PortalSettings = {
      ...settingsDraft,
      customRegistrationFields: [...existing, newField],
    };
    setSettingsDraft(nextDraft);
    setNewFieldLabel('');
    setNewFieldPlaceholder('');
    setNewFieldOptions('');
    setNewFieldRequired(false);
    await handleSavePortalSettings(undefined, nextDraft);
  };

  const handleDeleteCustomField = async (fieldId: string) => {
    setFormBuilderError('');
    const existing = settingsDraft.customRegistrationFields || [];
    const nextDraft: PortalSettings = {
      ...settingsDraft,
      customRegistrationFields: existing.filter((f) => f.id !== fieldId),
    };
    setSettingsDraft(nextDraft);
    await handleSavePortalSettings(undefined, nextDraft);
  };

  const handleMoveCustomField = async (index: number, direction: 'up' | 'down') => {
    const existing = [...(settingsDraft.customRegistrationFields || [])];
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= existing.length) return;
    const [moved] = existing.splice(index, 1);
    existing.splice(targetIdx, 0, moved);
    const nextDraft: PortalSettings = {
      ...settingsDraft,
      customRegistrationFields: existing,
    };
    setSettingsDraft(nextDraft);
    await handleSavePortalSettings(undefined, nextDraft);
  };

  const handleToggleBuiltinField = async (fieldKey: BuiltinOptionalRegistrationField) => {
    const currentHidden = new Set(settingsDraft.hiddenBuiltinFields || []);
    if (currentHidden.has(fieldKey)) {
      currentHidden.delete(fieldKey);
    } else {
      currentHidden.add(fieldKey);
    }
    const nextDraft: PortalSettings = {
      ...settingsDraft,
      hiddenBuiltinFields: Array.from(currentHidden),
    };
    setSettingsDraft(nextDraft);
    await handleSavePortalSettings(undefined, nextDraft);
  };

  const handleFixMissingImages = async () => {
    setDashError('');
    setFlash('');
    setFixingImages(true);
    try {
      const patched = await patchMissingEventImages();
      await onRefreshAll();
      setFlash(
        patched > 0
          ? `Added cover photography to ${patched} campus event${patched === 1 ? '' : 's'}.`
          : 'All events already have valid cover photos.'
      );
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to update missing event photos.');
    } finally {
      setFixingImages(false);
    }
  };

  const handleToggleAdminRole = async (target: ManagedUser, makeAdmin: boolean) => {
    if (!user) return;
    setDashError('');
    setFlash('');
    setBusyUserId(target.uid);
    try {
      if (makeAdmin) {
        await grantAdminAccess(target, user.id);
        setFlash(`${target.name} has been granted Administrator access.`);
      } else {
        await revokeAdminAccess(target);
        setFlash(`${target.name}'s Administrator access has been revoked.`);
      }
      await loadOverview();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to update administrator privileges.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleSwitchRegRole = async (regId: string, nextRole: ParticipantRole) => {
    setDashError('');
    setFlash('');
    setBusyRegId(regId);
    try {
      await updateAdminRegistrationRole(regId, nextRole);
      setFlash(`Participant role updated to ${nextRole}.`);
      await loadOverview();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to update participant role.');
    } finally {
      setBusyRegId(null);
    }
  };

  const handlePublishBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setDashError('');
    setFlash('');
    if (updateTitle.trim().length < 3 || updateBody.trim().length < 5) {
      setDashError('Please provide both an update title (min 3 chars) and message body.');
      return;
    }
    setUpdateSending(true);
    try {
      await publishCampusUpdate({
        title: updateTitle.trim(),
        body: updateBody.trim(),
        type: updateType,
        targetPage: updateTargetPage,
      });
      setUpdateTitle('');
      setUpdateBody('');
      setFlash('Live notification broadcast sent to all signed-in devices.');
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to send notification broadcast.');
    } finally {
      setUpdateSending(false);
    }
  };

  const handleDeleteBroadcast = async (id: string) => {
    setDashError('');
    try {
      await deleteCampusUpdate(id);
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to delete broadcast item.');
    }
  };

  const startEditSociety = (s: CampusSociety) => {
    setEditingSocietyId(s.id);
    setSocName(s.name);
    setSocDept(s.department);
    setSocAdvisor(s.advisor);
    setSocPresident(s.president);
    setSocSchedule(s.schedule);
    setSocDescription(s.description);
  };

  const cancelEditSociety = () => {
    setEditingSocietyId(null);
    setSocName('');
    setSocDept(portalSettings.departments[0] || 'IT');
    setSocAdvisor('');
    setSocPresident('');
    setSocSchedule('');
    setSocDescription('');
  };

  const handleSaveSociety = async (e: React.FormEvent) => {
    e.preventDefault();
    setDashError('');
    setFlash('');
    if (socName.trim().length < 2 || socDescription.trim().length < 8) {
      setDashError('Society name and description are required.');
      return;
    }
    setSocSaving(true);
    try {
      const msg = await saveCampusSociety(editingSocietyId, {
        name: socName,
        department: socDept,
        advisor: socAdvisor || 'Faculty Advisor',
        president: socPresident || 'Student Coordinator',
        schedule: socSchedule || 'Weekly Schedule',
        description: socDescription,
      });
      cancelEditSociety();
      setFlash(msg);
      await onRefreshAll();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to save society.');
    } finally {
      setSocSaving(false);
    }
  };

  const handleDeleteSociety = async (id: string) => {
    setDashError('');
    try {
      await deleteCampusSociety(id);
      if (editingSocietyId === id) cancelEditSociety();
      setFlash('Society removed from Campus Life.');
      await onRefreshAll();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to delete society.');
    }
  };

  const startEditResource = (r: CampusResource) => {
    setEditingResourceId(r.id);
    setResTitle(r.title);
    setResCategory(r.category);
    setResDate(r.date);
    setResUrl(r.url);
    setResDescription(r.description);
  };

  const cancelEditResource = () => {
    setEditingResourceId(null);
    setResTitle('');
    setResCategory('Academic');
    setResDate(todayYmd());
    setResUrl('');
    setResDescription('');
  };

  const handleSaveResource = async (e: React.FormEvent) => {
    e.preventDefault();
    setDashError('');
    setFlash('');
    if (resTitle.trim().length < 3 || resDescription.trim().length < 8) {
      setDashError('Resource title and description are required.');
      return;
    }
    setResSaving(true);
    try {
      const msg = await saveCampusResource(editingResourceId, {
        title: resTitle,
        category: resCategory,
        date: resDate,
        url: resUrl,
        description: resDescription,
      });
      cancelEditResource();
      setFlash(msg);
      await onRefreshAll();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to save campus resource.');
    } finally {
      setResSaving(false);
    }
  };

  const handleDeleteResource = async (id: string) => {
    setDashError('');
    try {
      await deleteCampusResource(id);
      if (editingResourceId === id) cancelEditResource();
      setFlash('Campus resource deleted.');
      await onRefreshAll();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to delete campus resource.');
    }
  };

  // --- MULTI-PROVIDER ADMIN SIGN-IN GATE ---
  if (!user || user.role !== 'admin') {
    const isUnverifiedAdminEmail =
      user !== null &&
      !user.verified &&
      user.email.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

    return (
      <main className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-md items-center px-6 py-12">
        <div className="w-full rounded-xl border border-white/80 bg-white/92 p-8 shadow-xl backdrop-blur-md">
          <div className="flex items-start justify-between gap-4 border-b border-[#E5DEC9] pb-6">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#9A3412]">
                Administration Console
              </p>
              <h1 className="mt-1 font-serif text-2xl font-semibold text-[#1C1917]">
                Administrator Sign in
              </h1>
              <p className="mt-1 text-xs text-[#57534E]">
                {portalSettings.campusName} · {portalSettings.campusSubtitle}
              </p>
            </div>
            <CampusCrest className="h-11 w-11 shrink-0" />
          </div>

          {isUnverifiedAdminEmail ? (
            <div className="mt-5">
              <EmailVerificationNotice />
            </div>
          ) : (
            user &&
            user.role !== 'admin' && (
              <div className="mt-4 border border-[#D97706]/40 bg-[#D97706]/5 px-4 py-3 text-xs leading-relaxed text-[#9A3412]">
                Signed in as{' '}
                <span className="font-mono font-semibold">
                  {user.email || user.phoneNumber || user.name}
                </span>
                . Campus administrator authorization (
                <span className="font-mono">{BOOTSTRAPPED_ADMIN_EMAIL}</span> or an approved roster
                admin account) is required to unlock this console.
              </div>
            )
          )}

          {authError && (
            <div
              role="alert"
              className="mt-4 border border-[#9A3412]/40 bg-[#9A3412]/5 px-4 py-3 text-sm font-medium text-[#9A3412]"
            >
              {authError}
            </div>
          )}

          {!isUnverifiedAdminEmail && (
            <div className="mt-6 space-y-4">
              <SignInMethodsPanel variant="admin" onSignedIn={handleAdminSignedIn} />

              {user && (
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="w-full cursor-pointer border border-[#D6CEBE] bg-white px-4 py-2 text-xs font-semibold text-[#44403C] hover:border-[#1C1917]"
                >
                  Sign out
                </button>
              )}
            </div>
          )}
        </div>
      </main>
    );
  }

  // --- AUTHENTICATED ADMIN DASHBOARD ---
  const filteredEvents = events.filter((ev) => {
    const q = eventSearch.trim().toLowerCase();
    return (
      !q ||
      ev.title.toLowerCase().includes(q) ||
      ev.category.toLowerCase().includes(q) ||
      ev.venue.toLowerCase().includes(q)
    );
  });

  const filteredUsers = (overview?.users || []).filter((u) => {
    const matchesStatus = userFilter === 'all' || u.accessStatus === userFilter;
    const deptVal = (u.department || '').trim() || 'Not Specified';
    const matchesDept = userDeptFilter === 'all' || deptVal === userDeptFilter;
    const q = userSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.phoneNumber.toLowerCase().includes(q) ||
      deptVal.toLowerCase().includes(q);
    return matchesStatus && matchesDept && matchesSearch;
  });

  const missingPhotoCount = events.filter((e) => !e.image || !e.image.trim()).length;

  const filteredRegs = (overview?.registrations || []).filter((r) => {
    const matchesStatus = regStatusFilter === 'all' ? true : r.status === regStatusFilter;
    const isSports = isSportsEventCategory(r.event_category);
    const roleVal: ParticipantRole = isSports
      ? r.participant_role === 'Supporter'
        ? 'Supporter'
        : 'Player'
      : 'Participant';
    const matchesRole = regRoleFilter === 'all' ? true : roleVal === regRoleFilter;
    const q = regSearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      `${r.first_name} ${r.last_name}`.toLowerCase().includes(q) ||
      r.roll_number.toLowerCase().includes(q) ||
      r.department.toLowerCase().includes(q) ||
      r.event_title.toLowerCase().includes(q) ||
      r.email.toLowerCase().includes(q);
    return matchesStatus && matchesRole && matchesQuery;
  });

  const groupedStudents = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        fullName: string;
        rollNumber: string;
        department: string;
        semester: number;
        phone: string;
        email: string;
        passes: typeof filteredRegs;
      }
    >();

    for (const reg of filteredRegs) {
      const key = reg.user_id || `${reg.roll_number}__${reg.email}`.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.passes.push(reg);
      } else {
        map.set(key, {
          key,
          fullName: `${reg.first_name} ${reg.last_name}`.trim(),
          rollNumber: reg.roll_number,
          department: reg.department,
          semester: reg.semester,
          phone: reg.phone,
          email: reg.email,
          passes: [reg],
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.passes.length - a.passes.length);
  }, [filteredRegs]);

  const handleExportRegistrationsCsv = () => {
    const headers = [
      'Student Name',
      'Roll Number',
      'Department',
      'Semester',
      'Phone',
      'Email',
      'Event Title',
      'Event Category',
      'Participation Role',
      'Custom Form Fields',
      'Notes',
      'Status',
      'Registered At',
    ];
    const escapeCsv = (val: string | number) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredRegs.map((r) => {
      const isSports = isSportsEventCategory(r.event_category);
      const roleLabel = isSports
        ? r.participant_role === 'Supporter'
          ? 'Supporter'
          : 'Player'
        : 'Participant';
      const customSummary = Object.entries(r.custom_fields || {})
        .map(([k, v]) => `${k}: ${v}`)
        .join(' | ');
      return [
        `${r.first_name} ${r.last_name}`.trim(),
        r.roll_number,
        r.department,
        r.semester,
        r.phone,
        r.email,
        r.event_title,
        r.event_category,
        roleLabel,
        customSummary,
        r.notes || '',
        r.status,
        r.registration_date,
      ];
    });
    const csv = [headers.map(escapeCsv).join(','), ...rows.map((row) => row.map(escapeCsv).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `campus_connect_applicants_${todayYmd()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const availableEventCategories = Array.from(
    new Set([...portalSettings.eventCategories, ...events.map((e) => e.category)])
  );
  const availableNoticeCategories = Array.from(
    new Set([...portalSettings.noticeCategories, ...notices.map((n) => n.category)])
  );

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      {/* Admin Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
        className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-white/80 bg-white/92 p-6 shadow-md backdrop-blur-md sm:p-8"
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#9A3412]">
            Administration · {user.name}
          </p>
          <h1 className="mt-1 font-serif text-4xl font-semibold text-[#1C1917]">
            Campus Management Console
          </h1>
          <p className="mt-1 text-xs text-[#57534E]">
            Full control over events, co-admins, student passes, societies, device notifications,
            and campus contact settings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {(events.length < 10 || notices.length < 8) && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleLoadSampleData}
              className="cursor-pointer rounded-lg border border-[#1E3A8A] bg-white px-4 py-2.5 text-xs font-semibold text-[#1E3A8A] transition-colors hover:bg-[#1E3A8A]/5 disabled:opacity-60"
            >
              {seeding ? 'Loading Sample Data...' : 'Load Sample Campus Data'}
            </button>
          )}
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => setDashTab('campus-life')}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#D6CEBE] bg-white px-4 py-2.5 text-xs font-semibold text-[#1C1917] transition-colors hover:border-[#1E3A8A]"
          >
            <BellRing className="h-4 w-4 text-[#1E3A8A]" />
            Broadcast &amp; Campus Life
          </motion.button>
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => setDashTab('settings')}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#D6CEBE] bg-white px-4 py-2.5 text-xs font-semibold text-[#1C1917] transition-colors hover:border-[#1E3A8A]"
          >
            <Settings className="h-4 w-4 text-[#1E3A8A]" />
            Departments &amp; Settings
          </motion.button>
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={openCreateEvent}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0F2557] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#172554]"
          >
            <Plus className="h-4 w-4" />
            Add New Event
          </motion.button>
        </div>
      </motion.div>

      {/* Dark Blue KPI Summary Cards */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.03, ease: EASE_EDITORIAL }}
          whileHover={{ y: -3 }}
          onClick={() => setDashTab('events')}
          className="group relative cursor-pointer overflow-hidden rounded-xl border border-blue-800 bg-gradient-to-br from-[#0F2557] via-[#172554] to-[#1E3A8A] p-5 text-left text-white shadow-md transition-shadow hover:shadow-lg"
        >
          <span className="absolute inset-x-0 top-0 h-1 bg-sky-400" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
                Total Events
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-white">
                <AnimatedCounter value={overview?.metrics.totalEvents ?? events.length} />
              </p>
              <p className="mt-1 font-mono text-xs tabular-nums text-blue-100">
                {overview?.metrics.upcomingEvents ?? 0} upcoming · {overallSeatRatio}% filled
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-sky-300 transition-transform duration-200 group-hover:scale-110">
              <Calendar className="h-5 w-5" />
            </div>
          </div>
        </motion.button>

        <motion.button
          type="button"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.07, ease: EASE_EDITORIAL }}
          whileHover={{ y: -3 }}
          onClick={() => setDashTab('registrations')}
          className="group relative cursor-pointer overflow-hidden rounded-xl border border-blue-800 bg-gradient-to-br from-[#0F2557] via-[#172554] to-[#1E3A8A] p-5 text-left text-white shadow-md transition-shadow hover:shadow-lg"
        >
          <span className="absolute inset-x-0 top-0 h-1 bg-emerald-400" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
                Student Passes
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-white">
                <AnimatedCounter value={overview?.metrics.activeRegistrations ?? 0} />
              </p>
              <p className="mt-1 font-mono text-xs tabular-nums text-blue-100">
                {overview?.metrics.playerCount ?? 0} Sports Players · {overview?.metrics.supporterCount ?? 0} Supporters
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-emerald-300 transition-transform duration-200 group-hover:scale-110">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
        </motion.button>

        <motion.button
          type="button"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.11, ease: EASE_EDITORIAL }}
          whileHover={{ y: -3 }}
          onClick={() => setDashTab('users')}
          className="group relative cursor-pointer overflow-hidden rounded-xl border border-blue-800 bg-gradient-to-br from-[#0F2557] via-[#172554] to-[#1E3A8A] p-5 text-left text-white shadow-md transition-shadow hover:shadow-lg"
        >
          <span className="absolute inset-x-0 top-0 h-1 bg-amber-400" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
                Students &amp; Approvals
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-white">
                <AnimatedCounter value={overview?.metrics.totalUsers ?? 0} />
              </p>
              <p className="mt-1 font-mono text-xs tabular-nums text-blue-100">
                {overview?.metrics.pendingUsers ?? 0} pending · {overview?.metrics.blockedUsers ?? 0} blocked
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-amber-300 transition-transform duration-200 group-hover:scale-110">
              <Users className="h-5 w-5" />
            </div>
          </div>
        </motion.button>

        <motion.button
          type="button"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.15, ease: EASE_EDITORIAL }}
          whileHover={{ y: -3 }}
          onClick={() => setDashTab('notices')}
          className="group relative cursor-pointer overflow-hidden rounded-xl border border-blue-800 bg-gradient-to-br from-[#0F2557] via-[#172554] to-[#1E3A8A] p-5 text-left text-white shadow-md transition-shadow hover:shadow-lg"
        >
          <span className="absolute inset-x-0 top-0 h-1 bg-cyan-400" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
                Inquiries &amp; Reviews
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-white">
                <AnimatedCounter value={overview?.metrics.unreadMessages ?? 0} />
              </p>
              <p className="mt-1 font-mono text-xs tabular-nums text-blue-100">
                Unread msgs · Avg {overview?.metrics.avgRating ?? '—'} / 5
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-cyan-300 transition-transform duration-200 group-hover:scale-110">
              <MessageSquare className="h-5 w-5" />
            </div>
          </div>
        </motion.button>
      </div>

      {/* Dark Blue Animated Visual Analytics Graphs */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.12, ease: EASE_EDITORIAL }}
          className="rounded-xl border border-blue-800 bg-gradient-to-br from-[#0F2557] via-[#172554] to-[#1E3A8A] p-6 text-white shadow-md"
        >
          <div className="flex items-center justify-between gap-3 border-b border-blue-800/80 pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-sky-300">
                <BarChart3 className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-serif text-lg font-semibold text-white">
                  Events &amp; Capacity by Category
                </h2>
                <p className="text-xs text-sky-200">
                  Active events distribution across campus categories
                </p>
              </div>
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums text-sky-300">
              {events.length} Events
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {categoryBreakdown.entries.map((item, idx) => {
              const ratio = item.events / categoryBreakdown.maxCount;
              const barColor = BAR_COLORS[idx % BAR_COLORS.length];
              return (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">{item.label}</span>
                    <span className="font-mono tabular-nums text-blue-100">
                      {item.events} events · {item.seatsUsed}/{item.seatsCap} seats
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0B1B42]">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: Math.max(item.events > 0 ? 0.06 : 0, ratio) }}
                      transition={{
                        duration: 0.55,
                        delay: Math.min(idx * 0.05, 0.25),
                        ease: EASE_EDITORIAL,
                      }}
                      className={`h-full w-full origin-left rounded-full ${barColor}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.16, ease: EASE_EDITORIAL }}
          className="rounded-xl border border-blue-800 bg-gradient-to-br from-[#0F2557] via-[#172554] to-[#1E3A8A] p-6 text-white shadow-md"
        >
          <div className="flex items-center justify-between gap-3 border-b border-blue-800/80 pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-emerald-300">
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-serif text-lg font-semibold text-white">
                  Department Participation &amp; User Access
                </h2>
                <p className="text-xs text-sky-200">
                  {portalSettings.departments.length} active departments configured
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDashTab('settings')}
              className="cursor-pointer text-xs font-semibold text-sky-300 hover:text-white hover:underline"
            >
              Manage Depts
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {departmentBreakdown.entries.map((dept, idx) => {
              const ratio = dept.count / departmentBreakdown.maxCount;
              const barColor = BAR_COLORS[(idx + 1) % BAR_COLORS.length];
              const deptUsersCount =
                loggedInDeptBreakdown.entries.find((d) => d.label === dept.label)?.total || 0;
              return (
                <div key={dept.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">{dept.label}</span>
                    <span className="font-mono tabular-nums text-blue-100">
                      {deptUsersCount} logged-in · {dept.count} event passes
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0B1B42]">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: Math.max(dept.count > 0 ? 0.08 : 0.02, ratio) }}
                      transition={{
                        duration: 0.55,
                        delay: Math.min(idx * 0.05, 0.25),
                        ease: EASE_EDITORIAL,
                      }}
                      className={`h-full w-full origin-left rounded-full ${barColor}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Student Login & Participation Summary Bar */}
          <div className="mt-5 border-t border-blue-800/80 pt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white">Student Login Queue &amp; Mix</span>
              <span className="font-mono tabular-nums text-sky-200">
                {overview?.metrics.totalUsers ?? 0} accounts · {overview?.metrics.playerCount ?? 0}P /{' '}
                {overview?.metrics.supporterCount ?? 0}S
              </span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center font-mono text-xs tabular-nums">
              <div className="rounded-lg border border-blue-700 bg-[#0B1B42] px-2 py-2 text-emerald-300">
                <p className="text-base font-bold">
                  {(overview?.users || []).filter((u) => u.accessStatus === 'approved').length}
                </p>
                <p className="text-[11px] text-blue-100">Approved</p>
              </div>
              <div className="rounded-lg border border-blue-700 bg-[#0B1B42] px-2 py-2 text-amber-300">
                <p className="text-base font-bold">{overview?.metrics.pendingUsers ?? 0}</p>
                <p className="text-[11px] text-blue-100">Pending</p>
              </div>
              <div className="rounded-lg border border-blue-700 bg-[#0B1B42] px-2 py-2 text-rose-300">
                <p className="text-base font-bold">{overview?.metrics.blockedUsers ?? 0}</p>
                <p className="text-[11px] text-blue-100">Blocked</p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      <AnimatePresence>
        {flash && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mt-6 flex items-center justify-between rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
          >
            <span>{flash}</span>
            <button
              type="button"
              onClick={() => setFlash('')}
              aria-label="Dismiss notification"
              className="cursor-pointer p-1"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
        {dashError && (
          <motion.div
            role="alert"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mt-6 flex items-center justify-between rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
          >
            <span>{dashError}</span>
            <button
              type="button"
              onClick={() => setDashError('')}
              aria-label="Dismiss alert"
              className="cursor-pointer p-1"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Navigation Tabs */}
      <div className="mt-8 flex flex-wrap gap-1 rounded-xl border border-[#E5DEC9] bg-white/92 px-3 backdrop-blur-md">
        {(
          [
            { key: 'events', label: `Manage Events (${events.length})` },
            {
              key: 'users',
              label: `Users & Login Control (${overview?.users.length ?? 0})${
                overview?.metrics.pendingUsers ? ` · ${overview.metrics.pendingUsers} Pending` : ''
              }`,
            },
            {
              key: 'registrations',
              label: `Registrations (${overview?.registrations.length ?? 0})`,
            },
            {
              key: 'notices',
              label: `Notices & Inquiries (${notices.length} / ${overview?.messages.length ?? 0})`,
            },
            {
              key: 'campus-life',
              label: `Broadcast & Campus Life (${societies.length + resources.length})`,
            },
            { key: 'feedback', label: `Feedback (${overview?.feedback.length ?? 0})` },
            { key: 'settings', label: 'Portal & Settings' },
          ] as const
        ).map((tab) => {
          const active = dashTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setDashTab(tab.key)}
              className={`relative cursor-pointer whitespace-nowrap px-4 py-3.5 text-xs font-semibold transition-colors ${
                active ? 'text-[#1E3A8A]' : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {tab.label}
              {active && (
                <motion.span
                  layoutId="admin-tab-underline"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute right-0 bottom-0 left-0 h-0.5 bg-[#1E3A8A]"
                />
              )}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {/* TAB 1: MANAGE EVENTS */}
        {dashTab === 'events' && (
          <motion.section
            key="tab-events"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
            className="mt-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
                <input
                  type="text"
                  value={eventSearch}
                  onChange={(e) => setEventSearch(e.target.value)}
                  placeholder="Filter events by title, category, venue..."
                  className="w-full rounded-lg border border-[#D6CEBE] bg-white py-2 pr-4 pl-10 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={fixingImages}
                onClick={handleFixMissingImages}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-blue-800 bg-[#0F2557] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172554] disabled:opacity-60"
              >
                <ImagePlus className="h-4 w-4 text-sky-300" />
                {fixingImages
                  ? 'Updating Event Photos...'
                  : missingPhotoCount > 0
                    ? `Fix Missing Event Photos (${missingPhotoCount})`
                    : 'Verify Event Cover Photos'}
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E5DEC9] bg-white">
              <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5DEC9] bg-[#FAF7F0] text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                    <th className="px-5 py-3.5">Title &amp; Venue</th>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5">Date</th>
                    <th className="px-5 py-3.5 text-right">Registered</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EAE0]">
                  {filteredEvents.map((ev) => (
                    <tr key={ev.id} className="hover:bg-[#FBF9F5]">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-[#1C1917]">{ev.title}</p>
                        <p className="mt-0.5 text-xs text-[#78716C]">{ev.venue}</p>
                      </td>
                      <td className="px-5 py-4 text-xs font-medium text-[#44403C]">
                        {ev.category}
                      </td>
                      <td className="px-5 py-4 font-mono text-xs tabular-nums text-[#44403C]">
                        {formatDateDisplay(ev.event_date)}
                      </td>
                      <td className="px-5 py-4 text-right font-mono text-xs tabular-nums font-medium text-[#1C1917]">
                        {ev.registered_count} / {ev.participant_limit}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {confirmDeleteEventId === ev.id ? (
                          <div className="inline-flex items-center gap-2">
                            <span className="text-xs text-[#9A3412]">
                              Delete event &amp; passes?
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteEvent(ev.id)}
                              className="cursor-pointer bg-[#9A3412] px-2.5 py-1 text-xs font-semibold text-white"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteEventId(null)}
                              className="cursor-pointer border border-[#D6CEBE] bg-white px-2.5 py-1 text-xs text-[#44403C]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => openEditEvent(ev)}
                              className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteEventId(ev.id)}
                              className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#9A3412] hover:underline"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.section>
        )}

        {/* TAB 2: USERS & LOGIN CONTROL */}
        {dashTab === 'users' && (
          <motion.section
            key="tab-users"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
            className="mt-6 space-y-4"
          >
            <div className="flex flex-col gap-3 rounded-xl border border-[#E5DEC9] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                  Student Logins &amp; Access Approval
                </h2>
                <p className="mt-0.5 text-xs text-[#57534E]">
                  Every verified account appears here. Approve, hold on pending, or block login
                  access at any time.
                </p>
              </div>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[#E5DEC9] bg-[#FAF7F0] px-3.5 py-2 text-xs font-semibold text-[#1C1917]">
                <input
                  type="checkbox"
                  checked={settingsDraft.requireUserApproval}
                  disabled={settingsSaving}
                  onChange={(e) => {
                    const updated = { ...settingsDraft, requireUserApproval: e.target.checked };
                    setSettingsDraft(updated);
                    void handleSavePortalSettings(undefined, updated);
                  }}
                />
                Require Admin approval for new logins
              </label>
            </div>

            {/* Dark Blue Logged-in Students by Department Card */}
            <div className="rounded-xl border border-blue-800 bg-gradient-to-br from-[#0F2557] via-[#172554] to-[#1E3A8A] p-5 text-white shadow-md">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-800/80 pb-3">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-sky-300" />
                  <h3 className="font-serif text-lg font-semibold text-white">
                    Logged-in Students by Department
                  </h3>
                </div>
                <span className="font-mono text-xs font-semibold tabular-nums text-sky-200">
                  {loggedInDeptBreakdown.totalStudents} Total Students
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {loggedInDeptBreakdown.entries.map((entry, idx) => (
                  <button
                    key={entry.label}
                    type="button"
                    onClick={() =>
                      setUserDeptFilter((prev) => (prev === entry.label ? 'all' : entry.label))
                    }
                    className={`cursor-pointer rounded-lg border p-3.5 text-left transition-all ${
                      userDeptFilter === entry.label
                        ? 'border-sky-300 bg-[#1E3A8A] ring-1 ring-sky-300'
                        : 'border-blue-700/80 bg-[#0B1B42] hover:border-sky-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-white">
                        {entry.label}
                      </span>
                      <span className="font-mono text-lg font-bold tabular-nums text-sky-300">
                        {entry.total}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] tabular-nums text-blue-100">
                      {entry.approved} approved · {entry.pending} pending
                    </p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full ${BAR_COLORS[idx % BAR_COLORS.length]}`}
                        style={{
                          width: `${Math.max(entry.total > 0 ? 12 : 0, Math.round((entry.total / loggedInDeptBreakdown.maxCount) * 100))}%`,
                        }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { key: 'all', label: `All (${overview?.users.length ?? 0})` },
                    { key: 'pending', label: `Pending (${overview?.metrics.pendingUsers ?? 0})` },
                    {
                      key: 'approved',
                      label: `Approved (${(overview?.users || []).filter((u) => u.accessStatus === 'approved').length})`,
                    },
                    { key: 'blocked', label: `Blocked (${overview?.metrics.blockedUsers ?? 0})` },
                  ] as const
                ).map((f) => {
                  const active = userFilter === f.key;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setUserFilter(f.key)}
                      className={`relative cursor-pointer rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[#1E3A8A] text-white'
                          : 'border-[#E5DEC9] bg-white text-[#44403C] hover:border-[#1C1917]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="admin-user-filter"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-lg bg-[#1E3A8A]"
                        />
                      )}
                      <span className="relative z-10">{f.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter users by department"
                  value={userDeptFilter}
                  onChange={(e) => setUserDeptFilter(e.target.value)}
                  className="rounded-lg border border-[#D6CEBE] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none"
                >
                  <option value="all">All Departments</option>
                  {loggedInDeptBreakdown.entries.map((d) => (
                    <option key={d.label} value={d.label}>
                      {d.label} ({d.total})
                    </option>
                  ))}
                </select>

                <div className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email, dept..."
                    className="w-full rounded-lg border border-[#D6CEBE] bg-white py-1.5 pr-4 pl-9 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E5DEC9] bg-white">
              {dashLoading ? (
                <p className="p-6 text-sm text-[#78716C]">Loading users...</p>
              ) : filteredUsers.length === 0 ? (
                <p className="p-8 text-center text-sm text-[#57534E]">
                  No user accounts match this filter yet.
                </p>
              ) : (
                <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E5DEC9] bg-[#FAF7F0] text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                      <th className="px-5 py-3.5">User &amp; Department</th>
                      <th className="px-5 py-3.5">Contact &amp; Method</th>
                      <th className="px-5 py-3.5">Last Login</th>
                      <th className="px-5 py-3.5">Access Status</th>
                      <th className="px-5 py-3.5 text-right">Login Control</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EAE0]">
                    {filteredUsers.map((u) => {
                      const isPrimaryAdmin =
                        u.email.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL ||
                        u.uid === user.id;
                      const isCoAdmin = u.role === 'admin' && !isPrimaryAdmin;
                      const busy = busyUserId === u.uid;

                      return (
                        <tr key={u.uid} className="hover:bg-[#FBF9F5]">
                          <td className="px-5 py-4">
                            <p className="font-semibold text-[#1C1917]">{u.name}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[11px] text-[#78716C]">
                                {u.role === 'admin' ? 'Administrator' : 'Student'} ·{' '}
                                {u.uid.slice(0, 8)}
                              </span>
                              {u.department && (
                                <span className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#1E3A8A] dark:border-blue-800 dark:bg-blue-950/60 dark:text-sky-300">
                                  {u.department}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <p className="font-mono text-xs text-[#1C1917]">
                              {u.email || u.phoneNumber || '—'}
                            </p>
                            <p className="mt-0.5 text-xs text-[#78716C]">
                              Sign-in: {formatProviderLabel(u.providerId)}
                            </p>
                          </td>
                          <td className="px-5 py-4 font-mono text-xs tabular-nums text-[#57534E]">
                            {u.lastLoginAt ? formatDateDisplay(u.lastLoginAt.slice(0, 10)) : '—'}
                          </td>
                          <td className="px-5 py-4">
                            {u.accessStatus === 'approved' && (
                              <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                <ShieldCheck className="h-3.5 w-3.5" />
                                Approved
                              </span>
                            )}
                            {u.accessStatus === 'pending' && (
                              <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                <Clock className="h-3.5 w-3.5" />
                                Pending
                              </span>
                            )}
                            {u.accessStatus === 'blocked' && (
                              <span className="inline-flex items-center gap-1 rounded border border-rose-300 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                                <Ban className="h-3.5 w-3.5" />
                                Blocked
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4 text-right">
                            {isPrimaryAdmin ? (
                              <span className="font-mono text-xs text-[#78716C]">
                                {u.uid === user.id ? 'Current Admin' : 'Primary Admin'}
                              </span>
                            ) : isCoAdmin ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleToggleAdminRole(u, false)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                              >
                                <ShieldOff className="h-3.5 w-3.5" />
                                Remove Admin
                              </button>
                            ) : confirmDeleteUserId === u.uid ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleDeleteUser(u.uid)}
                                  className="cursor-pointer rounded bg-rose-700 px-2.5 py-1 text-xs font-semibold text-white"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserId(null)}
                                  className="cursor-pointer rounded border border-[#D6CEBE] px-2.5 py-1 text-xs text-[#44403C]"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                {u.accessStatus !== 'approved' && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleUserStatusChange(u, 'approved')}
                                    className="cursor-pointer rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                                  >
                                    Approve Login
                                  </button>
                                )}
                                {u.accessStatus !== 'pending' && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleUserStatusChange(u, 'pending')}
                                    className="cursor-pointer rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 disabled:opacity-50 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
                                  >
                                    Hold Pending
                                  </button>
                                )}
                                {u.accessStatus !== 'blocked' && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleUserStatusChange(u, 'blocked')}
                                    className="cursor-pointer rounded bg-rose-700 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-rose-800 disabled:opacity-50"
                                  >
                                    Block
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleToggleAdminRole(u, true)}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded bg-[#0F2557] px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#172554] disabled:opacity-50"
                                >
                                  <ShieldPlus className="h-3.5 w-3.5 text-sky-300" />
                                  Make Admin
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setConfirmDeleteUserId(u.uid)}
                                  aria-label={`Delete ${u.name}`}
                                  className="cursor-pointer rounded p-1 text-[#78716C] hover:text-[#9A3412]"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </motion.section>
        )}

        {/* TAB 3: REGISTRATIONS & SEPARATE PER-STUDENT APPLICANTS */}
        {dashTab === 'registrations' && (
          <motion.section
            key="tab-regs"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
            className="mt-6 space-y-5"
          >
            {/* Dark Blue Summary Strip for Applicants */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-blue-800 bg-gradient-to-br from-[#0F2557] via-[#172554] to-[#1E3A8A] p-4 text-white">
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
                  Separate Student Applicants
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                  {groupedStudents.length} Students
                </p>
                <p className="text-xs text-blue-100">Showing individual student records</p>
              </div>
              <div className="rounded-xl border border-blue-800 bg-gradient-to-br from-[#0F2557] via-[#172554] to-[#1E3A8A] p-4 text-white">
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
                  Sports Players
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-300">
                  {
                    filteredRegs.filter(
                      (r) =>
                        isSportsEventCategory(r.event_category) &&
                        (r.participant_role || 'Player') === 'Player'
                    ).length
                  }
                </p>
                <p className="text-xs text-blue-100">Sports events active players</p>
              </div>
              <div className="rounded-xl border border-blue-800 bg-gradient-to-br from-[#0F2557] via-[#172554] to-[#1E3A8A] p-4 text-white">
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
                  Sports Supporters
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-sky-300">
                  {
                    filteredRegs.filter(
                      (r) =>
                        isSportsEventCategory(r.event_category) &&
                        r.participant_role === 'Supporter'
                    ).length
                  }
                </p>
                <p className="text-xs text-blue-100">Sports events cheering / audience passes</p>
              </div>
            </div>

            {/* Filter Controls + View Switcher + Customize Form + Export CSV */}
            <div className="flex flex-col gap-3 rounded-xl border border-[#E5DEC9] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { key: 'all', label: 'All Statuses' },
                      { key: 'cancel_requested', label: 'Pending Cancellations' },
                      { key: 'confirmed', label: 'Confirmed' },
                      { key: 'cancelled', label: 'Cancelled' },
                    ] as const
                  ).map((f) => {
                    const active = regStatusFilter === f.key;
                    return (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => setRegStatusFilter(f.key)}
                        className={`relative cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-[#1E3A8A] bg-[#0F2557] text-white'
                            : 'border-[#E5DEC9] bg-white text-[#44403C] hover:border-[#1C1917]'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center rounded-lg border border-[#E5DEC9] bg-[#FAF7F0] p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setRegViewMode('per-student')}
                      className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold transition-colors ${
                        regViewMode === 'per-student'
                          ? 'bg-[#0F2557] text-white'
                          : 'text-[#57534E]'
                      }`}
                    >
                      Per-Student Cards ({groupedStudents.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegViewMode('table')}
                      className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold transition-colors ${
                        regViewMode === 'table' ? 'bg-[#0F2557] text-white' : 'text-[#57534E]'
                      }`}
                    >
                      Table View ({filteredRegs.length})
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setDashTab('settings');
                      setTimeout(() => {
                        document
                          .getElementById('reg-form-builder')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }, 150);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#1E3A8A] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1E3A8A] transition-colors hover:bg-[#1E3A8A]/5"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Customize Form Rows &amp; Boxes
                  </button>

                  <button
                    type="button"
                    disabled={filteredRegs.length === 0}
                    onClick={handleExportRegistrationsCsv}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-800 bg-[#0F2557] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#172554] disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5 text-sky-300" />
                    Export CSV
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3 border-t border-[#F0EAE0] pt-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 sm:max-w-sm">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
                  <input
                    type="text"
                    value={regSearch}
                    onChange={(e) => setRegSearch(e.target.value)}
                    placeholder="Search student name, roll no, dept, event..."
                    className="w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] py-1.5 pr-4 pl-9 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-semibold text-[#57534E]">Role:</span>
                  {(['all', 'Player', 'Supporter', 'Participant'] as const).map((rKey) => (
                    <button
                      key={rKey}
                      type="button"
                      onClick={() => setRegRoleFilter(rKey)}
                      className={`cursor-pointer rounded border px-2.5 py-1 font-semibold transition-colors ${
                        regRoleFilter === rKey
                          ? 'border-[#0F2557] bg-[#0F2557] text-white'
                          : 'border-[#D6CEBE] bg-white text-[#44403C]'
                      }`}
                    >
                      {rKey === 'all' ? 'All Roles' : rKey}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {dashLoading ? (
              <div className="rounded-xl border border-[#E5DEC9] bg-white p-6 text-sm text-[#78716C]">
                Loading registrations...
              </div>
            ) : filteredRegs.length === 0 ? (
              <div className="rounded-xl border border-[#E5DEC9] bg-white p-8 text-center text-sm text-[#57534E]">
                No registrations match the selected filters.
              </div>
            ) : regViewMode === 'per-student' ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {groupedStudents.map((stu) => (
                  <div
                    key={stu.key}
                    className="flex flex-col overflow-hidden rounded-xl border border-blue-800/40 bg-white shadow-sm"
                  >
                    {/* Dark Blue Student Card Header */}
                    <div className="flex flex-wrap items-start justify-between gap-3 bg-gradient-to-r from-[#0F2557] to-[#1E3A8A] px-5 py-4 text-white">
                      <div>
                        <h3 className="font-serif text-lg font-semibold text-white">
                          {stu.fullName}
                        </h3>
                        <p className="mt-0.5 font-mono text-xs text-sky-200">
                          {stu.rollNumber} · {stu.department} · Semester {stu.semester}
                        </p>
                      </div>
                      <span className="rounded bg-white/15 px-2.5 py-1 font-mono text-xs font-semibold text-sky-100">
                        {stu.passes.length} {stu.passes.length === 1 ? 'Event' : 'Events'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 border-b border-[#F0EAE0] bg-[#FAF7F0] px-5 py-2 font-mono text-xs text-[#44403C]">
                      <span>Phone: {stu.phone}</span>
                      <span>Email: {stu.email || '—'}</span>
                    </div>

                    <div className="divide-y divide-[#F0EAE0] p-4">
                      {stu.passes.map((reg) => {
                        const isSports = isSportsEventCategory(reg.event_category);
                        const roleVal: ParticipantRole = isSports
                          ? reg.participant_role === 'Supporter'
                            ? 'Supporter'
                            : 'Player'
                          : 'Participant';
                        const nextRole: ParticipantRole =
                          roleVal === 'Player' ? 'Supporter' : 'Player';
                        const isBusy = busyRegId === reg.id;
                        const customEntries = Object.entries(reg.custom_fields || {});

                        return (
                          <div key={reg.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <p className="text-sm font-semibold text-[#1C1917]">
                                  {reg.event_title}
                                </p>
                                <p className="font-mono text-[11px] text-[#78716C]">
                                  {reg.event_category} · Applied{' '}
                                  {formatDateDisplay(reg.registration_date.slice(0, 10))} ·{' '}
                                  <span
                                    className={
                                      reg.status === 'confirmed'
                                        ? 'font-semibold text-[#14532D]'
                                        : reg.status === 'cancel_requested'
                                          ? 'font-semibold text-[#9A3412]'
                                          : 'text-[#78716C]'
                                    }
                                  >
                                    {reg.status === 'cancel_requested'
                                      ? 'Cancel Requested'
                                      : reg.status}
                                  </span>
                                </p>
                              </div>

                              <div className="flex items-center gap-2">
                                {isSports ? (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleSwitchRegRole(reg.id, nextRole)}
                                    title={`Click to switch to ${nextRole}`}
                                    className={`inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50 ${
                                      roleVal === 'Player'
                                        ? 'bg-[#0F2557] text-white hover:bg-[#172554]'
                                        : 'border border-blue-700 bg-blue-50 text-[#0F2557] hover:bg-blue-100'
                                    }`}
                                  >
                                    <Trophy className="h-3 w-3" />
                                    {roleVal}
                                  </button>
                                ) : (
                                  <span className="inline-flex items-center rounded border border-[#D6CEBE] bg-[#FAF7F0] px-2.5 py-1 text-xs font-semibold text-[#57534E]">
                                    Participant
                                  </span>
                                )}
                              </div>
                            </div>

                            {customEntries.length > 0 && (
                              <div className="flex flex-wrap gap-x-4 gap-y-1 rounded border border-[#EFE9DC] bg-[#FAF7F0] px-3 py-1.5 text-xs text-[#44403C]">
                                {customEntries.map(([k, v]) => (
                                  <span key={k}>
                                    <strong className="text-[#1C1917]">{k}:</strong> {v}
                                  </span>
                                ))}
                              </div>
                            )}

                            {reg.notes && (
                              <p className="text-xs italic text-[#57534E]">Note: {reg.notes}</p>
                            )}

                            {reg.status === 'cancel_requested' && (
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleCancellationDecision(
                                      reg.id,
                                      reg.event_id,
                                      reg.status,
                                      'approve'
                                    )
                                  }
                                  className="cursor-pointer rounded bg-[#9A3412] px-3 py-1 text-xs font-semibold text-white hover:bg-[#7C2D12] disabled:opacity-50"
                                >
                                  Approve Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleCancellationDecision(
                                      reg.id,
                                      reg.event_id,
                                      reg.status,
                                      'reject'
                                    )
                                  }
                                  className="cursor-pointer rounded border border-[#D6CEBE] bg-white px-3 py-1 text-xs font-semibold text-[#1C1917] disabled:opacity-50"
                                >
                                  Keep Pass
                                </button>
                              </div>
                            )}

                            {reg.status === 'confirmed' && (
                              <div className="flex items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleDirectSeatChange(
                                      reg.id,
                                      reg.event_id,
                                      reg.status,
                                      'cancel'
                                    )
                                  }
                                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#9A3412]/40 bg-[#9A3412]/10 px-3 py-1 text-xs font-semibold text-[#9A3412] transition-colors hover:bg-[#9A3412] hover:text-white disabled:opacity-50"
                                >
                                  <Ban className="h-3 w-3" />
                                  Cancel Seat
                                </button>
                              </div>
                            )}

                            {reg.status === 'cancelled' && (
                              <div className="flex items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleDirectSeatChange(
                                      reg.id,
                                      reg.event_id,
                                      reg.status,
                                      'restore'
                                    )
                                  }
                                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-emerald-600/40 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-600 hover:text-white disabled:opacity-50 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                  Restore Seat
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#E5DEC9] bg-white">
                <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E5DEC9] bg-[#FAF7F0] text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                      <th className="px-5 py-3.5">Student</th>
                      <th className="px-5 py-3.5">Roll &amp; Dept</th>
                      <th className="px-5 py-3.5">Event</th>
                      <th className="px-5 py-3.5">Role</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EAE0]">
                    {filteredRegs.map((reg) => {
                      const isSports = isSportsEventCategory(reg.event_category);
                      const roleVal: ParticipantRole = isSports
                        ? reg.participant_role === 'Supporter'
                          ? 'Supporter'
                          : 'Player'
                        : 'Participant';
                      const nextRole: ParticipantRole =
                        roleVal === 'Player' ? 'Supporter' : 'Player';
                      const customEntries = Object.entries(reg.custom_fields || {});
                      return (
                        <tr key={reg.id} className="hover:bg-[#FBF9F5]">
                          <td className="px-5 py-4">
                            <p className="font-semibold text-[#1C1917]">
                              {reg.first_name} {reg.last_name}
                            </p>
                            <p className="mt-0.5 font-mono text-xs text-[#78716C]">{reg.phone}</p>
                          </td>
                          <td className="px-5 py-4">
                            <p className="font-mono text-xs font-medium text-[#1C1917]">
                              {reg.roll_number}
                            </p>
                            <p className="mt-0.5 text-xs text-[#57534E]">
                              {reg.department} · Semester {reg.semester}
                            </p>
                          </td>
                          <td className="px-5 py-4">
                            <p className="font-medium text-[#1C1917]">{reg.event_title}</p>
                            <p className="mt-0.5 text-[11px] text-[#78716C]">{reg.event_category}</p>
                            {customEntries.length > 0 && (
                              <p className="mt-1 text-xs text-[#44403C]">
                                {customEntries.map(([k, v]) => `${k}: ${v}`).join(' · ')}
                              </p>
                            )}
                            {reg.notes && (
                              <p className="mt-0.5 text-xs italic text-[#78716C]">
                                Note: {reg.notes}
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            {isSports ? (
                              <button
                                type="button"
                                disabled={busyRegId === reg.id}
                                onClick={() => handleSwitchRegRole(reg.id, nextRole)}
                                title={`Click to switch to ${nextRole}`}
                                className={`cursor-pointer rounded px-2.5 py-1 text-xs font-semibold ${
                                  roleVal === 'Player'
                                    ? 'bg-[#0F2557] text-white'
                                    : 'border border-blue-700 bg-blue-50 text-[#0F2557]'
                                }`}
                              >
                                {roleVal}
                              </button>
                            ) : (
                              <span className="inline-flex rounded border border-[#D6CEBE] bg-[#FAF7F0] px-2.5 py-1 text-xs font-semibold text-[#57534E]">
                                Participant
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4 text-xs font-semibold">
                            {reg.status === 'confirmed' && (
                              <span className="text-[#14532D]">Confirmed</span>
                            )}
                            {reg.status === 'cancel_requested' && (
                              <span className="text-[#9A3412]">Cancellation Requested</span>
                            )}
                            {reg.status === 'cancelled' && (
                              <span className="text-[#78716C]">Cancelled</span>
                            )}
                          </td>
                          <td className="px-5 py-4 text-right">
                            {reg.status === 'cancel_requested' ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busyRegId === reg.id}
                                  onClick={() =>
                                    handleCancellationDecision(
                                      reg.id,
                                      reg.event_id,
                                      reg.status,
                                      'approve'
                                    )
                                  }
                                  className="cursor-pointer rounded bg-[#9A3412] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#7C2D12] disabled:opacity-50"
                                >
                                  Approve Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={busyRegId === reg.id}
                                  onClick={() =>
                                    handleCancellationDecision(
                                      reg.id,
                                      reg.event_id,
                                      reg.status,
                                      'reject'
                                    )
                                  }
                                  className="cursor-pointer rounded border border-[#D6CEBE] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1917] disabled:opacity-50"
                                >
                                  Keep Pass
                                </button>
                              </div>
                            ) : reg.status === 'confirmed' ? (
                              <button
                                type="button"
                                disabled={busyRegId === reg.id}
                                onClick={() =>
                                  handleDirectSeatChange(
                                    reg.id,
                                    reg.event_id,
                                    reg.status,
                                    'cancel'
                                  )
                                }
                                className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#9A3412]/40 bg-[#9A3412]/10 px-3 py-1.5 text-xs font-semibold text-[#9A3412] transition-colors hover:bg-[#9A3412] hover:text-white disabled:opacity-50"
                              >
                                <Ban className="h-3.5 w-3.5" />
                                Cancel Seat
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busyRegId === reg.id}
                                onClick={() =>
                                  handleDirectSeatChange(
                                    reg.id,
                                    reg.event_id,
                                    reg.status,
                                    'restore'
                                  )
                                }
                                className="inline-flex cursor-pointer items-center gap-1 rounded border border-emerald-600/40 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-600 hover:text-white disabled:opacity-50 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Restore Seat
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </motion.section>
        )}

        {/* TAB 4: NOTICES & INQUIRIES */}
        {dashTab === 'notices' && (
          <motion.section
            key="tab-notices"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
            className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12"
          >
            <div className="space-y-6 lg:col-span-5">
              <form
                onSubmit={handleSaveNotice}
                className="space-y-4 rounded-xl border border-[#E5DEC9] bg-white p-6"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                    {editingNoticeId ? 'Edit Campus Notice' : 'Publish Campus Notice'}
                  </h2>
                  {editingNoticeId && (
                    <button
                      type="button"
                      onClick={cancelEditNotice}
                      className="cursor-pointer text-xs font-semibold text-[#9A3412] hover:underline"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div>
                  <label htmlFor="ntc-title" className="block text-xs font-semibold text-[#1C1917]">
                    Notice Title
                  </label>
                  <input
                    id="ntc-title"
                    type="text"
                    required
                    value={noticeTitle}
                    onChange={(e) => setNoticeTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ntc-cat" className="block text-xs font-semibold text-[#1C1917]">
                      Category
                    </label>
                    <select
                      id="ntc-cat"
                      value={noticeCategory}
                      onChange={(e) => setNoticeCategory(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                    >
                      {availableNoticeCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ntc-auth" className="block text-xs font-semibold text-[#1C1917]">
                      Issuing Office
                    </label>
                    <input
                      id="ntc-auth"
                      type="text"
                      value={noticeAuthor}
                      onChange={(e) => setNoticeAuthor(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="ntc-sum" className="block text-xs font-semibold text-[#1C1917]">
                    Summary
                  </label>
                  <textarea
                    id="ntc-sum"
                    rows={3}
                    required
                    value={noticeSummary}
                    onChange={(e) => setNoticeSummary(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#1C1917]">
                  <input
                    type="checkbox"
                    checked={noticePinned}
                    onChange={(e) => setNoticePinned(e.target.checked)}
                  />
                  Pin notice to top of Notice Board
                </label>

                <button
                  type="submit"
                  disabled={noticeSaving}
                  className="w-full cursor-pointer rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#172554] disabled:opacity-60"
                >
                  {noticeSaving
                    ? 'Saving...'
                    : editingNoticeId
                      ? 'Save Notice Changes'
                      : 'Publish Notice'}
                </button>
              </form>

              <div className="divide-y divide-[#E5DEC9] rounded-xl border border-[#E5DEC9] bg-white">
                {notices.map((n) => (
                  <div key={n.id} className="flex items-start justify-between gap-3 p-4">
                    <div>
                      <p className="text-xs font-semibold text-[#1E3A8A]">
                        {n.category} · {formatDateDisplay(n.date)}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-[#1C1917]">{n.title}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditNotice(n)}
                        aria-label={`Edit notice ${n.title}`}
                        className="cursor-pointer rounded p-1 text-[#1E3A8A] hover:bg-[#1E3A8A]/10"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteNotice(n.id)}
                        aria-label={`Delete notice ${n.title}`}
                        className="cursor-pointer rounded p-1 text-[#9A3412] hover:bg-[#9A3412]/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-xl border border-[#E5DEC9] bg-white">
                <div className="border-b border-[#E5DEC9] bg-[#FAF7F0] px-6 py-4">
                  <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                    Student Inquiries &amp; Messages
                  </h2>
                </div>

                {!overview || overview.messages.length === 0 ? (
                  <p className="p-8 text-center text-sm text-[#57534E]">
                    No contact inquiries received yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E5DEC9]">
                    {overview.messages.map((msg) => (
                      <div key={msg.id} className="p-6">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs text-[#78716C]">
                              <span className="font-semibold text-[#1C1917]">{msg.name}</span> ·{' '}
                              <span className="font-mono">{msg.email}</span>
                            </p>
                            <h3 className="mt-1 font-serif text-lg font-semibold text-[#1C1917]">
                              {msg.subject}
                            </h3>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleMessageStatus(
                                  msg.id,
                                  msg.status === 'unread' ? 'resolved' : 'unread'
                                )
                              }
                              className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2.5 py-1 text-xs font-semibold ${
                                msg.status === 'resolved'
                                  ? 'border-[#14532D]/30 bg-[#14532D]/5 text-[#14532D]'
                                  : 'border-[#D6CEBE] bg-white text-[#9A3412]'
                              }`}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {msg.status === 'resolved' ? 'Resolved' : 'Mark Resolved'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMessage(msg.id)}
                              aria-label="Delete message"
                              className="cursor-pointer p-1 text-[#78716C] hover:text-[#9A3412]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-[#44403C]">{msg.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.section>
        )}

        {/* TAB 5: BROADCAST DEVICE ALERTS & CAMPUS LIFE MANAGEMENT */}
        {dashTab === 'campus-life' && (
          <motion.section
            key="tab-campus-life"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
            className="mt-6 space-y-8"
          >
            {/* 1. Live Device Notification Broadcaster */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handlePublishBroadcast}
                className="space-y-4 rounded-xl border border-blue-800 bg-gradient-to-br from-[#0F2557] via-[#172554] to-[#1E3A8A] p-6 text-white shadow-md lg:col-span-5"
              >
                <div className="flex items-center gap-2.5 border-b border-blue-800/80 pb-3">
                  <Megaphone className="h-5 w-5 text-sky-300" />
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-white">
                      Push Live Website Update
                    </h2>
                    <p className="text-xs text-sky-200">
                      Notifies all signed-in student devices instantly
                    </p>
                  </div>
                </div>

                <div>
                  <label htmlFor="upd-title" className="block text-xs font-semibold text-sky-100">
                    Update Title
                  </label>
                  <input
                    id="upd-title"
                    type="text"
                    required
                    value={updateTitle}
                    onChange={(e) => setUpdateTitle(e.target.value)}
                    placeholder="e.g., Spring Sports Gala Schedule Updated"
                    className="mt-1 w-full rounded-lg border border-blue-700 bg-[#0B1B42] px-3 py-2 text-sm text-white placeholder:text-blue-300/60 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="upd-type" className="block text-xs font-semibold text-sky-100">
                      Alert Type
                    </label>
                    <select
                      id="upd-type"
                      value={updateType}
                      onChange={(e) => setUpdateType(e.target.value as CampusUpdate['type'])}
                      className="mt-1 w-full rounded-lg border border-blue-700 bg-[#0B1B42] px-3 py-2 text-sm text-white"
                    >
                      <option value="announcement">Announcement</option>
                      <option value="event">Event</option>
                      <option value="notice">Notice</option>
                      <option value="society">Society</option>
                      <option value="resource">Resource</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="upd-page" className="block text-xs font-semibold text-sky-100">
                      Destination Page
                    </label>
                    <select
                      id="upd-page"
                      value={updateTargetPage}
                      onChange={(e) => setUpdateTargetPage(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-blue-700 bg-[#0B1B42] px-3 py-2 text-sm text-white"
                    >
                      <option value="events">Events Page</option>
                      <option value="notices">Notices Page</option>
                      <option value="campus-life">Campus Life</option>
                      <option value="home">Home Page</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="upd-body" className="block text-xs font-semibold text-sky-100">
                    Alert Message
                  </label>
                  <textarea
                    id="upd-body"
                    rows={3}
                    required
                    value={updateBody}
                    onChange={(e) => setUpdateBody(e.target.value)}
                    placeholder="Short message displayed on student phones and browsers..."
                    className="mt-1 w-full rounded-lg border border-blue-700 bg-[#0B1B42] px-3 py-2 text-sm text-white placeholder:text-blue-300/60 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={updateSending}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-sky-400 px-4 py-2.5 text-xs font-bold text-[#0F2557] transition-colors hover:bg-sky-300 disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  {updateSending ? 'Sending Device Alert...' : 'Send Device Alert Now'}
                </button>
              </form>

              <div className="rounded-xl border border-[#E5DEC9] bg-white lg:col-span-7">
                <div className="flex items-center justify-between border-b border-[#E5DEC9] bg-[#FAF7F0] px-6 py-4">
                  <div className="flex items-center gap-2">
                    <BellRing className="h-4 w-4 text-[#1E3A8A]" />
                    <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                      Recent Pushed Website Alerts ({updatesFeed.length})
                    </h3>
                  </div>
                </div>
                {updatesFeed.length === 0 ? (
                  <p className="p-8 text-center text-sm text-[#57534E]">
                    No broadcasts sent yet. Creating events, notices, societies, or sending a manual
                    broadcast will push live alerts here.
                  </p>
                ) : (
                  <div className="max-h-96 divide-y divide-[#F0EAE0] overflow-y-auto">
                    {updatesFeed.map((upd) => (
                      <div key={upd.id} className="flex items-start justify-between gap-4 p-4">
                        <div>
                          <p className="font-mono text-[11px] uppercase tracking-wider text-[#1E3A8A]">
                            {upd.type} · {formatDateDisplay(upd.created_at.slice(0, 10))}
                          </p>
                          <p className="mt-0.5 text-sm font-semibold text-[#1C1917]">{upd.title}</p>
                          <p className="mt-0.5 text-xs text-[#44403C]">{upd.body}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteBroadcast(upd.id)}
                          aria-label={`Delete alert ${upd.title}`}
                          className="cursor-pointer rounded p-1 text-[#9A3412] hover:bg-[#9A3412]/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 2. Manage Campus Societies & Clubs */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleSaveSociety}
                className="space-y-4 rounded-xl border border-[#E5DEC9] bg-white p-6 lg:col-span-5"
              >
                <div className="flex items-center justify-between border-b border-[#F0EAE0] pb-3">
                  <h3 className="font-serif text-xl font-semibold text-[#1C1917]">
                    {editingSocietyId ? 'Edit Student Society' : 'Add Student Society'}
                  </h3>
                  {editingSocietyId && (
                    <button
                      type="button"
                      onClick={cancelEditSociety}
                      className="cursor-pointer text-xs font-semibold text-[#9A3412] hover:underline"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div>
                  <label htmlFor="soc-name" className="block text-xs font-semibold text-[#1C1917]">
                    Society Name
                  </label>
                  <input
                    id="soc-name"
                    type="text"
                    required
                    value={socName}
                    onChange={(e) => setSocName(e.target.value)}
                    placeholder="e.g., Pothohar Debating Society"
                    className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="soc-dept" className="block text-xs font-semibold text-[#1C1917]">
                      Department
                    </label>
                    <select
                      id="soc-dept"
                      value={socDept}
                      onChange={(e) => setSocDept(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                    >
                      {portalSettings.departments.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                      <option value="All Departments">All Departments</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="soc-sched" className="block text-xs font-semibold text-[#1C1917]">
                      Schedule
                    </label>
                    <input
                      id="soc-sched"
                      type="text"
                      value={socSchedule}
                      onChange={(e) => setSocSchedule(e.target.value)}
                      placeholder="Thursdays · 2:00 PM"
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="soc-adv" className="block text-xs font-semibold text-[#1C1917]">
                      Faculty Advisor
                    </label>
                    <input
                      id="soc-adv"
                      type="text"
                      value={socAdvisor}
                      onChange={(e) => setSocAdvisor(e.target.value)}
                      placeholder="Prof. Name"
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                    />
                  </div>
                  <div>
                    <label htmlFor="soc-pres" className="block text-xs font-semibold text-[#1C1917]">
                      Student Lead
                    </label>
                    <input
                      id="soc-pres"
                      type="text"
                      value={socPresident}
                      onChange={(e) => setSocPresident(e.target.value)}
                      placeholder="Student Name"
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="soc-desc" className="block text-xs font-semibold text-[#1C1917]">
                    Description
                  </label>
                  <textarea
                    id="soc-desc"
                    rows={3}
                    required
                    value={socDescription}
                    onChange={(e) => setSocDescription(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={socSaving}
                  className="w-full cursor-pointer rounded-lg bg-[#0F2557] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#172554] disabled:opacity-60"
                >
                  {socSaving
                    ? 'Saving Society...'
                    : editingSocietyId
                      ? 'Save Society Changes'
                      : 'Publish Society'}
                </button>
              </form>

              <div className="rounded-xl border border-[#E5DEC9] bg-white lg:col-span-7">
                <div className="flex items-center justify-between border-b border-[#E5DEC9] bg-[#FAF7F0] px-6 py-4">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-[#1E3A8A]" />
                    <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                      Campus Societies ({societies.length})
                    </h3>
                  </div>
                </div>
                <div className="divide-y divide-[#F0EAE0]">
                  {societies.map((s) => (
                    <div key={s.id} className="flex items-start justify-between gap-4 p-4">
                      <div>
                        <p className="text-xs font-semibold text-[#1E3A8A]">
                          {s.department} · {s.schedule}
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-[#1C1917]">{s.name}</p>
                        <p className="mt-1 text-xs text-[#44403C]">{s.description}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditSociety(s)}
                          aria-label={`Edit ${s.name}`}
                          className="cursor-pointer rounded p-1 text-[#1E3A8A] hover:bg-[#1E3A8A]/10"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSociety(s.id)}
                          aria-label={`Delete ${s.name}`}
                          className="cursor-pointer rounded p-1 text-[#9A3412] hover:bg-[#9A3412]/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Manage Official Campus Resources & Schedules */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleSaveResource}
                className="space-y-4 rounded-xl border border-[#E5DEC9] bg-white p-6 lg:col-span-5"
              >
                <div className="flex items-center justify-between border-b border-[#F0EAE0] pb-3">
                  <h3 className="font-serif text-xl font-semibold text-[#1C1917]">
                    {editingResourceId ? 'Edit Campus Resource' : 'Add Official Resource'}
                  </h3>
                  {editingResourceId && (
                    <button
                      type="button"
                      onClick={cancelEditResource}
                      className="cursor-pointer text-xs font-semibold text-[#9A3412] hover:underline"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div>
                  <label htmlFor="res-title" className="block text-xs font-semibold text-[#1C1917]">
                    Resource Title
                  </label>
                  <input
                    id="res-title"
                    type="text"
                    required
                    value={resTitle}
                    onChange={(e) => setResTitle(e.target.value)}
                    placeholder="e.g., Spring Semester Examination Datesheet"
                    className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="res-cat" className="block text-xs font-semibold text-[#1C1917]">
                      Category
                    </label>
                    <input
                      id="res-cat"
                      type="text"
                      value={resCategory}
                      onChange={(e) => setResCategory(e.target.value)}
                      placeholder="Academic / Transport / Portal"
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                    />
                  </div>
                  <div>
                    <label htmlFor="res-date" className="block text-xs font-semibold text-[#1C1917]">
                      Effective Date
                    </label>
                    <input
                      id="res-date"
                      type="date"
                      value={resDate}
                      onChange={(e) => setResDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 font-mono text-sm text-[#1C1917]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="res-url" className="block text-xs font-semibold text-[#1C1917]">
                    External URL (optional)
                  </label>
                  <input
                    id="res-url"
                    type="url"
                    value={resUrl}
                    onChange={(e) => setResUrl(e.target.value)}
                    placeholder="https://pu.edu.pk/..."
                    className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 font-mono text-xs text-[#1C1917]"
                  />
                </div>

                <div>
                  <label htmlFor="res-desc" className="block text-xs font-semibold text-[#1C1917]">
                    Details
                  </label>
                  <textarea
                    id="res-desc"
                    rows={3}
                    required
                    value={resDescription}
                    onChange={(e) => setResDescription(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={resSaving}
                  className="w-full cursor-pointer rounded-lg bg-[#0F2557] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#172554] disabled:opacity-60"
                >
                  {resSaving
                    ? 'Saving Resource...'
                    : editingResourceId
                      ? 'Save Resource Changes'
                      : 'Publish Resource'}
                </button>
              </form>

              <div className="rounded-xl border border-[#E5DEC9] bg-white lg:col-span-7">
                <div className="flex items-center justify-between border-b border-[#E5DEC9] bg-[#FAF7F0] px-6 py-4">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-[#1E3A8A]" />
                    <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                      Campus Resources &amp; Schedules ({resources.length})
                    </h3>
                  </div>
                </div>
                <div className="divide-y divide-[#F0EAE0]">
                  {resources.map((r) => (
                    <div key={r.id} className="flex items-start justify-between gap-4 p-4">
                      <div>
                        <p className="font-mono text-xs font-semibold text-[#1E3A8A]">
                          {r.category} · {formatDateDisplay(r.date)}
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-[#1C1917]">{r.title}</p>
                        <p className="mt-1 text-xs text-[#44403C]">{r.description}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditResource(r)}
                          aria-label={`Edit ${r.title}`}
                          className="cursor-pointer rounded p-1 text-[#1E3A8A] hover:bg-[#1E3A8A]/10"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteResource(r.id)}
                          aria-label={`Delete ${r.title}`}
                          className="cursor-pointer rounded p-1 text-[#9A3412] hover:bg-[#9A3412]/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.section>
        )}

        {/* TAB 6: STUDENT FEEDBACK */}
        {dashTab === 'feedback' && (
          <motion.section
            key="tab-feedback"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
            className="mt-6 rounded-xl border border-[#E5DEC9] bg-white"
          >
            {!overview || overview.feedback.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#57534E]">
                No feedback reviews submitted yet.
              </p>
            ) : (
              <div className="divide-y divide-[#E5DEC9]">
                {overview.feedback.map((fb) => {
                  const busy = deletingFeedbackId === fb.id;
                  return (
                    <div
                      key={fb.id}
                      className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-start"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#1E3A8A]">{fb.event_title}</p>
                        <p className="mt-1 text-sm font-semibold text-[#1C1917]">{fb.user_name}</p>
                        {fb.comments && (
                          <p className="mt-1.5 text-sm text-[#44403C]">"{fb.comments}"</p>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-2 text-right">
                        <div>
                          <span className="inline-flex items-center gap-1 font-mono text-sm font-semibold tabular-nums text-[#9A3412]">
                            <Star className="h-4 w-4 fill-[#D97706] text-[#D97706]" />
                            {fb.rating} / 5
                          </span>
                          <p className="mt-0.5 font-mono text-xs tabular-nums text-[#78716C]">
                            {formatDateDisplay(fb.created_at.slice(0, 10))}
                          </p>
                        </div>

                        {confirmDeleteFeedbackId === fb.id ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDeleteFeedback(fb.id)}
                              className="cursor-pointer rounded bg-[#9A3412] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#7C2D12] disabled:opacity-50"
                            >
                              {busy ? 'Deleting...' : 'Confirm Delete'}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmDeleteFeedbackId(null)}
                              className="cursor-pointer rounded border border-[#D6CEBE] bg-white px-2.5 py-1 text-xs text-[#44403C]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmDeleteFeedbackId(fb.id)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#9A3412]/35 px-2.5 py-1 text-xs font-semibold text-[#9A3412] transition-colors hover:bg-[#9A3412] hover:text-white disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.section>
        )}

        {/* TAB 6: DYNAMIC PORTAL SETTINGS, DEPARTMENTS, CATEGORIES & CONTACT DETAILS */}
        {dashTab === 'settings' && (
          <motion.section
            key="tab-settings"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
            className="mt-6 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-blue-200 bg-blue-50/70 p-5 dark:border-blue-800/60 dark:bg-blue-950/40">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                  Dynamic Portal Configuration
                </h2>
                <p className="mt-0.5 text-xs text-[#57534E]">
                  Add, edit, or remove departments, event/notice categories, and campus contact
                  details. Click Save Changes to publish updates across the entire site.
                </p>
              </div>
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                disabled={settingsSaving}
                onClick={() => void handleSavePortalSettings()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#172554] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {settingsSaving ? 'Saving...' : 'Save Portal Settings'}
              </motion.button>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <EditableListManager
                title="Departments"
                subtitle="Appears in registration forms & homepage"
                icon={<Building2 className="h-4 w-4" />}
                accentClass="bg-emerald-600/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                items={settingsDraft.departments}
                placeholder="e.g., BBA, Computer Science, English..."
                onChange={(next) => setSettingsDraft((prev) => ({ ...prev, departments: next }))}
              />

              <EditableListManager
                title="Event Categories"
                subtitle="Used for event creation & filter tabs"
                icon={<Tag className="h-4 w-4" />}
                accentClass="bg-blue-600/15 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300"
                items={settingsDraft.eventCategories}
                placeholder="e.g., Workshop, Seminar, Debate..."
                onChange={(next) =>
                  setSettingsDraft((prev) => ({ ...prev, eventCategories: next }))
                }
              />

              <EditableListManager
                title="Notice Categories"
                subtitle="Used when publishing official circulars"
                icon={<Tag className="h-4 w-4" />}
                accentClass="bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
                items={settingsDraft.noticeCategories}
                placeholder="e.g., Admissions, Scholarships..."
                onChange={(next) =>
                  setSettingsDraft((prev) => ({ ...prev, noticeCategories: next }))
                }
              />
            </div>

            {/* Event Registration Form Rows & Boxes Builder */}
            <div
              id="reg-form-builder"
              className="overflow-hidden rounded-xl border border-blue-800/40 bg-white shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#0F2557] via-[#172554] to-[#1E3A8A] px-6 py-4 text-white">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15 text-sky-300">
                    <LayoutGrid className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-serif text-lg font-semibold text-white">
                      Event Registration Form Rows &amp; Boxes Builder
                    </h3>
                    <p className="text-xs text-sky-200">
                      Add or delete custom boxes/rows, toggle optional built-in boxes. Player /
                      Supporter automatically shows only on Sports events.
                    </p>
                  </div>
                </div>
                <span className="rounded bg-white/15 px-3 py-1 font-mono text-xs font-semibold text-sky-100">
                  {(settingsDraft.customRegistrationFields || []).length} / 20 Custom Fields
                </span>
              </div>

              <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-12">
                {/* Built-in Optional Boxes Manager */}
                <div className="space-y-4 rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] p-5 lg:col-span-5">
                  <div>
                    <h4 className="font-serif text-base font-semibold text-[#1C1917]">
                      Built-in Registration Boxes
                    </h4>
                    <p className="mt-0.5 text-xs text-[#57534E]">
                      Delete (hide) or restore optional built-in boxes below. Core identity fields
                      stay protected.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {['First Name', 'Last Name', 'Contact Number', 'Roll Number'].map((core) => (
                      <span
                        key={core}
                        className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#1E3A8A] dark:border-blue-800 dark:bg-blue-950/50 dark:text-sky-300"
                      >
                        {core} (Core)
                      </span>
                    ))}
                    <span className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                      Player / Supporter (Sports Events Only)
                    </span>
                  </div>

                  <div className="divide-y divide-[#E5DEC9] rounded-lg border border-[#E5DEC9] bg-white">
                    {(
                      [
                        { key: 'email', label: 'Email Address Box', desc: 'Half-width optional email box' },
                        { key: 'department', label: 'Department Selector Box', desc: 'Department dropdown' },
                        { key: 'semester', label: 'Semester Selector Box', desc: 'Semester 1–8 dropdown' },
                        { key: 'notes', label: 'Notes / Remarks Row', desc: 'Full-width textarea row' },
                      ] as { key: BuiltinOptionalRegistrationField; label: string; desc: string }[]
                    ).map((item) => {
                      const isHidden = (settingsDraft.hiddenBuiltinFields || []).includes(item.key);
                      return (
                        <div
                          key={item.key}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                        >
                          <div>
                            <p
                              className={`text-xs font-semibold ${
                                isHidden ? 'text-[#78716C] line-through' : 'text-[#1C1917]'
                              }`}
                            >
                              {item.label}
                            </p>
                            <p className="text-[11px] text-[#78716C]">{item.desc}</p>
                          </div>
                          <button
                            type="button"
                            disabled={settingsSaving}
                            onClick={() => void handleToggleBuiltinField(item.key)}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50 ${
                              isHidden
                                ? 'border border-emerald-600/40 bg-emerald-50 text-emerald-800 hover:bg-emerald-600 hover:text-white'
                                : 'border border-[#9A3412]/35 bg-[#9A3412]/5 text-[#9A3412] hover:bg-[#9A3412] hover:text-white'
                            }`}
                          >
                            {isHidden ? (
                              <>
                                <Eye className="h-3.5 w-3.5" />
                                Restore Box
                              </>
                            ) : (
                              <>
                                <EyeOff className="h-3.5 w-3.5" />
                                Delete Box
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Add & Manage Custom Rows and Boxes */}
                <div className="space-y-4 lg:col-span-7">
                  <div className="rounded-xl border border-[#E5DEC9] bg-[#FBF9F5] p-5">
                    <h4 className="font-serif text-base font-semibold text-[#1C1917]">
                      Add New Row or Box to Registration Form
                    </h4>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="fb-label"
                          className="block text-xs font-semibold text-[#1C1917]"
                        >
                          Box / Row Label
                        </label>
                        <input
                          id="fb-label"
                          type="text"
                          value={newFieldLabel}
                          onChange={(e) => setNewFieldLabel(e.target.value)}
                          placeholder="e.g., CNIC, Team Name, Shirt Size..."
                          className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label
                            htmlFor="fb-type"
                            className="block text-xs font-semibold text-[#1C1917]"
                          >
                            Input Type
                          </label>
                          <select
                            id="fb-type"
                            value={newFieldType}
                            onChange={(e) =>
                              setNewFieldType(e.target.value as RegistrationFieldType)
                            }
                            className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-white px-2.5 py-2 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none"
                          >
                            <option value="text">Text Box</option>
                            <option value="number">Number Box</option>
                            <option value="select">Dropdown Box</option>
                            <option value="textarea">Long Text Row</option>
                            <option value="date">Date Box</option>
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="fb-width"
                            className="block text-xs font-semibold text-[#1C1917]"
                          >
                            Layout Size
                          </label>
                          <select
                            id="fb-width"
                            disabled={newFieldType === 'textarea'}
                            value={newFieldType === 'textarea' ? 'full' : newFieldWidth}
                            onChange={(e) =>
                              setNewFieldWidth(e.target.value as RegistrationFieldWidth)
                            }
                            className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-white px-2.5 py-2 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none disabled:opacity-60"
                          >
                            <option value="half">Half Box (2-Col)</option>
                            <option value="full">Full Row (Wide)</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="fb-placeholder"
                          className="block text-xs font-semibold text-[#1C1917]"
                        >
                          Placeholder Hint (optional)
                        </label>
                        <input
                          id="fb-placeholder"
                          type="text"
                          value={newFieldPlaceholder}
                          onChange={(e) => setNewFieldPlaceholder(e.target.value)}
                          placeholder="e.g., Enter value..."
                          className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none"
                        />
                      </div>

                      <div className="flex items-end justify-between gap-3">
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#1C1917]">
                          <input
                            type="checkbox"
                            checked={newFieldRequired}
                            onChange={(e) => setNewFieldRequired(e.target.checked)}
                          />
                          Required Field
                        </label>

                        <button
                          type="button"
                          disabled={settingsSaving}
                          onClick={() => void handleAddCustomField()}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0F2557] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172554] disabled:opacity-60"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Box / Row
                        </button>
                      </div>

                      {newFieldType === 'select' && (
                        <div className="sm:col-span-2">
                          <label
                            htmlFor="fb-options"
                            className="block text-xs font-semibold text-[#1C1917]"
                          >
                            Dropdown Options (comma-separated)
                          </label>
                          <input
                            id="fb-options"
                            type="text"
                            value={newFieldOptions}
                            onChange={(e) => setNewFieldOptions(e.target.value)}
                            placeholder="Small, Medium, Large, XL"
                            className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none"
                          />
                        </div>
                      )}
                    </div>

                    {formBuilderError && (
                      <p className="mt-2 text-xs font-medium text-[#9A3412]">{formBuilderError}</p>
                    )}
                  </div>

                  {/* Configured Custom Fields List */}
                  <div className="rounded-xl border border-[#E5DEC9] bg-white">
                    <div className="border-b border-[#E5DEC9] bg-[#FAF7F0] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                      Active Custom Rows &amp; Boxes (
                      {(settingsDraft.customRegistrationFields || []).length})
                    </div>
                    {(settingsDraft.customRegistrationFields || []).length === 0 ? (
                      <p className="p-5 text-center text-xs text-[#78716C]">
                        No custom rows or boxes added yet. Use the form above to add fields to
                        event registration.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#F0EAE0]">
                        {(settingsDraft.customRegistrationFields || []).map((fld, idx, arr) => (
                          <div
                            key={fld.id}
                            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                          >
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-[#1C1917]">
                                  {fld.label}
                                </span>
                                <span className="rounded bg-[#0F2557]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0F2557]">
                                  {fld.width === 'full' || fld.type === 'textarea'
                                    ? 'Full Row'
                                    : 'Half Box'}
                                </span>
                                <span className="rounded border border-[#D6CEBE] bg-[#FAF7F0] px-2 py-0.5 font-mono text-[10px] text-[#57534E]">
                                  {fld.type}
                                </span>
                                {fld.required && (
                                  <span className="rounded bg-[#9A3412]/10 px-2 py-0.5 text-[10px] font-semibold text-[#9A3412]">
                                    Required
                                  </span>
                                )}
                              </div>
                              {fld.options && fld.options.length > 0 && (
                                <p className="mt-0.5 text-[11px] text-[#78716C]">
                                  Options: {fld.options.join(', ')}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={settingsSaving || idx === 0}
                                onClick={() => void handleMoveCustomField(idx, 'up')}
                                aria-label={`Move ${fld.label} up`}
                                className="cursor-pointer rounded p-1.5 text-[#57534E] hover:bg-[#FAF7F0] disabled:opacity-30"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={settingsSaving || idx === arr.length - 1}
                                onClick={() => void handleMoveCustomField(idx, 'down')}
                                aria-label={`Move ${fld.label} down`}
                                className="cursor-pointer rounded p-1.5 text-[#57534E] hover:bg-[#FAF7F0] disabled:opacity-30"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={settingsSaving}
                                onClick={() => void handleDeleteCustomField(fld.id)}
                                aria-label={`Delete ${fld.label}`}
                                className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#9A3412]/30 bg-[#9A3412]/5 px-2.5 py-1 text-xs font-semibold text-[#9A3412] hover:bg-[#9A3412] hover:text-white disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleSavePortalSettings}
              className="grid grid-cols-1 gap-6 lg:grid-cols-2"
            >
              <div className="space-y-4 rounded-xl border border-[#E5DEC9] bg-white p-6">
                <div className="flex items-center gap-2.5 border-b border-[#F0EAE0] pb-3">
                  <Mail className="h-4 w-4 text-[#1E3A8A]" />
                  <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                    Editable Contact Details
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="cfg-email"
                      className="block text-xs font-semibold text-[#1C1917]"
                    >
                      Contact Email
                    </label>
                    <input
                      id="cfg-email"
                      type="email"
                      value={settingsDraft.contactEmail}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, contactEmail: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 font-mono text-xs text-[#1C1917]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="cfg-phone"
                      className="block text-xs font-semibold text-[#1C1917]"
                    >
                      Contact Phone / Helpline
                    </label>
                    <input
                      id="cfg-phone"
                      type="text"
                      value={settingsDraft.contactPhone}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, contactPhone: e.target.value })
                      }
                      placeholder="+92 51 3510000"
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 font-mono text-xs text-[#1C1917]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="cfg-address"
                    className="block text-xs font-semibold text-[#1C1917]"
                  >
                    Campus Address
                  </label>
                  <input
                    id="cfg-address"
                    type="text"
                    required
                    value={settingsDraft.contactAddress}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, contactAddress: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="cfg-hours"
                      className="block text-xs font-semibold text-[#1C1917]"
                    >
                      Office Hours (Contact Page)
                    </label>
                    <input
                      id="cfg-hours"
                      type="text"
                      required
                      value={settingsDraft.officeHours}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, officeHours: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 font-mono text-xs text-[#1C1917]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="cfg-short-hours"
                      className="block text-xs font-semibold text-[#1C1917]"
                    >
                      Helpdesk Summary (Homepage)
                    </label>
                    <input
                      id="cfg-short-hours"
                      type="text"
                      required
                      value={settingsDraft.helpdeskShort}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, helpdeskShort: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 font-mono text-xs text-[#1C1917]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="cfg-desc"
                    className="block text-xs font-semibold text-[#1C1917]"
                  >
                    Contact Desk Subtitle / Message
                  </label>
                  <textarea
                    id="cfg-desc"
                    rows={3}
                    required
                    value={settingsDraft.contactDescription}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, contactDescription: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                  />
                </div>
              </div>

              <div className="flex flex-col justify-between space-y-4 rounded-xl border border-[#E5DEC9] bg-white p-6">
                <div className="space-y-4">
                  <div className="flex items-center gap-2.5 border-b border-[#F0EAE0] pb-3">
                    <Settings className="h-4 w-4 text-[#9A3412]" />
                    <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                      Campus Identity &amp; Login Policy
                    </h3>
                  </div>

                  <div>
                    <label
                      htmlFor="cfg-portal-name"
                      className="block text-xs font-semibold text-[#1C1917]"
                    >
                      Portal Name
                    </label>
                    <input
                      id="cfg-portal-name"
                      type="text"
                      required
                      value={settingsDraft.portalName}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, portalName: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="cfg-campus-name"
                      className="block text-xs font-semibold text-[#1C1917]"
                    >
                      Institution / University Name
                    </label>
                    <input
                      id="cfg-campus-name"
                      type="text"
                      required
                      value={settingsDraft.campusName}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, campusName: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="cfg-campus-sub"
                      className="block text-xs font-semibold text-[#1C1917]"
                    >
                      Campus Location / Subtitle
                    </label>
                    <input
                      id="cfg-campus-sub"
                      type="text"
                      required
                      value={settingsDraft.campusSubtitle}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, campusSubtitle: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                    />
                  </div>

                  <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-xs text-[#1C1917] dark:border-amber-800/60 dark:bg-amber-950/40">
                    <input
                      type="checkbox"
                      checked={settingsDraft.requireUserApproval}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          requireUserApproval: e.target.checked,
                        })
                      }
                      className="mt-0.5"
                    />
                    <span>
                      <strong className="block text-sm">Require Admin Login Approval</strong>
                      When enabled, any new student signing in goes to the Admin Approval Queue (
                      <span className="font-mono">pending</span>) before they can register for
                      events or send inquiries.
                    </span>
                  </label>
                </div>

                <div className="flex justify-end border-t border-[#F0EAE0] pt-4">
                  <button
                    type="submit"
                    disabled={settingsSaving}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#1E3A8A] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#172554] disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    {settingsSaving ? 'Saving Settings...' : 'Save All Changes'}
                  </button>
                </div>
              </div>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* ADD / EDIT EVENT MODAL */}
      <AnimatePresence>
        {eventModalOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-event-modal-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setEventModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/55 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#D6CEBE] bg-[#FBF9F5] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#E5DEC9] bg-white px-6 py-4">
                <h2
                  id="admin-event-modal-title"
                  className="font-serif text-2xl font-semibold text-[#1C1917]"
                >
                  {eventForm.id ? 'Edit Campus Event' : 'Add New Campus Event'}
                </h2>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  aria-label="Close modal"
                  onClick={() => setEventModalOpen(false)}
                  className="cursor-pointer border border-[#E5DEC9] p-1.5 text-[#57534E] hover:border-[#1C1917] hover:text-[#1C1917]"
                >
                  <X className="h-4 w-4" />
                </motion.button>
              </div>

              <form onSubmit={handleSaveEvent} className="space-y-4 p-6">
                {eventModalError && (
                  <div
                    role="alert"
                    className="border border-[#9A3412]/40 bg-[#9A3412]/5 px-4 py-3 text-sm font-medium text-[#9A3412]"
                  >
                    {eventModalError}
                  </div>
                )}

                <div>
                  <label htmlFor="ev-title" className="block text-xs font-semibold text-[#1C1917]">
                    Event Title
                  </label>
                  <input
                    id="ev-title"
                    type="text"
                    required
                    value={eventForm.title}
                    onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#1C1917]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ev-cat" className="block text-xs font-semibold text-[#1C1917]">
                      Category
                    </label>
                    <select
                      id="ev-cat"
                      value={eventForm.category}
                      onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#1C1917]"
                    >
                      {availableEventCategories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="ev-limit" className="block text-xs font-semibold text-[#1C1917]">
                      Participant Limit
                    </label>
                    <input
                      id="ev-limit"
                      type="number"
                      min={1}
                      max={2000}
                      required
                      value={eventForm.participant_limit}
                      onChange={(e) =>
                        setEventForm({ ...eventForm, participant_limit: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 font-mono text-sm text-[#1C1917]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="ev-date" className="block text-xs font-semibold text-[#1C1917]">
                      Event Date
                    </label>
                    <input
                      id="ev-date"
                      type="date"
                      required
                      value={eventForm.event_date}
                      onChange={(e) => {
                        const nextDate = e.target.value;
                        setEventForm((prev) => ({
                          ...prev,
                          event_date: nextDate,
                          deadline: prev.deadline > nextDate ? nextDate : prev.deadline,
                        }));
                      }}
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm text-[#1C1917]"
                    />
                  </div>
                  <div>
                    <label htmlFor="ev-time" className="block text-xs font-semibold text-[#1C1917]">
                      Start Time
                    </label>
                    <input
                      id="ev-time"
                      type="time"
                      required
                      value={eventForm.event_time}
                      onChange={(e) => setEventForm({ ...eventForm, event_time: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm text-[#1C1917]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ev-deadline"
                      className="block text-xs font-semibold text-[#1C1917]"
                    >
                      Registration Deadline
                    </label>
                    <input
                      id="ev-deadline"
                      type="date"
                      required
                      max={eventForm.event_date}
                      value={eventForm.deadline}
                      onChange={(e) => setEventForm({ ...eventForm, deadline: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm text-[#1C1917]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ev-venue" className="block text-xs font-semibold text-[#1C1917]">
                      Venue
                    </label>
                    <input
                      id="ev-venue"
                      type="text"
                      required
                      value={eventForm.venue}
                      onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                      placeholder="IT Block, Lab 1"
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#1C1917]"
                    />
                  </div>
                  <div>
                    <label htmlFor="ev-img" className="block text-xs font-semibold text-[#1C1917]">
                      Cover Photography
                    </label>
                    <select
                      id="ev-img"
                      value={eventForm.image}
                      onChange={(e) => setEventForm({ ...eventForm, image: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917]"
                    >
                      {IMAGE_PRESETS.map((p) => (
                        <option key={p.label} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="ev-desc" className="block text-xs font-semibold text-[#1C1917]">
                      Description
                    </label>
                    <span className="font-mono text-[11px] text-[#78716C]">
                      min 10 chars ({eventForm.description.trim().length}/1500)
                    </span>
                  </div>
                  <textarea
                    id="ev-desc"
                    rows={4}
                    required
                    value={eventForm.description}
                    onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#1C1917]"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 border-t border-[#E5DEC9] pt-4">
                  <button
                    type="button"
                    onClick={() => setEventModalOpen(false)}
                    className="cursor-pointer rounded-lg border border-[#D6CEBE] bg-white px-4 py-2 text-xs font-semibold text-[#44403C]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={eventSaving}
                    className="cursor-pointer rounded-lg bg-[#1E3A8A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#172554] disabled:opacity-60"
                  >
                    {eventSaving
                      ? 'Saving...'
                      : eventForm.id
                        ? 'Save Changes'
                        : 'Publish Event'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
