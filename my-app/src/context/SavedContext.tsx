import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { COURSE_NAMES } from '@/constants/courses';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { ARTICLES, COURSE_TOPICS, getArticlesForCourse } from '@/data/articles';
import { db } from '@/db/store';

export type Resource = {
  id: string;
  title: string;
  category: string;
  description: string;
  courseCode: string;
  dateInfo: string;
  url?: string;
};

export type Course = {
  id: string;
  title: string;
  description: string;
};

export type CourseResourceCounts = {
  addedCount: number;
  suggestedCount: number;
};

type SavedContextValue = {
  savedResources: Resource[];
  courseAssignments: Record<string, string>;
  courses: Course[];
  courseCounts: Record<string, CourseResourceCounts>;
  newlyAddedResourceId: string | null;
  saveResource: (resource: Resource) => Promise<void>;
  unsaveArticle: (resourceId: string) => Promise<void>;
  removeResource: (resourceId: string) => Promise<void>;
  addCourse: (course: Course) => void;
  deleteCourse: (courseCode: string) => void;
  addResourceToCourse: (resourceId: string, courseCode: string) => void;
  removeArticleFromCourse: (resourceId: string, courseCode: string) => void;
  isResourceInCourse: (resourceId: string, courseCode: string) => boolean;
  isResourceSaved: (resourceId: string) => boolean;
};

type UndoAction =
  | { type: 'save'; resource: Resource }
  | {
      type: 'unsave';
      resourceId: string;
      resource?: Resource;
      courseCode?: string;
    }
  | {
      type: 'addToCourse';
      resourceId: string;
      courseCode: string;
      previousCourseCode?: string;
    }
  | { type: 'removeFromCourse'; resourceId: string; courseCode: string };

function toResource(article: (typeof ARTICLES)[number]): Resource {
  return {
    id: article.id,
    title: article.title,
    category: article.source,
    description: article.summary,
    courseCode: article.courseCode,
    dateInfo: article.dateInfo,
    url: article.url,
  };
}

const SavedContext = createContext<SavedContextValue | undefined>(undefined);

