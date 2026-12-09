import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

export interface ContentInterest {
  id: string;
  name: string;
  enabled: boolean;
  custom?: boolean;
}

export interface UserProfile {
  name: string;
  university: string;
  gmail: string;
  password?: string;
  isSignedIn: boolean;
}

export interface StoredCourse {
  id: string;
  title: string;
  description: string;
}

export interface NotificationPrefs {
  dailyBriefAlerts: boolean;
  newCourseReads: boolean;
}

export type NotificationCategory = keyof NotificationPrefs;

export interface CourseFlowState {
  interests: ContentInterest[];
  savedResourceIds: string[];
  courseAssignments: Record<string, string>;
  courses: StoredCourse[];
  dailyBriefEnabled: boolean;
  dailyBriefTime: string;
  notificationPrefs: NotificationPrefs;
  readNotificationIds: string[];
  quickGuideDismissed: boolean;
  userProfile: UserProfile;
  accounts: UserProfile[];
}

const STORAGE_KEY = 'courseflow_db_v3';

export const DAILY_BRIEF_TIME_SLOTS: readonly string[] = Array.from({ length: 35 }, (_, i) => {
  const minutes = 5 * 60 + i * 30;
  const hour24 = Math.floor(minutes / 60);
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const suffix = hour24 < 12 ? 'AM' : 'PM';
  return `${hour12}:${minutes % 60 === 0 ? '00' : '30'} ${suffix}`;
});

const DEFAULT_DAILY_BRIEF_TIME = '7:00 AM';

const BRIEF_TIME_PATTERN = /^(1[0-2]|[1-9]):([0-5]\d)\s*(AM|PM)$/i;

function normalizeBriefTime(time: unknown): string {
  if (typeof time !== 'string') return DEFAULT_DAILY_BRIEF_TIME;
  const match = time.trim().match(BRIEF_TIME_PATTERN);
  if (!match) return DEFAULT_DAILY_BRIEF_TIME;
  return `${Number.parseInt(match[1], 10)}:${match[2]} ${match[3].toUpperCase()}`;
}

const DEFAULT_PROF_ACCOUNT: UserProfile = {
  name: 'Harsh Patel',
  university: 'UT Dallas',
  gmail: 'prof@gmail.com',
  password: 'cgs4352!',
  isSignedIn: false,
};

