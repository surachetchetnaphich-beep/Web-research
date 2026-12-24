export type UserRole = "ADMIN" | "ADVISOR" | "CO_ADVISOR" | "STUDENT";
export type DegreeLevel = "MASTER" | "DOCTORAL";
export type TargetDegree = "ALL" | "MASTER" | "DOCTORAL";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  degreeLevel?: DegreeLevel;
  studentCode?: string | null;
  department?: string | null;
  avatarUrl?: string | null;
  thesisId?: string | null;
}

export interface FacultyBrief {
  id: string;
  name: string;
  email: string;
  department?: string | null;
  role?: UserRole;
}

export interface StudentBrief {
  id: string;
  name: string;
  email: string;
  studentCode?: string | null;
  department?: string | null;
  avatarUrl?: string | null;
  loginCount?: number;
  lastLoginAt?: string | null;
  lastActiveAt?: string | null;
}

export interface TopActiveStudentItem {
  id: string;
  name: string;
  studentCode?: string | null;
  avatarUrl?: string | null;
  degreeLevel: DegreeLevel;
  thesisId?: string | null;
  loginCount: number;
  lastLoginAt?: string | null;
  lastActiveAt?: string | null;
}

export interface LoginActivityStats {
  masterTotalLogins: number;
  doctoralTotalLogins: number;
  combinedTotalLogins: number;
  masterActiveStudents: number;
  doctoralActiveStudents: number;
  masterStudentCount: number;
  doctoralStudentCount: number;
  topStudentsAll: TopActiveStudentItem[];
  topStudentsMaster: TopActiveStudentItem[];
  topStudentsDoctoral: TopActiveStudentItem[];
}

export interface MeetingNoteItem {
  id: string;
  thesisId: string;
  meetingDate: string;
  meetingType?: MeetingType | null;
  summary: string;
  nextAction?: string | null;
  snapshotAvg: number;
  createdAt: string;
  author: {
    id: string;
    name: string;
    role: string;
  };
}

export interface CommentItem {
  id: string;
  thesisId: string;
  parentId?: string | null;
  content: string;
  category: string;
  createdAt: string;
  updatedAt?: string;
  author: {
    id: string;
    name: string;
    role: string;
  };
  replies?: CommentItem[];
}

export type MeetingType = "IN_CLASS" | "ONLINE";

export interface MilestoneDefinition {
  key: string;
  short: string;
  full: string;
}

export type ChapterKey =
  | "chapter1"
  | "chapter2"
  | "chapter3"
  | "chapter4"
  | "chapter5";

export type ChapterNotes = Record<ChapterKey, string>;

export type ChapterLinkVisibility = "PRIVATE" | "ADVISORS" | "PEERS";

export interface ChapterLinkEntry {
  id: string;
  url: string;
  label: string;
  visibility: ChapterLinkVisibility;
  addedAt?: string;
}

export interface ChapterLinkItem {
  items: ChapterLinkEntry[];
  hiddenCount?: number;
  url: string | null;
  label: string;
  visibility: ChapterLinkVisibility;
  hiddenByPrivacy?: boolean;
}

export type ChapterLinks = Record<ChapterKey, ChapterLinkItem>;

export interface ThesisMilestones {
  milestoneProposal: boolean;
  milestoneIrb: boolean;
  milestoneEnglish: boolean;
  milestonePublication: boolean;
  milestoneDefense: boolean;
  milestoneFinalBook: boolean;
  milestoneState?: Record<string, boolean>;
}

export interface ThesisItem extends ThesisMilestones {
  id: string;
  studentId: string;
  advisorId?: string | null;
  coAdvisorId?: string | null;
  degreeLevel: DegreeLevel;
  titleTh: string;
  titleEn?: string | null;
  researchArea: string;
  ideaSummary: string;
  methodology: string;
  studentNotes: string;
  manuscriptUrl?: string | null;
  slidesUrl?: string | null;
  repositoryUrl?: string | null;
  shareLinksWithPeers: boolean;
  linksHiddenByPrivacy?: boolean;
  chapter1: number;
  chapter2: number;
  chapter3: number;
  chapter4: number;
  chapter5: number;
  chapterNotes?: ChapterNotes;
  chapterLinks?: ChapterLinks;
  averageProgress: number;
  nextAction: string;
  nextMeetingAt?: string | null;
  nextMeetingType?: MeetingType | null;
  nextMeetingLocation?: string | null;
  isFeatured: boolean;
  featuredNote?: string | null;
  status: string;
  lastAdvisorUpdate: string;
  updatedAt: string;
  student: StudentBrief;
  advisor?: FacultyBrief | null;
  coAdvisor?: FacultyBrief | null;
  advisors?: FacultyBrief[];
  coAdvisors?: FacultyBrief[];
  mentorInfo?: ThesisMentorInfo;
  _count?: {
    comments: number;
    meetingNotes: number;
  };
  meetingNotes?: MeetingNoteItem[];
  comments?: CommentItem[];
  revisionTasks?: RevisionTaskItem[];
}