export function SavedProvider({ children }: { children: React.ReactNode }) {
  const [savedResources, setSavedResources] = useState<Resource[]>(() => {
    const savedIds = new Set(db.getState().savedResourceIds);
    return ARTICLES.filter((article) => savedIds.has(article.id)).map(toResource);
  });
  const [courseAssignments, setCourseAssignments] = useState<Record<string, string>>(
    () => db.getState().courseAssignments,
  );
  const [courses, setCourses] = useState<Course[]>(() => db.getState().courses);
  const [newlyAddedResourceId, setNewlyAddedResourceId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [undoAction, setUndoAction] = useState<UndoAction | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const newlyAddedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, action: UndoAction) => {
    setToastMessage(message);
    setUndoAction(action);
    if (toastTimer.current) {
      clearTimeout(toastTimer.current);
    }
    toastTimer.current = setTimeout(() => {
      setToastMessage(null);
      setUndoAction(null);
      toastTimer.current = null;
    }, 5000);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) {
        clearTimeout(toastTimer.current);
      }
      if (newlyAddedTimer.current) {
        clearTimeout(newlyAddedTimer.current);
      }
    },
    [],
  );

  const markNewlyAdded = useCallback((resourceId: string) => {
    setNewlyAddedResourceId(resourceId);
    if (newlyAddedTimer.current) {
      clearTimeout(newlyAddedTimer.current);
    }
    newlyAddedTimer.current = setTimeout(() => {
      setNewlyAddedResourceId(null);
      newlyAddedTimer.current = null;
    }, 8000);
  }, []);

  const clearNewlyAdded = useCallback((resourceId: string) => {
    if (newlyAddedResourceId !== resourceId) {
      return;
    }

    setNewlyAddedResourceId(null);
    if (newlyAddedTimer.current) {
      clearTimeout(newlyAddedTimer.current);
      newlyAddedTimer.current = null;
    }
  }, [newlyAddedResourceId]);

  const saveResource = useCallback(async (resource: Resource) => {
    if (savedResources.some((item) => item.id === resource.id)) {
      return;
    }

    db.saveArticle(resource.id);
    setSavedResources((currentResources) =>
      currentResources.some((item) => item.id === resource.id)
        ? currentResources
        : [...currentResources, resource],
    );
    showToast('Saved to Saved', { type: 'save', resource });
  }, [savedResources, showToast]);

  const unsaveArticle = useCallback(async (resourceId: string) => {
    const resource = savedResources.find((item) => item.id === resourceId);
    const courseCode = courseAssignments[resourceId];
    const isSaved = resource || db.getState().savedResourceIds.includes(resourceId);

    if (!isSaved && !courseCode) {
      return;
    }

    db.unsaveArticle(resourceId);
    clearNewlyAdded(resourceId);
    setSavedResources((currentResources) =>
      currentResources.filter((resource) => resource.id !== resourceId),
    );
    setCourseAssignments((currentAssignments) => {
      const remainingAssignments = { ...currentAssignments };
      delete remainingAssignments[resourceId];
      return remainingAssignments;
    });
    const courseTitle = courseCode
      ? courses.find((course) => course.id === courseCode)?.title ?? COURSE_NAMES[courseCode]
      : undefined;
    const removedFrom = courseCode
      ? `Removed from Saved and ${courseCode}${courseTitle ? ` — ${courseTitle}` : ''}`
      : 'Removed from Saved';
    showToast(removedFrom, {
      type: 'unsave',
      resourceId,
      resource,
      courseCode,
    });
  }, [clearNewlyAdded, courseAssignments, courses, savedResources, showToast]);

  const removeResource = useCallback(
    (resourceId: string) => unsaveArticle(resourceId),
    [unsaveArticle],
  );

  const addResourceToCourse = useCallback((resourceId: string, courseCode: string) => {
    const previousCourseCode = courseAssignments[resourceId];
    if (previousCourseCode === courseCode) {
      return;
    }

    db.addArticleToCourse(resourceId, courseCode);
    markNewlyAdded(resourceId);
    setCourseAssignments((currentAssignments) => ({
      ...currentAssignments,
      [resourceId]: courseCode,
    }));
    const courseTitle = courses.find((course) => course.id === courseCode)?.title ??
      COURSE_NAMES[courseCode];
    showToast(`Added to ${courseCode}${courseTitle ? ` — ${courseTitle}` : ''}`, {
      type: 'addToCourse',
      resourceId,
      courseCode,
      previousCourseCode,
    });
  }, [courseAssignments, courses, markNewlyAdded, showToast]);

  const removeArticleFromCourse = useCallback((resourceId: string, courseCode: string) => {
    if (courseAssignments[resourceId] !== courseCode) {
      return;
    }

    db.removeArticleFromCourse(resourceId, courseCode);
    clearNewlyAdded(resourceId);
    setCourseAssignments((currentAssignments) => {
      const remainingAssignments = { ...currentAssignments };
      delete remainingAssignments[resourceId];
      return remainingAssignments;
    });
    const courseTitle = courses.find((course) => course.id === courseCode)?.title ??
      COURSE_NAMES[courseCode];
    showToast(
      `Removed from ${courseCode}${courseTitle ? ` — ${courseTitle}` : ' folder'}`,
      { type: 'removeFromCourse', resourceId, courseCode },
    );
  }, [clearNewlyAdded, courseAssignments, courses, showToast]);

  const addCourse = useCallback((course: Course) => {
    if (courses.some((currentCourse) => currentCourse.id === course.id)) {
      return;
    }

    db.addCourse(course);
    setCourses((currentCourses) => [...currentCourses, course]);
  }, [courses]);

  const deleteCourse = useCallback((courseCode: string) => {
    db.deleteCourse(courseCode);
    setCourses((currentCourses) =>
      currentCourses.filter((course) => course.id !== courseCode),
    );
    setCourseAssignments((currentAssignments) =>
      Object.entries(currentAssignments).reduce<Record<string, string>>(
        (remaining, [resourceId, assignedCourse]) => {
          if (assignedCourse !== courseCode) {
            remaining[resourceId] = assignedCourse;
          }
          return remaining;
        },
        {},
      ),
    );
  }, []);

  const isResourceInCourse = useCallback(
    (resourceId: string, courseCode: string) => courseAssignments[resourceId] === courseCode,
    [courseAssignments],
  );

  const isResourceSaved = useCallback(
    (resourceId: string) => savedResources.some((resource) => resource.id === resourceId),
    [savedResources],
  );

  const courseCounts = useMemo(() => {
    const courseCodes = new Set([
      ...COURSE_TOPICS.map((course) => course.code),
      ...savedResources.map((resource) => resource.courseCode),
      ...Object.values(courseAssignments),
      ...courses.map((course) => course.id),
    ]);

    return Array.from(courseCodes).reduce<Record<string, CourseResourceCounts>>(
      (counts, courseCode) => {
        counts[courseCode] = {
          addedCount: Object.values(courseAssignments).filter(
            (assignedCourse) => assignedCourse === courseCode,
          ).length,
          suggestedCount: getArticlesForCourse(courseCode).length,
        };
        return counts;
      },
      {},
    );
  }, [courseAssignments, courses, savedResources]);

  const undoLastAction = useCallback(() => {
    if (!undoAction) {
      return;
    }

    if (toastTimer.current) {
      clearTimeout(toastTimer.current);
      toastTimer.current = null;
    }
    setToastMessage(null);
    setUndoAction(null);

    if (undoAction.type === 'save') {
      db.unsaveArticle(undoAction.resource.id);
      clearNewlyAdded(undoAction.resource.id);
      setSavedResources((currentResources) =>
        currentResources.filter((resource) => resource.id !== undoAction.resource.id),
      );
      setCourseAssignments((currentAssignments) => {
        const remainingAssignments = { ...currentAssignments };
        delete remainingAssignments[undoAction.resource.id];
        return remainingAssignments;
      });
      return;
    }

    if (undoAction.type === 'unsave') {
      const { resourceId, resource, courseCode } = undoAction;
      db.saveArticle(resourceId);
      if (courseCode) {
        db.addArticleToCourse(resourceId, courseCode);
        markNewlyAdded(resourceId);
      }
      if (resource) {
        setSavedResources((currentResources) =>
          currentResources.some((savedResource) => savedResource.id === resourceId)
            ? currentResources
            : [...currentResources, resource],
        );
      }
      if (courseCode) {
        setCourseAssignments((currentAssignments) => ({
          ...currentAssignments,
          [resourceId]: courseCode,
        }));
      }
      return;
    }

    if (undoAction.type === 'addToCourse') {
      const { resourceId, courseCode, previousCourseCode } = undoAction;
      if (previousCourseCode) {
        db.addArticleToCourse(resourceId, previousCourseCode);
        markNewlyAdded(resourceId);
        setCourseAssignments((currentAssignments) => ({
          ...currentAssignments,
          [resourceId]: previousCourseCode,
        }));
      } else {
        db.removeArticleFromCourse(resourceId, courseCode);
        clearNewlyAdded(resourceId);
        setCourseAssignments((currentAssignments) => {
          const remainingAssignments = { ...currentAssignments };
          delete remainingAssignments[resourceId];
          return remainingAssignments;
        });
      }
      return;
    }

    db.addArticleToCourse(undoAction.resourceId, undoAction.courseCode);
    markNewlyAdded(undoAction.resourceId);
    setCourseAssignments((currentAssignments) => ({
      ...currentAssignments,
      [undoAction.resourceId]: undoAction.courseCode,
    }));
  }, [clearNewlyAdded, markNewlyAdded, undoAction]);

  const value = useMemo<SavedContextValue>(
    () => ({
      savedResources,
      courseAssignments,
      courses,
      courseCounts,
      newlyAddedResourceId,
      saveResource,
      unsaveArticle,
      removeResource,
      addCourse,
      deleteCourse,
      addResourceToCourse,
      removeArticleFromCourse,
      isResourceInCourse,
      isResourceSaved,
    }),
    [
      savedResources,
      courseAssignments,
      courses,
      courseCounts,
      newlyAddedResourceId,
      saveResource,
      unsaveArticle,
      removeResource,
      addCourse,
      deleteCourse,
      addResourceToCourse,
      removeArticleFromCourse,
      isResourceInCourse,
      isResourceSaved,
    ],
  );

  return (
    <SavedContext.Provider value={value}>
      <View style={styles.provider}>
        {children}
        {toastMessage ? (
          <View pointerEvents="box-none" style={styles.toastContainer}>
            <View style={styles.toast} accessibilityRole="alert" accessibilityLiveRegion="polite">
              <Feather name="check-circle" size={18} color={Colors.white} />
              <ThemedText type="label" style={styles.toastText}>
                {toastMessage}
              </ThemedText>
              {undoAction ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Undo last action"
                  hitSlop={8}
                  onPress={undoLastAction}>
                  <ThemedText type="label" style={styles.undoText}>
                    Undo
                  </ThemedText>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : null}
      </View>
    </SavedContext.Provider>
  );
}

export function useSaved() {
  const context = useContext(SavedContext);

  if (!context) {
    throw new Error('useSaved must be used within a SavedProvider');
  }

  return context;
}

const styles = StyleSheet.create({
  provider: {
    flex: 1,
  },
  toastContainer: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  toast: {
    maxWidth: '100%',
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: '#237547',
  },
  toastText: {
    color: Colors.white,
    flexShrink: 1,
  },
  undoText: {
    color: Colors.white,
    textDecorationLine: 'underline',
  },
});