const DEFAULT_STATE: CourseFlowState = {
  interests: [
    { id: 'ml', name: 'Machine Learning', enabled: true },
    { id: 'se', name: 'Software Engineering', enabled: true },
    { id: 'stat', name: 'Statistics', enabled: true },
  ],
  savedResourceIds: [],
  courseAssignments: {},
  courses: [],
  dailyBriefEnabled: false,
  dailyBriefTime: DEFAULT_DAILY_BRIEF_TIME,
  notificationPrefs: { dailyBriefAlerts: true, newCourseReads: true },
  readNotificationIds: [],
  quickGuideDismissed: false,
  userProfile: {
    ...DEFAULT_PROF_ACCOUNT,
    isSignedIn: false,
  },
  accounts: [DEFAULT_PROF_ACCOUNT],
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const DOMAIN_TYPOS: Record<string, string> = {
  'gmail.co': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmail.om': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'hotmial.com': 'hotmail.com',
  'hotmal.com': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outloo.com': 'outlook.com',
  'iclod.com': 'icloud.com',
  'utdalas.edu': 'utdallas.edu',
};

const TLD_TYPOS: Record<string, string> = {
  con: 'com',
  cmo: 'com',
  ocm: 'com',
  comm: 'com',
  vom: 'com',
  xom: 'com',
  cpm: 'com',
  edi: 'edu',
  eud: 'edu',
  ed: 'edu',
  ogr: 'org',
  orh: 'org',
  nte: 'net',
  ner: 'net',
};

export interface EmailCheck {
  error: string | null;
  suggestion: string | null;
}

export function checkEmail(raw: string): EmailCheck {
  const email = raw.trim();
  if (!email) {
    return { error: 'Enter your email address.', suggestion: null };
  }
  if (!EMAIL_PATTERN.test(email) || email.includes('..')) {
    return {
      error: 'Enter a full email address, like name@utdallas.edu.',
      suggestion: null,
    };
  }

  const at = email.lastIndexOf('@');
  const local = email.slice(0, at);
  const domain = email.slice(at + 1).toLowerCase();
  const tld = domain.split('.').pop() ?? '';

  if (tld.length < 2 || !/^[a-z]+$/.test(tld)) {
    return {
      error: 'Check the ending of your email address, like .com or .edu.',
      suggestion: null,
    };
  }

  const fixedDomain =
    DOMAIN_TYPOS[domain] ??
    (TLD_TYPOS[tld] ? `${domain.slice(0, -tld.length)}${TLD_TYPOS[tld]}` : null);
  if (fixedDomain) {
    const fixed = DOMAIN_TYPOS[fixedDomain] ?? fixedDomain;
    return { error: `"${domain}" looks like a typo.`, suggestion: `${local}@${fixed}` };
  }

  return { error: null, suggestion: null };
}

export const PASSWORD_RULES: readonly { label: string; test: (password: string) => boolean }[] = [
  { label: 'At least 8 characters', test: (password) => password.length >= 8 },
  { label: 'At least one letter', test: (password) => /[A-Za-z]/.test(password) },
  { label: 'At least one number', test: (password) => /\d/.test(password) },
];

export function isStrongPassword(password: string): boolean {
  return PASSWORD_RULES.every((rule) => rule.test(password));
}

function sameEmail(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

let currentState: CourseFlowState = loadInitialState();
const listeners = new Set<() => void>();

function loadInitialState(): CourseFlowState {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_STATE,
          ...parsed,
          savedResourceIds: Array.isArray(parsed.savedResourceIds)
            ? parsed.savedResourceIds
            : [],
          courseAssignments: parsed.courseAssignments ?? {},
          courses: Array.isArray(parsed.courses) ? parsed.courses : [],
          dailyBriefTime: normalizeBriefTime(parsed.dailyBriefTime),
          notificationPrefs: loadNotificationPrefs(parsed),
          readNotificationIds: Array.isArray(parsed.readNotificationIds)
            ? parsed.readNotificationIds
            : [],
          quickGuideDismissed: parsed.quickGuideDismissed === true,
          userProfile: {
            ...DEFAULT_STATE.userProfile,
            ...(parsed.userProfile || {}),
          },
          accounts: parsed.accounts?.length ? parsed.accounts : [DEFAULT_PROF_ACCOUNT],
        };
      }
    } catch {
      // Fallback to default state if storage is blocked
    }
  }
  return DEFAULT_STATE;
}

function loadNotificationPrefs(parsed: any): NotificationPrefs {
  const prefs = parsed.notificationPrefs;
  if (prefs && typeof prefs === 'object') {
    return {
      dailyBriefAlerts: prefs.dailyBriefAlerts !== false,
      newCourseReads: prefs.newCourseReads !== false,
    };
  }
  // Older saves stored a single on/off switch for every notification type
  if (typeof parsed.notificationsEnabled === 'boolean') {
    return {
      dailyBriefAlerts: parsed.notificationsEnabled,
      newCourseReads: parsed.notificationsEnabled,
    };
  }
  return DEFAULT_STATE.notificationPrefs;
}

function saveState(nextState: CourseFlowState) {
  currentState = nextState;
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore write errors
    }
  }
  listeners.forEach((listener) => listener());
}

