// Operational diagnostics contain only normalized metadata, never account contents.
export type OperationalDomain = 'auth' | 'database' | 'realtime' | 'browser' | 'release' | 'calendar' | 'github' | 'assistant' | 'employment' | 'finance' | 'equity' | 'prayer' | 'profile' | 'life' | 'knowledge' | 'planner';
export type OperationalOperation = 'session' | 'refresh' | 'read' | 'write' | 'version' | 'subscription' | 'heartbeat' | 'connectivity' | 'visibility' | 'manifest' | 'reload' | 'request' | 'recovery' | 'render' | 'exception' | 'unhandled_rejection' | 'lcp' | 'inp' | 'cls' | 'fcp' | 'ttfb' | 'long_task' | 'navigation' | 'collector' | 'delivery';
export type OperationalReason = 'ok' | 'network' | 'timeout' | 'unauthorized' | 'forbidden' | 'rate_limited' | 'server_error' | 'invalid_response' | 'offline' | 'online' | 'hidden' | 'visible' | 'signed_in' | 'signed_out' | 'token_refreshed' | 'initial_session' | 'subscribing' | 'subscribed' | 'closed' | 'channel_error' | 'heartbeat_sent' | 'heartbeat_ok' | 'heartbeat_timeout' | 'heartbeat_error' | 'release_available' | 'reload_suppressed' | 'client_update_required' | 'circuit_open' | 'paused' | 'unknown' | 'javascript_error' | 'resource_error' | 'react_render_error' | 'telemetry_dropped';
export interface OperationalEvent {
  /** Web measurement: milliseconds, CLS ratio, or dropped-event count, according to operation. */
  measurement?: number;
  id: string;
  correlationId: string;
  occurredAt: string;
  release: string;
  domain: OperationalDomain;
  operation: OperationalOperation;
  outcome: 'ok' | 'failed' | 'pending' | 'changed' | 'recovered';
  reason: OperationalReason;
  attempt: number;
  durationMs: number;
  recoveryMs: number | null;
  freshness: 'fresh' | 'stale' | 'unknown';
}

// ── Calendar ──
export type CalendarAuthProvider = 'profile-google' | 'calendar-oauth';
export type CalendarAuthStatus = 'connected' | 'needs_reconnect' | 'revoked' | 'error';

export interface CalendarAccount {
  id: string;
  name: string;
  email: string;
  provider: 'google' | 'outlook' | 'caldav' | 'local';
  isPrimary: boolean;
  connected: boolean;
  mocked: boolean;
  lastSyncTime?: string;
  syncError?: string;
  paletteIndex?: number;
  authProvider?: CalendarAuthProvider;
  authStatus?: CalendarAuthStatus;
  authEmail?: string;
  authExpiresAt?: string;
  lastAuthError?: string;
  lastAuthCheckAt?: string;
}

export interface CalendarSource {
  id: string;
  accountId: string;
  name: string;
  color: string;
  visible: boolean;
  googleCalendarId?: string;
  accessRole?: string;
  /** False for Google calendars shared read-only; events cannot be added or changed there. */
  writable?: boolean;
}

export interface CalendarEvent {
  id: string;
  sourceId: string;
  title: string;
  description: string;
  /** ISO instant for timed events; inclusive YYYY-MM-DD calendar date for all-day events. */
  start: string;
  /** ISO instant for timed events; inclusive YYYY-MM-DD calendar date for all-day events. */
  end: string;
  allDay: boolean;
  location?: string;
  googleEventId?: string;
  googleCalendarId?: string;
  pendingSync?: 'create' | 'update' | 'delete';
}

// ── Projects ──
export type ProjectStatus = 'planning' | 'active' | 'blocked' | 'completed' | 'archived';
export type ProjectStatusBeforeArchive = Exclude<ProjectStatus, 'archived'>;
export type ProjectCatalogueSection = 'pinned' | 'projects' | 'archived';
export type ProjectWorkflowState = 'backlog' | 'next_up' | 'in_progress' | 'blocked';
export type ProjectKind =
  | 'web_app'
  | 'desktop_app'
  | 'mobile_app'
  | 'cli'
  | 'service'
  | 'library'
  | 'automation'
  | 'hardware'
  | 'research'
  | 'other';
export type ProjectLinkKind = 'repository' | 'deployment' | 'documentation' | 'demo' | 'other';

export interface ProjectLink {
  id: string;
  kind: ProjectLinkKind;
  label: string;
  url: string;
}

/**
 * Setup guidance is intentionally display-only. It must never be passed to a
 * shell or treated as approval to run the displayed code.
 */
export interface ProjectSetupStep {
  id: string;
  title: string;
  description: string;
  displayCode?: string;
}

