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

function normalizeBriefTime(time: unknown): string {
  return typeof time === 'string' && DAILY_BRIEF_TIME_SLOTS.includes(time)
    ? time
    : DEFAULT_DAILY_BRIEF_TIME;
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
  userProfile: {
    ...DEFAULT_PROF_ACCOUNT,
    isSignedIn: false,
  },
  accounts: [DEFAULT_PROF_ACCOUNT],
};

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

  updateUserProfile: (updates: Partial<UserProfile>) => {
    const updatedProfile: UserProfile = {
      ...currentState.userProfile,
      ...updates,
      isSignedIn: true,
    };

    const updatedAccounts = currentState.accounts.map((acc) =>
      acc.gmail.toLowerCase() === currentState.userProfile.gmail.toLowerCase()
        ? updatedProfile
        : acc
    );

    saveState({
      ...currentState,
      userProfile: updatedProfile,
      accounts: updatedAccounts,
    });
  },

  signIn: (gmail: string, password?: string): boolean => {
    const normalizedEmail = gmail.trim().toLowerCase();
    const matchedAccount = currentState.accounts.find(
      (acc) =>
        acc.gmail.toLowerCase() === normalizedEmail && acc.password === password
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
  }) => {
    const newAccount: UserProfile = {
      name: params.name.trim() || 'Educator',
      university: params.university.trim() || 'UT Dallas',
      gmail: params.gmail.trim(),
      password: params.password,
      isSignedIn: true,
    };

    const filteredAccounts = currentState.accounts.filter(
      (acc) => acc.gmail.toLowerCase() !== newAccount.gmail.toLowerCase()
    );

    saveState({
      ...currentState,
      userProfile: newAccount,
      accounts: [...filteredAccounts, newAccount],
    });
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
    updateUserProfile: db.updateUserProfile,
    signIn: db.signIn,
    createAccount: db.createAccount,
    signOut: db.signOut,
  };
}