export type RevisionTaskStatus = "TODO" | "STUDENT_DONE" | "VERIFIED";

export interface RevisionTaskItem {
  id: string;
  thesisId: string;
  chapter: string; // GENERAL | chapter1..chapter5
  title: string;
  note: string;
  status: RevisionTaskStatus;
  dueDate?: string | null;
  completedAt?: string | null;
  verifiedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: {
    id: string;
    name: string;
    role: string;
  };
  verifiedBy?: {
    id: string;
    name: string;
    role: string;
  } | null;
}

export interface AdminInsights {
  totalUsers: number;
  pdpaAcceptedCount: number;
  pdpaCurrentVersionCount: number;
  pdpaPolicyVersion: string;
  aiMessagesToday: number;
  aiMessages7Days: number;
  aiMessagesTotal: number;
  aiActiveUsers7Days: number;
  totalLibraryItems: number;
  sharedLibraryItems: number;
  openRevisionTasks: number;
  tokenMonitor?: AiTokenMonitorStats;
}

export interface AiTokenBucket {
  requests: number;
  promptTokens: number;
  outputTokens: number;
  thoughtTokens: number;
  totalTokens: number;
}

export interface AiTokenMonitorStats {
  today: AiTokenBucket;
  last7Days: AiTokenBucket;
  last30Days: AiTokenBucket;
  dailySeries7d: Array<{
    dateKey: string;
    label: string;
    requests: number;
    totalTokens: number;
  }>;
  byFeature7d: Array<{
    feature: "CHAT" | "EXTRACT_TASKS" | "REPORT_SUMMARY";
    requests: number;
    totalTokens: number;
  }>;
  topUsers7d: Array<{
    userId: string;
    name: string;
    role: UserRole;
    degreeLevel: DegreeLevel;
    requests: number;
    totalTokens: number;
  }>;
}

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  degreeLevel?: DegreeLevel;
  studentCode?: string | null;
  department?: string | null;
  lastLoginAt?: string | null;
  lastActiveAt?: string | null;
  loginCount?: number;
  pdpaAcceptedAt?: string | null;
  pdpaVersion?: string | null;
  createdAt: string;
  thesis?: {
    id: string;
    titleTh: string;
  } | null;
  _count?: {
    advisedTheses: number;
    coAdvisedTheses: number;
    comments: number;
  };
}

export type AnnouncementCategory =
  | "ANNOUNCEMENT"
  | "FORM"
  | "RESOURCE"
  | "SCHEDULE";

export interface AnnouncementItem {
  id: string;
  title: string;
  description: string;
  url?: string | null;
  urlLabel?: string | null;
  category: AnnouncementCategory;
  targetDegree: TargetDegree;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    name: string;
    role: string;
  };
}

export type AccentColor = "indigo" | "blue" | "teal" | "emerald" | "rose";

export type AnnouncementBarMode = "QUOTES" | "URGENT";
export type AnnouncementBarTone = "indigo" | "emerald" | "amber" | "rose";

export interface AnnouncementBarConfig {
  enabled: boolean;
  mode: AnnouncementBarMode;
  tone: AnnouncementBarTone;
  message: string;
  linkUrl: string | null;
  linkLabel: string;
  targetDegree: TargetDegree;
  dismissible: boolean;
  quotes: string[];
  rotateSeconds: number;
}