/**
 * A shared run recipe is a portable reference. It is displayed as catalogue
 * guidance and is never executed by the browser runtime.
 */
export interface ProjectRunRecipe {
  id: string;
  label: string;
  displayCommand: string;
  executable: string;
  args: string[];
  workingDirectory?: string;
  environment?: Record<string, string>;
  localUrl?: string;
  prerequisites?: string[];
  mode?: 'service' | 'one_shot';
}

export interface ProjectPreviewStyle {
  icon: string;
  accentColor: string;
  backgroundColor: string;
  coverImageUrl?: string;
}

export interface Project {
  id: string;
  /** Stable catalogue identity. Normalized legacy projects use custom:<id>. */
  catalogKey?: string;
  name: string;
  kind?: ProjectKind;
  links?: ProjectLink[];
  setupSteps?: ProjectSetupStep[];
  runRecipes?: ProjectRunRecipe[];
  preview?: ProjectPreviewStyle;
  verifiedAt?: string;
  summary: string;
  status: ProjectStatus;
  /** Restored when a reversible archive is removed. */
  statusBeforeArchive?: ProjectStatusBeforeArchive;
  tags: string[];
  isPinned: boolean;
  /** Manual position within the project's catalogue section. */
  sortOrder?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectPage {
  id: string;
  projectId: string;
  title: string;
  content: string;
  isOverview: boolean;
  createdAt: string;
  updatedAt: string;
}

// ── Employment ──
export type EmploymentWorkType = 'contract' | 'permanent' | 'unknown';
export type EmploymentRemoteRegion = 'uk' | 'emea' | 'global' | 'unknown';
export type EmploymentRemoteStatus = 'confirmed' | 'needs_verification';
export type EmploymentApplicationStatus =
  | 'lead'
  | 'recruiter'
  | 'applied'
  | 'interview'
  | 'offer'
  | 'closed';
export type EmploymentHistoryKind =
  | 'application'
  | 'contact'
  | 'document'
  | 'remote_evidence'
  | 'note';

export interface EmploymentHistoryEntry {
  id: string;
  kind: EmploymentHistoryKind;
  /** Local calendar date when confirmed. Omitted when the source did not supply one. */
  date?: string;
  summary: string;
  details: string;
  evidenceUrl?: string;
}

export interface EmploymentApplication {
  id: string;
  company: string;
  role: string;
  url?: string;
  workType: EmploymentWorkType;
  remoteRegion: EmploymentRemoteRegion;
  remoteStatus: EmploymentRemoteStatus;
  remoteEvidence: string;
  remoteCaveat?: string;
  compensation?: string;
  status: EmploymentApplicationStatus;
  /** Local calendar date; omitted until an application is actually submitted. */
  applicationDate?: string;
  nextAction: string;
  nextActionDate?: string;
  notes: string;
  history: EmploymentHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface EmploymentTrackerState {
  seedVersion: number;
  applications: EmploymentApplication[];
}

// ── Inventory ──
export type InventoryCategory =
  | 'machine'
  | 'tool'
  | 'electronics'
  | 'component'
  | 'material'
  | 'consumable'
  | 'fastener'
  | 'safety'
  | 'storage'
  | 'other';
export type InventorySubcategory =
  | '3d_printers'
  | 'other_machines'
  | 'workshop_equipment'
  | 'general_tools'
  | 'hand_tools'
  | 'power_tools'
  | 'measuring_tools'
  | 'screws_fasteners'
  | 'filament'
  | 'resin'
  | 'wire_cable'
  | 'connectors_terminals'
  | 'power_supplies'
  | 'power_modules'
  | 'switches_relays'
  | 'microcontrollers'
  | 'prototyping_boards'
  | 'fuses_protection'
  | 'lights_alarms'
  | 'heat_shrink_sleeving'
  | 'cable_management'
  | 'magnets'
  | 'adhesives_tapes'
  | 'mechanical_hardware'
  | 'general_components'
  | 'general_electronics'
  | 'general_materials'
  | 'general_consumables'
  | 'storage_organisation'
  | 'safety_equipment'
  | 'other';
export type InventoryTrackingMode = 'durable' | 'counted' | 'measured';
export type InventoryCondition = 'unknown' | 'new' | 'good' | 'worn' | 'needs_repair';
export type InventoryDimensionUnit = 'mm' | 'cm' | 'm' | 'in';

export interface InventoryDimensions {
  length?: number;
  width?: number;
  height?: number;
  unit: InventoryDimensionUnit;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: InventoryCategory;
  subcategory?: InventorySubcategory;
  imageUrl?: string;
  trackingMode: InventoryTrackingMode;
  quantity: number;
  unit: string;
  lowStockThreshold?: number;
  brand?: string;
  model?: string;
  dimensions?: InventoryDimensions;
  specifications: Record<string, string>;
  condition: InventoryCondition;
  location?: string;
  tags: string[];
  notes: string;
  projectCatalogKeys: string[];
  lastVerifiedAt: string;
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type InventoryNeedPriority = 'low' | 'normal' | 'high';
export type InventoryNeedStatus = 'needed' | 'ordered' | 'acquired' | 'dismissed';

export interface InventoryNeed {
  id: string;
  name: string;
  category?: InventoryCategory;
  subcategory?: InventorySubcategory;
  imageUrl?: string;
  linkedItemId?: string;
  projectCatalogKey?: string;
  requiredQuantity: number;
  unit: string;
  dimensions?: InventoryDimensions;
  specifications: Record<string, string>;
  priority: InventoryNeedPriority;
  status: InventoryNeedStatus;
  notes: string;
  orderedAt?: string;
  acquiredAt?: string;
  dismissedAt?: string;
  createdAt: string;
  updatedAt: string;
}

// ── Secrets ──
export type SecretKind =
  | 'password'
  | 'api_key'
  | 'access_token'
  | 'database'
  | 'private_key'
  | 'webhook'
  | 'other';

export interface HelmSecretSummary {
  secretId: string;
  label: string;
  kind: SecretKind;
  environment: string | null;
  projectCatalogKeys: string[];
  sourceRef: string | null;
  revision: number;
  accountVersion: number;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface HelmSecretDetail {
  secretId: string;
  value: string;
  username: string | null;
  url: string | null;
  notes: string | null;
}

export interface SaveHelmSecretInput {
  secretId?: string;
  label: string;
  kind: SecretKind;
  environment?: string | null;
  projectCatalogKeys: string[];
  /** Omit on update to retain the existing encrypted value. */
  value?: string | null;
  username?: string | null;
  url?: string | null;
  notes?: string | null;
  /** Stable import identity. This is not editable from the Sabah One UI. */
  sourceRef?: string | null;
}

// ── Trips ──
export type TripStatus = 'planning' | 'booked' | 'in_trip' | 'completed' | 'archived';
export type TripBookingKind = 'transport' | 'stay';
export type TripTransportMode = 'flight' | 'train' | 'bus' | 'ferry' | 'car' | 'other';
export type TripBudgetCategory = 'transport' | 'food' | 'events' | 'rent' | 'shopping' | 'fees' | 'other';
export type TripBudgetEntryStatus = 'planned' | 'paid';

export const TRIP_TODO_GROUPS = ['before_departure', 'arrival', 'after_arrival', 'day_one'] as const;
export const TRIP_PACKING_GROUPS = ['documents', 'technology', 'clothing', 'toiletries', 'gifts', 'travel_essentials'] as const;
export type TripChecklistKind = 'todo' | 'packing';
export type TripChecklistGroup = (typeof TRIP_TODO_GROUPS)[number] | (typeof TRIP_PACKING_GROUPS)[number];

export interface TripChecklistStep {
  id: string;
  title: string;
  completed: boolean;
}

export interface TripChecklistItem {
  id: string;
  kind: TripChecklistKind;
  group: TripChecklistGroup;
  title: string;
  notes: string;
  dueDate?: string;
  sourceUrl?: string;
  completed: boolean;
  steps?: TripChecklistStep[];
}

export const TRIP_FLAT_STATUSES = ['saved', 'considering', 'contacted', 'viewing_scheduled', 'viewed', 'applying', 'applied', 'closed'] as const;
export const TRIP_RENT_PERIODS = ['night', 'week', 'month', 'year'] as const;

export interface TripFlat {
  id: string;
  title: string;
  location: string;
  listingUrl: string | null;
  askingRent: number | null;
  currency: string;
  rentPeriod: (typeof TRIP_RENT_PERIODS)[number];
  notes: string;
  status: (typeof TRIP_FLAT_STATUSES)[number];
  nextAction: string;
  actionDate: string | null;
  actionUrl: string | null;
  viewingDate: string | null;
  applicationDate: string | null;
}

export interface Trip {
  id: string;
  name: string;
  summary: string;
  notes: string;
  status: TripStatus;
  startDate: string;
  endDate: string;
  budgetCurrency?: string;
  budgetTotal?: number; // minor units, e.g. pence
  createdAt: string;
  updatedAt: string;
}

export interface TripLeg {
  id: string;
  tripId: string;
  country: string;
  city: string;
  startDate: string;
  endDate: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface TripItineraryItem {
  id: string;
  tripId: string;
  legId: string;
  date: string;
  title: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  notes: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

interface TripBookingBase {
  id: string;
  tripId: string;
  legId?: string;
  kind: TripBookingKind;
  budgetAmount?: number; // minor units, e.g. pence
  budgetStatus?: TripBudgetEntryStatus;
  budgetDate?: string; // YYYY-MM-DD
  provider?: string;
  confirmationCode?: string;
  link?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface TripTransportBooking extends TripBookingBase {
  kind: 'transport';
  mode: TripTransportMode;
  title: string;
  fromLabel: string;
  toLabel: string;
  departAt: string;
  arriveAt: string;
}

export interface TripStayBooking extends TripBookingBase {
  kind: 'stay';
  title: string;
  propertyName: string;
  address?: string;
  city: string;
  country: string;
  checkInDate: string;
  checkOutDate: string;
}

export type TripBooking = TripTransportBooking | TripStayBooking;
export type TripBookingInput =
  | Omit<TripTransportBooking, 'id' | 'createdAt' | 'updatedAt'>
  | Omit<TripStayBooking, 'id' | 'createdAt' | 'updatedAt'>;

export interface TripBudgetEntry {
  id: string;
  tripId: string;
  title: string;
  category: TripBudgetCategory;
  amount: number; // minor units, e.g. pence
  status: TripBudgetEntryStatus;
  date: string; // YYYY-MM-DD
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type TripBudgetEntryInput = Omit<TripBudgetEntry, 'id' | 'createdAt' | 'updatedAt'>;

// ── Integrations ──
export type IntegrationStatus = 'connected' | 'disconnected' | 'error' | 'mocked';

export interface Integration {
  id: string;
  name: string;
  provider: string;
  description: string;
  status: IntegrationStatus;
  icon: string;
  configuredAt?: string;
  lastError?: string;
}

// ── Tasks ──
export type TaskPriority = 'low' | 'medium' | 'high';
export type PrayerName = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';
export type TaskCategory = 'daily' | 'prayer' | 'task' | 'goal';

export interface TaskRecurrence {
  frequency: 'daily' | 'weekdays' | 'weekly';
  lastReset?: string;
}

export interface TaskSubtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  completedAt?: string;
  /** Source-local calendar date captured when this completion occurred. */
  completedLocalDate?: string;
  /** IANA zone used to derive completedLocalDate. */
  completionTimeZone?: string;
  priority: TaskPriority;
  category: TaskCategory;
  dueDate?: string;
  recurring?: TaskRecurrence;
  prayerName?: PrayerName;
  goalTag?: string;
  emoji?: string;
  projectId?: string;
  workflowState?: ProjectWorkflowState;
  blockedReason?: string;
  boardOrder?: number;
  subtasks?: TaskSubtask[];
  createdAt: string;
  updatedAt: string;
}

// ── Daily Momentum ──
export type DailyPillar = 'learn' | 'move';
export type ProgressMetric = 'pages' | 'minutes' | 'rounds';
export type DailyMomentumLevel = 1 | 2 | 3 | 4 | 5;

export interface DailyActivityTargetStep {
  id: string;
  label: string;
  metric: ProgressMetric;
  amount: number;
  [key: string]: unknown;
}

export interface DailyActivityLevelTarget {
  level: DailyMomentumLevel;
  steps: DailyActivityTargetStep[];
  [key: string]: unknown;
}

export type DailyActivityLevelTargets = [
  DailyActivityLevelTarget,
  DailyActivityLevelTarget,
  DailyActivityLevelTarget,
  DailyActivityLevelTarget,
  DailyActivityLevelTarget,
];

export interface DailyCircuitConfiguration {
  /** User-authored exercise composition; defaults intentionally prescribe no exercises or reps. */
  exercises: string[];
  [key: string]: unknown;
}

export interface DailyActivityTemplate {
  id: string;
  pillar: DailyPillar;
  label: string;
  version: number;
  levels: DailyActivityLevelTargets;
  circuit?: DailyCircuitConfiguration;
  [key: string]: unknown;
}

export interface DailyMomentumProgressLog {
  date: string; // local YYYY-MM-DD
  pillar: DailyPillar;
  template: DailyActivityTemplate;
  progress: Record<string, number>;
  updatedAt: string;
  [key: string]: unknown;
}

export interface DailyMomentumReminderPreference {
  enabled: boolean;
  /** Prayer opportunities after which this pillar may prompt. */
  afterPrayers: PrayerName[];
  /** Legacy KAN-246 field retained for forward-compatible account reads. */
  localTime?: string | null;
  [key: string]: unknown;
}

export interface DailyMomentumState {
  schemaVersion: number;
  templates: DailyActivityTemplate[];
  logs: Record<string, DailyMomentumProgressLog>;
  reminderPreferences: Record<DailyPillar, DailyMomentumReminderPreference>;
  [key: string]: unknown;
}

export type QuranMotivationReference = `${number}:${number}` | `${number}:${number}-${number}`;
export type QuranMotivationTheme = 'prayer' | 'remembrance' | 'dua' | 'steadfastness' | 'good-deeds';

export interface QuranMotivationCard {
  id: string;
  reference: QuranMotivationReference;
  /** Verbatim Tanzil Uthmani Arabic; one newline-separated record per ayah. */
  arabic: string;
  theme: QuranMotivationTheme;
  sourceUrl: string;
}

// ── Prayer Tracking ──
export type PrayerCompletionStatus = 'on_time' | 'late';
export type PrayerTiming = 'prompt' | 'within_window' | 'outside_window';
export type PrayerOutcomeStatus = PrayerCompletionStatus | 'missed' | 'unclassified';
export type PrayerCompletionSource =
  | 'dashboard'
  | 'tasks'
  | 'focus'
  | 'reminder'
  | 'chat'
  | 'voice'
  | 'history'
  | 'migration'
  | 'system'
  | (string & {});

export interface PrayerTrackingRecord {
  /** Explicit timing choice; absent on entries recorded before timing points. */
  timing?: PrayerTiming;
  date: string; // local YYYY-MM-DD
  prayerName: PrayerName;
  status: PrayerOutcomeStatus;
  recordedAt: string;
  /** Persistent one-time reward receipt. Corrections must preserve it. */
  rewarded?: true;
  taskId?: string;
  source?: PrayerCompletionSource;
}

/**
 * Duplicate transaction receipt kept with XP/dailyLog. Prayer tracking and
 * gamification are separate persisted stores, so this ledger repairs either
 * side after an interrupted multi-store write.
 */
export interface PrayerCompletionLedgerEntry {
  date: string;
  prayerName: PrayerName;
  status: PrayerOutcomeStatus;
  recordedAt: string;
  rewarded: boolean;
  taskId?: string;
  source?: PrayerCompletionSource;
  /** XP this completion granted, so a refused completion can return it. */
  xpEarned?: number;
}

export interface PrayerActivationDayEligibility {
  date: string; // local YYYY-MM-DD captured from actual activation-day schedule
  prayerNames: PrayerName[];
}

export interface PrayerTrackingState {
  schemaVersion: number;
  trackingStartedAt: string;
  activationDayEligibility?: PrayerActivationDayEligibility;
  records: Record<string, PrayerTrackingRecord>;
}

export interface PrayerCompletionUndoData {
  prayerDate: string;
  prayerName: PrayerName;
  taskCompletion?: {
    taskId: string;
    before: {
      completed: boolean;
      completedAt?: string;
      recurringLastReset?: string;
    };
    after: {
      completed: boolean;
      completedAt?: string;
      recurringLastReset?: string;
    };
  };
  outcomeBefore?: PrayerTrackingRecord;
  outcomeAfter: PrayerTrackingRecord;
}

export type PrayerDeadlineName = 'Sunrise' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha' | 'Sunset' | 'Midnight';

export interface PrayerDeadlineBounds {
  date: string; // local prayer date, not necessarily deadline calendar date
  prayerName: PrayerName;
  deadlineName: PrayerDeadlineName;
  startsAt: Date;
  deadlineAt: Date;
}

export interface PrayerScheduleEntry {
  name: string;
  time: string;
}

export interface PrayerScheduleDay {
  date: string; // local YYYY-MM-DD
  timezone: string; // validated IANA schedule timezone
  prayers: readonly PrayerScheduleEntry[];
}

export interface PrayerOutcomePercentages {
  onTime: number;
  late: number;
  missed: number;
}

export interface PrayerOutcomeTally {
  onTime: number;
  late: number;
  missed: number;
  inferredMissed: number;
  unclassified: number;
  pending: number;
  classifiedTotal: number;
  opportunities: number;
  percentages: PrayerOutcomePercentages;
}

export interface PrayerOutcomeStats extends PrayerOutcomeTally {
  trackedDays: number;
  perPrayer: Record<PrayerName, PrayerOutcomeTally>;
}

// Historical dashboardFocusFeedback records remain compatible; no active runtime owns them.
export type FocusFeedbackAction = 'dismissed' | 'snoozed' | 'opened' | 'completed' | 'refreshed';

export interface FocusFeedback {
  id: string;
  candidateId: string;
  action: FocusFeedbackAction;
  createdAt: string;
  snoozedUntil?: string;
}

// ── Lifestyle Tracker (Haram/Halal) ──
export type LifestyleType = 'haram' | 'major-sin' | 'wajib-both' | 'wajib-women' | 'wajib-men' | 'halal';
export type LifestyleStatus = 'struggling' | 'working-on-it' | 'avoiding' | 'mastered'    // haram statuses
                            | 'want-to-start' | 'sometimes' | 'practicing' | 'consistent'; // halal statuses

export interface LifestyleItem {
  id: string;
  type: LifestyleType;
  title: string;
  notes: string;
  status: LifestyleStatus;
  sources?: string[]; // optional Quran/Hadith references
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

// ── Knowledge Base ──
export interface KnowledgeSource {
  type: 'quran' | 'hadith' | 'scholarly' | 'other';
  surah?: number;
  ayahStart?: number;
  ayahEnd?: number;
  collection?: string;
  hadithNumber?: string;
  author?: string;
  title?: string;
  url?: string;
}

export interface KnowledgeEntry {
  id: string;
  topicId: string;
  title: string;
  content: string;
  sources: KnowledgeSource[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeTopic {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

// ── Health ──
export type FastFoodExperienceRating = 'good' | 'mixed' | 'bad' | 'awful';
export type FastFoodSymptom =
  | 'fine'
  | 'bloated'
  | 'sluggish'
  | 'nauseous'
  | 'headache'
  | 'thirsty'
  | 'brain-fog'
  | 'cravings';

export interface FastFoodLogEntry {
  id: string;
  venue: string;
  date: string; // YYYY-MM-DD
  order?: string;
  rating: FastFoodExperienceRating;
  symptoms: FastFoodSymptom[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

// ── Finance ──
export type TransactionType = 'income' | 'expense' | 'transfer';

export type ExpenseCategory =
  | 'rent-mortgage' | 'groceries' | 'transport' | 'bills-utilities'
  | 'eating-out' | 'subscriptions' | 'entertainment' | 'clothing'
  | 'health' | 'education' | 'gifts' | 'personal-care'
  | 'home' | 'insurance' | 'charity' | 'other-expense';

export type IncomeCategory =
  | 'salary' | 'freelance' | 'dividends' | 'interest'
  | 'refund' | 'gift-received' | 'other-income';

export type TransactionCategory = ExpenseCategory | IncomeCategory | 'transfer';

/** Private, dated planning records. Equity never contributes to liquid account balances. */
export interface EquityPlan {
  summary: string;
  status: 'agreed' | 'tentative' | 'undecided';
  waitingFor: string;
  nextAction: string;
  reviewMonth?: string;
}

export interface EquityGrant {
  id: string;
  grantDate: string;
  vested: number;
  unvested: number;
  strikeUsd: number;
  originalExpiry: string;
  postEmploymentExpiry?: string;
  nextVest?: { date: string; alternateDate?: string; quantity: number; condition: string };
}

export interface EquityPosition {
  id: string;
  company: string;
  asOf: string;
  ownedShares: number;
  stockPlan: EquityPlan;
  optionPlan: EquityPlan;
  employmentNote: string;
  grants: EquityGrant[];
  actions: Array<{ id: string; title: string; timing: string; dueDate?: string; done: boolean }>;
  details: Array<{ id: string; title: string; body: string }>;
  sources: Array<{ id: string; label: string; url: string; asOf: string }>;
  scenario: { pricesUsd: number[]; withholdingRate: number; usdToGbp: number; asOf: string; notes: string };
  createdAt: string;
  updatedAt: string;
}

export type EquityPositionDraft = Omit<EquityPosition, 'id' | 'createdAt' | 'updatedAt'>;

export type FinanceAccountType =
  | 'current' | 'savings' | 'credit-card' | 'isa' | 'pension' | 'loan-mortgage';

export interface FinanceAccount {
  id: string;
  name: string;
  type: FinanceAccountType;
  balance: number; // pence (integer)
  currency: string;
  color: string;
  icon: string;
  includeInNetWorth: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number; // pence (always positive)
  category: TransactionCategory;
  accountId: string;
  toAccountId?: string;
  description: string;
  date: string; // YYYY-MM-DD
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface FinanceBudget {
  id: string;
  category: ExpenseCategory;
  monthlyLimit: number; // pence
  createdAt: string;
  updatedAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number; // pence
  currentAmount: number; // pence
  linkedAccountId?: string;
  icon: string;
  deadline?: string;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

// ── Gamification ──
export interface GamificationProfile {
  totalXp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  lastCompletionDate?: string;
  totalTasksCompleted: number;
  badges: string[];
  /** Tally of completions per habit (keyed by task ID). */
  habitTallies?: Record<string, number>;
  /** Daily completion log: "YYYY-MM-DD" → list of completed habit task IDs. */
  dailyLog?: Record<string, string[]>;
  /** Durable prayer mutation receipts, keyed by local date + prayer. */
  prayerCompletionLedger?: Record<string, PrayerCompletionLedgerEntry>;
  /** Additive pillar records kept in older-reader-tolerant profile fields. */
  dailyMomentumLearn?: DailyMomentumState;
  dailyMomentumMove?: DailyMomentumState;
}

// ── Private product usage analytics ──
export type ProductUsageEventKind =
  | 'session'
  | 'navigation'
  | 'action'
  | 'outcome'
  | 'error'
  | 'performance';

export type ProductUsageOutcome = 'success' | 'failure' | 'cancelled' | 'unavailable';
export type ProductUsageDeviceClass = 'mobile' | 'tablet' | 'desktop';
export type ProductUsageInputKind = 'pointer' | 'keyboard' | 'voice' | 'assistant' | 'system';
export type ProductUsageMetadataValue = string | number | boolean | null;

/**
 * A deliberately content-free product event. Feature and action are stable
 * product taxonomy keys, never labels, user text, domain values, or provider
 * payloads.
 */
export interface ProductUsageEvent {
  eventId: string;
  schemaVersion: 1;
  sessionId: string;
  sequence: number;
  kind: ProductUsageEventKind;
  occurredAt: string;
  surface?: Surface;
  feature: string;
  action: string;
  outcome?: ProductUsageOutcome;
  durationMs?: number;
  errorCode?: string;
  target?: string;
  releaseVersion: string;
  deviceClass: ProductUsageDeviceClass;
  inputKind: ProductUsageInputKind;
  online: boolean;
  reducedMotion: boolean;
  metadata?: Record<string, ProductUsageMetadataValue>;
}

export interface ProductUsageIngestReceipt {
  accepted: number;
  duplicates: number;
}

export interface ProductUsageDiagnostics {
  enabled: boolean;
  sessionId: string | null;
  queued: number;
  accepted: number;
  duplicates: number;
  dropped: number;
  rejected: number;
  failedBatches: number;
  lastFlushAt: string | null;
  lastFailureCode: string | null;
}

// ── Settings ──
export interface Settings {
  theme: 'dark' | 'light';
  dataRetentionDays: number;
  telemetry: boolean;
  appTimezone?: string;
  googleOAuthClientId?: string;
  defaultCalendarTab?: 'month' | 'week' | 'agenda' | 'accounts';
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  goalTags?: string[];
  prayerEnabled?: boolean;
  /** Only the choice to follow this device is local. The profile holds the city. */
  prayerLocationManual?: boolean;
  prayerCity?: string;
  prayerCountry?: string;
  prayerReminderEnabled?: boolean;
  prayerReminderMinutes?: 5 | 10 | 15 | 30;
}

// ── Clock ──
export type ClockTimerStatus = 'idle' | 'running' | 'completed';
export type ClockTimerSound = 'chime' | 'bell' | 'pulse' | 'dawn';

export interface ClockStopwatchState {
  id: string;
  label: string;
  accumulatedMs: number;
  startedAt: number | null;
  laps: number[];
}

export interface ClockTimerState {
  id: string;
  label: string;
  durationMs: number;
  remainingMs: number;
  endsAt: number | null;
  status: ClockTimerStatus;
  sound: ClockTimerSound;
  alerting: boolean;
  completedAt?: string;
}

export interface ClockState {
  stopwatches: ClockStopwatchState[];
  timers: ClockTimerState[];
  nextStopwatchNumber: number;
  nextTimerNumber: number;
}

// ── Navigation ──
/** Published software references and installed-app launch links; no account data. */
export interface SoftwareReference {
  id: string;
  name: string;
  description: string;
  repositoryUrl?: string;
  websiteUrl?: string;
  downloadUrl?: string;
  launchUrl?: string;
  launchInstructions?: string;
}

export type Surface =
  | 'dashboard'
  | 'calendar'
  | 'clock'
  | 'trips'
  | 'projects'
  | 'software'
  | 'inventory'
  | 'secrets'
  | 'tasks'
  | 'employment'
  | 'finance'
  | 'health'
  | 'knowledge'
  | 'profile'
  | 'integrations'
  | 'activity'
  | 'settings'
  | 'debug';

/** Saved calculator assumptions; these never change a lender payment or bank balance. */
export interface LoanOverpaymentProfileLoan {
  loanId: string;
  balancePence: number;
  annualRatePercent: number;
  monthlyPaymentPence: number;
  monthlyExtraPence: number;
  lumpSumPence: number;
  extraStartsAfterMonths: number;
  sharePercent: number;
  matchExtra: boolean;
  repaymentMode: 'shorten-term' | 'reduce-payment';
  balanceAsOf?: string;
}

export interface LoanOverpaymentProfile {
  id: string;
  name: string;
  isDefault: boolean;
  firstPaymentMonth: string;
  selectedLoanId?: string;
  showShare: boolean;
  reviewAsOf: string;
  loans: LoanOverpaymentProfileLoan[];
}

/** Dated banking analysis. Amounts are integer pence, never live bank credentials. */
export type ExpenseGroup = 'non-discretionary' | 'necessary' | 'discretionary';

export interface ExpenseGroupAssignment {
  label: string;
  group: ExpenseGroup;
}

export interface BudgetForecastItem {
  id: string;
  label: string;
  amountPence: number;
  group: ExpenseGroup;
}

export interface BudgetForecast {
  baselineMonth: string;
  incomePence?: number;
  incomeBasis?: string;
  items: BudgetForecastItem[];
}

/** Personal cash payments only. Positive amounts are spending; negative amounts are refunds. */
export interface FinanceReviewTransaction {
  id: string;
  accountId: string;
  month: string;
  date?: string;
  merchant: string;
  description: string;
  category: string;
  amountPence: number;
  detail?: string;
  recurrence?: 'recurring' | 'one-off' | 'unknown';
  sourceIds?: string[];
  origin: 'bank' | 'user';
}

export interface FinanceReview {
  id: string;
  asOf: string;
  currency: 'GBP';
  coverage: { from: string; to: string; completeThrough: string; transactionCount: number; accountCount: number; note: string };
  accounts: { id: string; label: string; ownership: 'personal' | 'household'; balancePence: number; asOf: string }[];
  months: { month: string; incomePence: number; outflowPence: number; netPence: number; salaryPence: number; categories: { label: string; amountPence: number }[] }[];
  /** Account-owned category choices, shared across imported months. */
  expenseGroups?: ExpenseGroupAssignment[];
  budgetForecast?: BudgetForecast;
  transactions?: FinanceReviewTransaction[];
  budget: {
    incomePence: number; incomeBasis: string;
    essentials: { label: string; amountPence: number; note: string }[];
    workCostsPence: number; workCostsNote: string;
    scenarios: { label: string; status: 'planned' | 'confirmed'; monthlyAdjustmentPence: number; note: string }[];
  };
  opportunities: { label: string; monthlyPence: number; note: string; suggestedCapPence?: number }[];
  loans: {
    id: string; lender: string; purpose: string; status: 'active' | 'repaid' | 'closed';
    monthlyPaymentPence?: number; userSharePence?: number; balancePence?: number; balanceAsOf?: string;
    balanceKind: 'statement' | 'settlement' | 'estimate' | 'unknown';
    settlementPence?: number; settlementAsOf?: string; nextPaymentDate?: string;
    paymentsRemaining?: number; originalPrincipalPence?: number;
    startDate?: string; endDate?: string; aprPercent?: number; rateNote: string; notes: string; sourceIds: string[];
  }[];
  notes: string[];
  sources: { id: string; label: string; url: string; asOf: string }[];
  loanProfiles?: LoanOverpaymentProfile[];
  createdAt: string;
  updatedAt: string;
}
export type FinanceReviewDraft = Omit<FinanceReview, 'id' | 'createdAt' | 'updatedAt'>;

export interface PrayerCompetitionProgress {
  onTime: number;
  late: number;
  missed: number;
  /** Unrecorded required prayers whose recording window is open. */
  pending?: number;
}

/** Read-only prayer challenge totals. Non-obligatory, future and unclassified prayers are excluded. */
export interface PrayerCompetitionSummary extends PrayerCompetitionProgress {
  allPrayed?: boolean;
  pointsEarned?: number;
  pointsAvailable?: number;
  from: string;
  to: string;
  asOf: string;
}

export interface PrayerCompetition {
  status: 'ready' | 'not_connected' | 'unavailable';
  /** Confirmed period days excluded for both participants in this range. */
  periodDaysExcluded?: number;
  /** Sabah’s prayer completion for the fully paused range, outside the challenge score. */
  pausedPrayerProgress?: PrayerCompetitionProgress;
  self: PrayerCompetitionSummary;
  partner: PrayerCompetitionSummary | null;
}

export type AiUpdateCategory = 'coding' | 'models' | 'research';

export interface AiUpdateLink {
  label: string;
  url: string;
}

export interface AiUpdateDiscussion extends AiUpdateLink {
  preview?: string;
  points?: number;
  comments?: number;
  observedAt?: string;
}

export interface AiUpdateStory {
  id: string;
  title: string;
  summary: string;
  publishedAt: string;
  category: AiUpdateCategory;
  source: AiUpdateLink;
  discussions: AiUpdateDiscussion[];
  featured: boolean;
}

export interface AiUpdatesSnapshot {
  updatedAt: string;
  stories: AiUpdateStory[];
}