export const db = {
  getState: () => currentState,

  toggleInterest: (id: string) => {
    const updated = currentState.interests.map((item) =>
      item.id === id ? { ...item, enabled: !item.enabled } : item
    );
    saveState({ ...currentState, interests: updated });
  },

  setInterests: (interests: ContentInterest[]) => {
    saveState({ ...currentState, interests });
  },

  toggleSavedResource: (resourceId: string) => {
    const exists = currentState.savedResourceIds.includes(resourceId);
    if (exists) {
      const courseAssignments = { ...currentState.courseAssignments };
      delete courseAssignments[resourceId];
      saveState({
        ...currentState,
        savedResourceIds: currentState.savedResourceIds.filter((id) => id !== resourceId),
        courseAssignments,
      });
      return;
    }

    saveState({
      ...currentState,
      savedResourceIds: [...currentState.savedResourceIds, resourceId],
    });
  },

  saveArticle: (resourceId: string) => {
    if (currentState.savedResourceIds.includes(resourceId)) {
      return;
    }

    saveState({
      ...currentState,
      savedResourceIds: [...currentState.savedResourceIds, resourceId],
    });
  },

  unsaveArticle: (resourceId: string) => {
    const savedResourceIds = currentState.savedResourceIds.filter((id) => id !== resourceId);
    const courseAssignments = { ...currentState.courseAssignments };
    delete courseAssignments[resourceId];

    if (
      savedResourceIds.length === currentState.savedResourceIds.length &&
      courseAssignments[resourceId] === currentState.courseAssignments[resourceId]
    ) {
      return;
    }

    saveState({
      ...currentState,
      savedResourceIds,
      courseAssignments,
    });
  },

  addArticleToCourse: (resourceId: string, courseCode: string) => {
    if (currentState.courseAssignments[resourceId] === courseCode) {
      return;
    }

    saveState({
      ...currentState,
      courseAssignments: {
        ...currentState.courseAssignments,
        [resourceId]: courseCode,
      },
    });
  },

  removeArticleFromCourse: (resourceId: string, courseCode: string) => {
    if (currentState.courseAssignments[resourceId] !== courseCode) {
      return;
    }

    const courseAssignments = { ...currentState.courseAssignments };
    delete courseAssignments[resourceId];
    saveState({ ...currentState, courseAssignments });
  },

  addCourse: (course: StoredCourse) => {
    if (currentState.courses.some((item) => item.id === course.id)) {
      return;
    }

    saveState({
      ...currentState,
      courses: [...currentState.courses, course],
    });
  },

  deleteCourse: (courseCode: string) => {
    const courses = currentState.courses.filter((course) => course.id !== courseCode);
    const courseAssignments = Object.entries(currentState.courseAssignments).reduce<
      Record<string, string>
    >((remaining, [resourceId, assignedCourse]) => {
      if (assignedCourse !== courseCode) {
        remaining[resourceId] = assignedCourse;
      }
      return remaining;
    }, {});

    if (
      courses.length === currentState.courses.length &&
      Object.keys(courseAssignments).length === Object.keys(currentState.courseAssignments).length
    ) {
      return;
    }

    saveState({ ...currentState, courses, courseAssignments });
  },

  toggleDailyBrief: () => {
    saveState({
      ...currentState,
      dailyBriefEnabled: !currentState.dailyBriefEnabled,
    });
  },

  setDailyBriefTime: (time: string) => {
    saveState({
      ...currentState,
      dailyBriefTime: normalizeBriefTime(time),
    });
  },

  setDailyBrief: (enabled: boolean, time: string) => {
    saveState({
      ...currentState,
      dailyBriefEnabled: enabled,
      dailyBriefTime: normalizeBriefTime(time),
    });
  },

  setNotificationPrefs: (prefs: NotificationPrefs) => {
    saveState({ ...currentState, notificationPrefs: { ...prefs } });
  },

  markNotificationsRead: (ids: string[]) => {
    const unseen = ids.filter((id) => !currentState.readNotificationIds.includes(id));
    if (unseen.length === 0) {
      return;
    }
    saveState({
      ...currentState,
      readNotificationIds: [...currentState.readNotificationIds, ...unseen],
    });
  },

  dismissQuickGuide: () => {
    if (currentState.quickGuideDismissed) {
      return;
    }
    saveState({ ...currentState, quickGuideDismissed: true });
  },

  updateUserProfile: (updates: Partial<UserProfile>) => {
    const updatedProfile: UserProfile = {
      ...currentState.userProfile,
      ...updates,
      isSignedIn: true,
    };

    const updatedAccounts = currentState.accounts.map((acc) =>
      sameEmail(acc.gmail, currentState.userProfile.gmail) ? updatedProfile : acc
    );

    saveState({
      ...currentState,
      userProfile: updatedProfile,
      accounts: updatedAccounts,
    });
  },

  accountExists: (gmail: string): boolean =>
    currentState.accounts.some((acc) => sameEmail(acc.gmail, gmail)),

  changePassword: (currentPassword: string, newPassword: string): boolean => {
    if (currentState.userProfile.password !== currentPassword) {
      return false;
    }
    db.updateUserProfile({ password: newPassword });
    return true;
  },

  resetPassword: (gmail: string, newPassword: string): boolean => {
    if (!db.accountExists(gmail)) {
      return false;
    }

    const isCurrentUser = sameEmail(currentState.userProfile.gmail, gmail);
    saveState({
      ...currentState,
      userProfile: isCurrentUser
        ? { ...currentState.userProfile, password: newPassword }
        : currentState.userProfile,
      accounts: currentState.accounts.map((acc) =>
        sameEmail(acc.gmail, gmail) ? { ...acc, password: newPassword } : acc
      ),
    });
    return true;
  },

  signIn: (gmail: string, password?: string): boolean => {
    const matchedAccount = currentState.accounts.find(
      (acc) => sameEmail(acc.gmail, gmail) && acc.password === password
    );

    if (!matchedAccount) {
      return false;
    }

    saveState({
      ...currentState,
      userProfile: {
        ...matchedAccount,
        isSignedIn: true,
      },
    });
    return true;
  },

  createAccount: (params: {
    name: string;
    university: string;
    gmail: string;
    password?: string;
  }): boolean => {
    if (db.accountExists(params.gmail)) {
      return false;
    }

    const newAccount: UserProfile = {
      name: params.name.trim() || 'Educator',
      university: params.university.trim() || 'UT Dallas',
      gmail: params.gmail.trim(),
      password: params.password,
      isSignedIn: true,
    };

    saveState({
      ...currentState,
      userProfile: newAccount,
      accounts: [...currentState.accounts, newAccount],
    });
    return true;
  },

  signOut: () => {
    saveState({
      ...currentState,
      userProfile: {
        ...currentState.userProfile,
        isSignedIn: false,
      },
    });
  },
};