export interface SiteBranding {
  siteName: string;
  siteSubtitle: string;
  academicTerm: string;
  contactNote: string;
  logoUrl?: string | null;
  accentColor: AccentColor;
  allowPeerLinkSharing: boolean;
  milestoneDefinitions: MilestoneDefinition[];
  doctoralMilestoneDefinitions: MilestoneDefinition[];
  chatRetentionDays?: number;
  mentorThresholdPercent: number;
  announcementBar: AnnouncementBarConfig;
  aiAgentEnabled: boolean;
  aiAgentDailyLimit: number;
  aiDailyTokenLimit: number;
  aiAgentCustomPrompt: string;
}

export interface ChatContactItem {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  degreeLevel?: DegreeLevel;
  studentCode?: string | null;
  department?: string | null;
  avatarUrl?: string | null;
  thesisId?: string | null;
  thesisTitle?: string | null;
  relationLabel?: string | null;
  isOnline: boolean;
  lastActiveAt?: string | null;
  lastLoginAt?: string | null;
  unreadCount: number;
  lastMessage?: {
    id: string;
    content: string;
    hasAttachment: boolean;
    createdAt: string;
    isMine: boolean;
  } | null;
}

export interface ChatMessageItem {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  attachmentUrl?: string | null;
  attachmentLabel?: string | null;
  readAt?: string | null;
  createdAt: string;
}

export type FeedbackType = "EVALUATION" | "ISSUE";
export type FeedbackCategory =
  | "RESEARCH"
  | "COORDINATION"
  | "WELLBEING"
  | "SYSTEM_BUG"
  | "COMPLAINT"
  | "GENERAL";
export type FeedbackStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED";

export interface FeedbackEntryItem {
  id: string;
  type: FeedbackType;
  category: FeedbackCategory;
  title: string;
  message: string;
  ratingUsability?: number | null;
  ratingTracking?: number | null;
  ratingOverall?: number | null;
  isAnonymous: boolean;
  senderRole: string;
  degreeLevel?: DegreeLevel | null;
  status: FeedbackStatus;
  adminReply?: string | null;
  repliedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  author?: {
    id: string;
    name: string;
    email: string;
    role: string;
    studentCode?: string | null;
  } | null;
}

export interface ThesisMentorInfo {
  isMentor: boolean;
  isBestMentor: boolean;
  bestAnswerCount: number;
  answerCount: number;
}

export interface MentorProfileItem {
  userId: string;
  thesisId: string;
  name: string;
  studentCode?: string | null;
  avatarUrl?: string | null;
  degreeLevel: DegreeLevel;
  researchArea: string;
  titleTh: string;
  averageProgress: number;
  isMentor: boolean;
  isBestMentor: boolean;
  bestAnswerCount: number;
  answerCount: number;
}

export interface MentorAnswerItem {
  id: string;
  questionId: string;
  mentorId: string;
  content: string;
  isBest: boolean;
  createdAt: string;
  updatedAt: string;
  mentor: {
    id: string;
    name: string;
    studentCode?: string | null;
    degreeLevel: DegreeLevel;
    thesisId?: string | null;
    averageProgress: number;
    isMentor: boolean;
    isBestMentor: boolean;
    bestAnswerCount: number;
  };
}

export interface MentorQuestionItem {
  id: string;
  askerId: string;
  targetMentorId?: string | null;
  degreeLevel: DegreeLevel;
  chapter: string;
  title: string;
  content: string;
  status: "OPEN" | "RESOLVED";
  bestAnswerId?: string | null;
  createdAt: string;
  updatedAt: string;
  asker: {
    id: string;
    name: string;
    studentCode?: string | null;
    degreeLevel: DegreeLevel;
    thesisId?: string | null;
    averageProgress: number;
  };
  targetMentor?: {
    id: string;
    name: string;
    studentCode?: string | null;
  } | null;
  answers: MentorAnswerItem[];
}

export type ResearchLibraryCategory =
  | "PAPER"
  | "THESIS"
  | "DATASET"
  | "TOOL"
  | "BOOK"
  | "OTHER";

export interface ResearchLibraryItemDto {
  id: string;
  ownerId: string;
  title: string;
  url: string;
  authorsYear: string;
  category: ResearchLibraryCategory;
  tags: string;
  summary: string;
  isShared: boolean;
  shareToMaster: boolean;
  shareToDoctoral: boolean;
  sharedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  owner: {
    id: string;
    name: string;
    role: UserRole;
    degreeLevel: DegreeLevel;
    studentCode?: string | null;
    avatarUrl?: string | null;
  };
}
