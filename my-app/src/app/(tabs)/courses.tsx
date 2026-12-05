import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Modal,
  Pressable,
  SectionList,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { ArticleActionButton, ArticleCard } from '@/components/article-card';
import { ThemedText } from '@/components/themed-text';
import { COURSE_NAMES, getCourseCodes } from '@/constants/courses';
import { Colors, Layout, Radius, Spacing } from '@/constants/theme';
import { getArticlesForCourse, type Article } from '@/data/articles';
import { useSaved, type Course, type Resource } from '@/context/SavedContext';

type CourseSection = {
  key: string;
  courseCode: string;
  courseName: string;
  course?: Course;
  description?: string;
  resources: Resource[];
  suggested: Article[];
  addedCount: number;
  suggestedCount: number;
  data: string[];
};

type CourseFormErrors = {
  title?: string;
  courseId?: string;
  description?: string;
};

const COURSE_ID_PATTERN = /^[A-Z]{2,8}\s?-?\s?\d{2,5}$/i;

function formatCourseLabel(courseCode: string, courseName: string) {
  return `${courseCode} – ${courseName}`;
}

function normalizeCourseId(courseId: string) {
  return courseId
    .trim()
    .replace(/\s*-\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

function toResource(article: Article): Resource {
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

export default function CoursesScreen() {
  const {
    savedResources,
    courseAssignments,
    courses,
    addCourse,
    deleteCourse,
    saveResource,
    unsaveArticle,
    addResourceToCourse,
    removeArticleFromCourse,
    isResourceSaved,
    courseCounts,
    newlyAddedResourceId,
  } = useSaved();
  const [showAddCourse, setShowAddCourse] = useState(false);
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState('');
  const [description, setDescription] = useState('');
  const [formErrors, setFormErrors] = useState<CourseFormErrors>({});
  const [courseToDelete, setCourseToDelete] = useState<Course | null>(null);
  const [expandedSuggested, setExpandedSuggested] = useState<Record<string, boolean>>({});

  const toggleSuggested = (code: string) => {
    setExpandedSuggested((prev) => ({ ...prev, [code]: !prev[code] }));
  };

  const courseCodes = getCourseCodes(
    savedResources.map((resource) => resource.courseCode),
    courseAssignments,
    courses.map((course) => course.id),
  );

  const resetCourseForm = () => {
    setTitle('');
    setCourseId('');
    setDescription('');
    setFormErrors({});
  };

  const handleAddCourse = () => {
    const trimmedTitle = title.trim();
    const trimmedCourseId = normalizeCourseId(courseId);
    const trimmedDescription = description.trim();
    const errors: CourseFormErrors = {};

    if (!trimmedTitle) {
      errors.title = 'Enter a course name.';
    } else if (trimmedTitle.length < 2) {
      errors.title = 'Course name must be at least 2 characters.';
    }

    if (!trimmedCourseId) {
      errors.courseId = 'Enter a course code.';
    } else if (!COURSE_ID_PATTERN.test(trimmedCourseId)) {
      errors.courseId = 'Use a course code like CS 4375.';
    } else if (
      courseCodes.some(
        (code) => normalizeCourseId(code) === trimmedCourseId,
      )
    ) {
      errors.courseId = 'A course with this code already exists.';
    }

    if (!trimmedDescription) {
      errors.description = 'Enter a course description.';
    }

    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    addCourse({
      id: trimmedCourseId,
      title: trimmedTitle,
      description: trimmedDescription,
    });
    resetCourseForm();
    setShowAddCourse(false);
  };

  const handleDeleteCourse = () => {
    if (!courseToDelete) {
      return;
    }

    deleteCourse(courseToDelete.id);
    setCourseToDelete(null);
  };

  const handleToggleSave = async (article: Article) => {
    if (isResourceSaved(article.id)) {
      await unsaveArticle(article.id);
      return;
    }

    await saveResource(toResource(article));
  };

  const handleAddToFolder = async (article: Article, courseCode: string) => {
    if (!isResourceSaved(article.id)) {
      await saveResource(toResource(article));
    }

    addResourceToCourse(article.id, courseCode);
  };

  const courseSections: CourseSection[] = courseCodes.map((courseCode) => {
    const course = courses.find((item) => item.id === courseCode);
    const courseName = course?.title ?? COURSE_NAMES[courseCode] ?? 'Course materials';
    const resources = savedResources.filter(
      (resource) => courseAssignments[resource.id] === courseCode,
    );
    const suggested = getArticlesForCourse(courseCode).filter(
      (article) => courseAssignments[article.id] !== courseCode,
    );
    const counts = courseCounts[courseCode] ?? {
      addedCount: resources.length,
      suggestedCount: getArticlesForCourse(courseCode).length,
    };

    return {
      key: courseCode,
      courseCode,
      courseName,
      course,
      description: course?.description,
      resources,
      suggested,
      addedCount: counts.addedCount,
      suggestedCount: counts.suggestedCount,
      data: [courseCode],
    };
  });

  return (
    <View style={styles.screen}>
      <SectionList<string, CourseSection>
        sections={courseSections}
        keyExtractor={(courseCode) => courseCode}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled
        ListHeaderComponent={
          <View style={styles.intro}>
            <ThemedText type="display">Your courses</ThemedText>
            <ThemedText type="body" color="muted">
              Materials you add are organized in their course folders.
            </ThemedText>
            <Pressable
              style={styles.addCourseButton}
              accessibilityRole="button"
              onPress={() => setShowAddCourse(true)}>
              <Feather name="plus" size={17} color={Colors.white} />
              <ThemedText type="label" style={styles.addCourseButtonText}>
                Add course
              </ThemedText>
            </Pressable>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.courseHeaderSticky} accessibilityRole="header">
            <View style={styles.folderIcon}>
              <Feather name="folder" size={18} color={Colors.primary} />
            </View>
            <View style={styles.courseHeading}>
              <ThemedText type="label">
                {formatCourseLabel(section.courseCode, section.courseName)}
              </ThemedText>
              <ThemedText type="caption" color="muted">
                {section.addedCount} added · {section.suggestedCount} suggested
              </ThemedText>
            </View>
          </View>
        )}
        renderItem={({ section }) => {
          const course = section.course;

          return (
            <View style={styles.courseFolderBody}>
              {section.description ? (
                <ThemedText type="body" color="muted" style={styles.courseDescription}>
                  {section.description}
                </ThemedText>
              ) : null}

              {section.resources.length > 0 ? (
                <View style={styles.materialList}>
                  <ThemedText type="label" style={styles.sectionHeading}>
                    Your materials
                  </ThemedText>
                  {section.resources.map((resource) => (
                    <View
                      key={resource.id}
                      style={[
                        styles.material,
                        newlyAddedResourceId === resource.id && styles.materialNew,
                      ]}>
                      <Feather name="file-text" size={17} color={Colors.accent} />
                      <View style={styles.materialContent}>
                        <View style={styles.materialTitleRow}>
                          <ThemedText type="label" style={styles.materialTitle}>
                            {resource.title}
                          </ThemedText>
                          {newlyAddedResourceId === resource.id ? (
                            <View style={styles.newBadge}>
                              <ThemedText type="meta" style={styles.newBadgeText}>
                                New
                              </ThemedText>
                            </View>
                          ) : null}
                        </View>
                        <ThemedText type="meta" color="muted">
                          {resource.category} · {resource.dateInfo}
                        </ThemedText>
                        <View style={styles.materialStatus}>
                          <Feather name="check-circle" size={14} color={Colors.primary} />
                          <ThemedText type="meta" style={styles.materialStatusText}>
                            Added to {formatCourseLabel(section.courseCode, section.courseName)}
                          </ThemedText>
                        </View>
                      </View>
                      <View style={styles.materialActions}>
                        <ArticleActionButton
                          label="Remove"
                          destructive
                          accessibilityLabel={`Remove ${resource.title} from ${formatCourseLabel(
                            section.courseCode,
                            section.courseName,
                          )} folder`}
                          onPress={() =>
                            removeArticleFromCourse(resource.id, section.courseCode)
                          }
                        />
                        <ArticleActionButton
                          label="Unsave"
                          destructive
                          accessibilityLabel={`Unsave ${resource.title} from Saved`}
                          onPress={() => unsaveArticle(resource.id)}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <ThemedText type="caption" color="muted" style={styles.emptyFolder}>
                  No materials in this folder yet.
                </ThemedText>
              )}

              {section.suggested.length > 0 ? (
                <View style={styles.suggestedSection}>
                  <Pressable
                    style={styles.suggestedHeader}
                    accessibilityRole="button"
                    accessibilityState={{
                      expanded: Boolean(expandedSuggested[section.courseCode]),
                    }}
                    onPress={() => toggleSuggested(section.courseCode)}>
                    <View>
                      <ThemedText type="label">Suggested for this course</ThemedText>
                      <ThemedText type="caption" color="muted">
                        {section.suggested.length} available to add
                      </ThemedText>
                    </View>
                    <Feather
                      name={
                        expandedSuggested[section.courseCode] ? 'chevron-up' : 'chevron-down'
                      }
                      size={18}
                      color={Colors.primary}
                    />
                  </Pressable>

                  {expandedSuggested[section.courseCode] ? (
                    <View style={styles.suggestedList}>
                      {section.suggested.map((article) => {
                        const assignedCourse = courseAssignments[article.id];
                        const assignedCourseName = assignedCourse
                          ? courses.find((item) => item.id === assignedCourse)?.title ??
                            COURSE_NAMES[assignedCourse] ??
                            'Course materials'
                          : '';

                        return (
                          <ArticleCard
                            key={article.id}
                            article={article}
                            compact
                            actions={
                              <>
                                {isResourceSaved(article.id) ? (
                                  <ArticleActionButton
                                    label="Saved"
                                    status
                                    accessibilityLabel={`Remove ${article.title} from Saved`}
                                    onPress={() => handleToggleSave(article)}
                                  />
                                ) : (
                                  <ArticleActionButton
                                    label="Save"
                                    accessibilityLabel={`Save ${article.title} to Saved`}
                                    onPress={() => handleToggleSave(article)}
                                  />
                                )}
                                {assignedCourse ? (
                                  <ArticleActionButton
                                    label={`Added to ${formatCourseLabel(
                                      assignedCourse,
                                      assignedCourseName,
                                    )}`}
                                    status
                                    accessibilityLabel={`Remove ${article.title} from ${formatCourseLabel(
                                      assignedCourse,
                                      assignedCourseName,
                                    )} folder`}
                                    onPress={() =>
                                      removeArticleFromCourse(article.id, assignedCourse)
                                    }
                                  />
                                ) : null}
                                {assignedCourse === section.courseCode ? null : (
                                  <ArticleActionButton
                                    label={`Add to ${formatCourseLabel(
                                      section.courseCode,
                                      section.courseName,
                                    )} folder`}
                                    accessibilityLabel={`Add ${article.title} to ${formatCourseLabel(
                                      section.courseCode,
                                      section.courseName,
                                    )} folder`}
                                    onPress={() =>
                                      handleAddToFolder(article, section.courseCode)
                                    }
                                  />
                                )}
                              </>
                            }
                          />
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {course ? (
                <Pressable
                  style={styles.deleteCourseButton}
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${formatCourseLabel(
                    section.courseCode,
                    section.courseName,
                  )}`}
                  onPress={() => setCourseToDelete(course)}>
                  <Feather name="trash-2" size={16} color="#b42318" />
                  <ThemedText type="label" style={styles.deleteCourseText}>
                    Delete course
                  </ThemedText>
                </Pressable>
              ) : null}
            </View>
          );
        }}
      />

      <Modal
        visible={showAddCourse}
        transparent
        animationType="fade"
        onRequestClose={() => {
          resetCourseForm();
          setShowAddCourse(false);
        }}>
        <View style={styles.modalBackdrop}>
          <View style={styles.formCard}>
            <View style={styles.formHeader}>
              <ThemedText type="title">Add a course</ThemedText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close add course form"
                hitSlop={10}
                onPress={() => {
                  resetCourseForm();
                  setShowAddCourse(false);
                }}>
                <Feather name="x" size={20} color={Colors.muted} />
              </Pressable>
            </View>

            <ThemedText type="caption" color="muted">Course title *</ThemedText>
            <TextInput
              value={title}
              onChangeText={(value) => {
                setTitle(value);
                setFormErrors((current) => ({ ...current, title: undefined }));
              }}
              placeholder="e.g., Machine Learning"
              placeholderTextColor={Colors.muted}
              style={[styles.input, formErrors.title && styles.inputInvalid]}
              accessibilityLabel="Course title, required"
              accessibilityHint={formErrors.title}
              returnKeyType="next"
            />
            {formErrors.title ? (
              <ThemedText type="caption" style={styles.fieldError} accessibilityRole="alert">
                {formErrors.title}
              </ThemedText>
            ) : null}

            <ThemedText type="caption" color="muted">Course ID *</ThemedText>
            <TextInput
              value={courseId}
              onChangeText={(value) => {
                setCourseId(value);
                setFormErrors((current) => ({ ...current, courseId: undefined }));
              }}
              placeholder="e.g., CS 4375"
              placeholderTextColor={Colors.muted}
              style={[styles.input, formErrors.courseId && styles.inputInvalid]}
              accessibilityLabel="Course ID, required"
              accessibilityHint={formErrors.courseId}
              autoCapitalize="characters"
              returnKeyType="next"
            />
            {formErrors.courseId ? (
              <ThemedText type="caption" style={styles.fieldError} accessibilityRole="alert">
                {formErrors.courseId}
              </ThemedText>
            ) : null}

            <ThemedText type="caption" color="muted">Description *</ThemedText>
            <TextInput
              value={description}
              onChangeText={(value) => {
                setDescription(value);
                setFormErrors((current) => ({ ...current, description: undefined }));
              }}
              placeholder="e.g., Study machine learning methods and applications."
              placeholderTextColor={Colors.muted}
              style={[
                styles.input,
                styles.descriptionInput,
                formErrors.description && styles.inputInvalid,
              ]}
              accessibilityLabel="Course description, required"
              accessibilityHint={formErrors.description}
              multiline
              textAlignVertical="top"
            />
            {formErrors.description ? (
              <ThemedText type="caption" style={styles.fieldError} accessibilityRole="alert">
                {formErrors.description}
              </ThemedText>
            ) : null}

            <Pressable
              style={styles.submitButton}
              accessibilityRole="button"
              onPress={handleAddCourse}>
              <ThemedText type="label" style={styles.addCourseButtonText}>
                Save course
              </ThemedText>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={courseToDelete !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setCourseToDelete(null)}>
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setCourseToDelete(null)}>
          <Pressable
            style={styles.formCard}
            onPress={(event) => event.stopPropagation()}>
            <ThemedText type="title">
              Delete {courseToDelete
                ? formatCourseLabel(
                    courseToDelete.id,
                    courseToDelete.title,
                  )
                : 'course'}
              ?
            </ThemedText>
            <ThemedText type="body" color="muted">
              Materials filed here will be removed from this folder but remain in Saved.
            </ThemedText>
            <View style={styles.deleteDialogActions}>
              <Pressable
                style={styles.cancelDeleteButton}
                accessibilityRole="button"
                onPress={() => setCourseToDelete(null)}>
                <ThemedText type="label" style={styles.cancelDeleteText}>
                  Cancel
                </ThemedText>
              </Pressable>
              <Pressable
                style={styles.confirmDeleteButton}
                accessibilityRole="button"
                accessibilityLabel="Confirm delete course"
                onPress={handleDeleteCourse}>
                <ThemedText type="label" style={styles.confirmDeleteText}>
                  Delete course
                </ThemedText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  content: {
    paddingHorizontal: Layout.gutter,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xl * 2,
  },
  intro: {
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  addCourseButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    minHeight: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
  },
  addCourseButtonText: {
    color: Colors.white,
  },
  courseHeaderSticky: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    backgroundColor: Colors.white,
    zIndex: 1,
    elevation: 1,
  },
  courseFolderBody: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: Colors.border,
    borderBottomLeftRadius: Radius.lg,
    borderBottomRightRadius: Radius.lg,
    backgroundColor: Colors.white,
  },
  folderIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    backgroundColor: Colors.tint,
  },
  courseHeading: {
    flex: 1,
  },
  courseDescription: {
    marginTop: Spacing.md,
  },
  materialList: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  sectionHeading: {
    marginBottom: Spacing.xs,
  },
  suggestedSection: {
    marginTop: Spacing.lg,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: Spacing.xs,
  },
  suggestedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.xs,
  },
  suggestedList: {
    marginTop: Spacing.md,
    gap: Spacing.md,
  },
  material: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.md,
    paddingTop: Spacing.md,
  },
  materialNew: {
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: Radius.md,
    backgroundColor: Colors.tint,
  },
  materialContent: {
    flex: 1,
    minWidth: 160,
    gap: Spacing.xs,
  },
  materialTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  materialStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  materialStatusText: {
    color: Colors.primary,
  },
  newBadge: {
    paddingHorizontal: Spacing.xs,
    paddingVertical: 1,
    borderRadius: Radius.sm,
    backgroundColor: Colors.primary,
  },
  newBadgeText: {
    color: Colors.white,
  },
  materialActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  materialTitle: {
    flex: 1,
    lineHeight: 21,
  },
  emptyFolder: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: Layout.gutter,
    backgroundColor: 'rgba(32, 33, 42, 0.4)',
  },
  formCard: {
    padding: Spacing.xl,
    borderRadius: Radius.lg,
    backgroundColor: Colors.bg,
    gap: Spacing.sm,
  },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  input: {
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    color: Colors.ink,
    fontFamily: 'Inter_400Regular',
    fontSize: 15,
  },
  descriptionInput: {
    minHeight: 90,
  },
  inputInvalid: {
    borderColor: '#b42318',
  },
  fieldError: {
    color: '#b42318',
    marginTop: -Spacing.xs,
    marginBottom: Spacing.xs,
  },
  submitButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.sm,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
  },
  deleteCourseButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.lg,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderColor: '#f0b4ae',
    borderRadius: Radius.md,
    backgroundColor: '#fbe9e7',
  },
  deleteCourseText: {
    color: '#b42318',
  },
  deleteDialogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  cancelDeleteButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.md,
    backgroundColor: Colors.tint,
  },
  cancelDeleteText: {
    color: Colors.primary,
  },
  confirmDeleteButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.md,
    backgroundColor: '#b42318',
  },
  confirmDeleteText: {
    color: Colors.white,
  },
});