export function useCourseFlowDB() {
  const [state, setState] = useState<CourseFlowState>(currentState);

  useEffect(() => {
    const handleUpdate = () => setState(currentState);
    listeners.add(handleUpdate);
    return () => {
      listeners.delete(handleUpdate);
    };
  }, []);

  return {
    interests: state.interests,
    savedResourceIds: state.savedResourceIds,
    courseAssignments: state.courseAssignments,
    courses: state.courses,
    dailyBriefEnabled: state.dailyBriefEnabled,
    dailyBriefTime: state.dailyBriefTime,
    notificationPrefs: state.notificationPrefs,
    readNotificationIds: state.readNotificationIds,
    quickGuideDismissed: state.quickGuideDismissed,
    userProfile: state.userProfile,
    toggleInterest: db.toggleInterest,
    setInterests: db.setInterests,
    toggleSavedResource: db.toggleSavedResource,
    saveArticle: db.saveArticle,
    unsaveArticle: db.unsaveArticle,
    addArticleToCourse: db.addArticleToCourse,
    removeArticleFromCourse: db.removeArticleFromCourse,
    addCourse: db.addCourse,
    deleteCourse: db.deleteCourse,
    toggleDailyBrief: db.toggleDailyBrief,
    setDailyBriefTime: db.setDailyBriefTime,
    setDailyBrief: db.setDailyBrief,
    setNotificationPrefs: db.setNotificationPrefs,
    markNotificationsRead: db.markNotificationsRead,
    dismissQuickGuide: db.dismissQuickGuide,
    updateUserProfile: db.updateUserProfile,
    accountExists: db.accountExists,
    changePassword: db.changePassword,
    resetPassword: db.resetPassword,
    signIn: db.signIn,
    createAccount: db.createAccount,
    signOut: db.signOut,
  };
}