import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { ArticleCard } from '@/components/article-card';
import { ThemedText } from '@/components/themed-text';
import { COURSE_NAMES, getCourseCodes } from '@/constants/courses';
import { Colors, Layout, Radius, Spacing } from '@/constants/theme';
import { getArticlesForCourse, type Article } from '@/data/articles';
import { useSaved, type Resource } from '@/context/SavedContext';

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
    saveResource,
    removeResource,
    addResourceToCourse,
    isResourceSaved,
  } = useSaved();
  const [showAddCourse, setShowAddCourse] = useState(false);
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');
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
    setFormError('');
  };

  const handleAddCourse = () => {
    const trimmedTitle = title.trim();
    const trimmedCourseId = courseId.trim();
    const trimmedDescription = description.trim();

    if (!trimmedTitle || !trimmedCourseId || !trimmedDescription) {
      setFormError('Enter a title, course ID, and description.');
      return;
    }

    if (courseCodes.some((code) => code.toLowerCase() === trimmedCourseId.toLowerCase())) {
      setFormError('A course with this ID already exists.');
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

  const handleToggleSave = async (article: Article) => {
    if (isResourceSaved(article.id)) {
      await removeResource(article.id);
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

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}>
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

      <View style={styles.courseList}>
        {courseCodes.map((courseCode) => {
          const course = courses.find((item) => item.id === courseCode);
          const resources = savedResources.filter(
            (resource) => courseAssignments[resource.id] === courseCode,
          );
          const suggested = getArticlesForCourse(courseCode).filter(
            (article) => courseAssignments[article.id] !== courseCode,
          );

          return (
            <View key={courseCode} style={styles.courseFolder}>
              <View style={styles.courseHeader}>
                <View style={styles.folderIcon}>
                  <Feather name="folder" size={18} color={Colors.primary} />
                </View>
                <View style={styles.courseHeading}>
                  <ThemedText type="label">{courseCode}</ThemedText>
                  <ThemedText type="caption" color="muted">
                    {course?.title ??
                      COURSE_NAMES[courseCode] ??
                      'Course materials'}
                  </ThemedText>
                </View>
                <ThemedText type="caption" color="muted">
                  {resources.length} {resources.length === 1 ? 'resource' : 'resources'}
                </ThemedText>
              </View>

              {course?.description ? (
                <ThemedText type="body" color="muted" style={styles.courseDescription}>
                  {course.description}
                </ThemedText>
              ) : null}

              {resources.length > 0 ? (
                <View style={styles.materialList}>
                  <ThemedText type="label" style={styles.sectionHeading}>
                    Your materials
                  </ThemedText>
                  {resources.map((resource) => (
                    <View key={resource.id} style={styles.material}>
                      <Feather name="file-text" size={17} color={Colors.accent} />
                      <View style={styles.materialContent}>
                        <ThemedText type="label" style={styles.materialTitle}>
                          {resource.title}
                        </ThemedText>
                        <ThemedText type="meta" color="muted">
                          {resource.category} · {resource.dateInfo}
                        </ThemedText>
                      </View>
                      <Feather name="check-circle" size={17} color={Colors.primary} />
                    </View>
                  ))}
                </View>
              ) : (
                <ThemedText type="caption" color="muted" style={styles.emptyFolder}>
                  No materials in this folder yet.
                </ThemedText>
              )}

              {suggested.length > 0 ? (
                <View style={styles.suggestedSection}>
                  <Pressable
                    style={styles.suggestedHeader}
                    accessibilityRole="button"
                    onPress={() => toggleSuggested(courseCode)}>
                    <View>
                      <ThemedText type="label">Suggested for this course</ThemedText>
                      <ThemedText type="caption" color="muted">
                        {suggested.length} curated{' '}
                        {suggested.length === 1 ? 'resource' : 'resources'}
                      </ThemedText>
                    </View>
                    <Feather
                      name={expandedSuggested[courseCode] ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={Colors.primary}
                    />
                  </Pressable>

                  {expandedSuggested[courseCode] ? (
                    <View style={styles.suggestedList}>
                      {suggested.map((article) => (
                        <ArticleCard
                          key={article.id}
                          article={article}
                          compact
                          actions={
                            <>
                              <Pressable
                                accessibilityRole="button"
                                hitSlop={8}
                                accessibilityLabel={
                                  isResourceSaved(article.id)
                                    ? `Remove ${article.title} from your reading list`
                                    : `Save ${article.title} to your reading list`
                                }
                                onPress={() => handleToggleSave(article)}>
                                <ThemedText type="label" style={styles.linkAction}>
                                  {isResourceSaved(article.id) ? 'Saved ✓' : 'Save'}
                                </ThemedText>
                              </Pressable>
                              <Pressable
                                accessibilityRole="button"
                                hitSlop={8}
                                accessibilityLabel={`Add ${article.title} to ${courseCode}`}
                                onPress={() => handleAddToFolder(article, courseCode)}>
                                <ThemedText type="label" style={styles.linkAction}>
                                  Add to folder
                                </ThemedText>
                              </Pressable>
                            </>
                          }
                        />
                      ))}
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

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

            <ThemedText type="caption" color="muted">Course title</ThemedText>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Introduction to Biology"
              placeholderTextColor={Colors.muted}
              style={styles.input}
              accessibilityLabel="Course title"
              returnKeyType="next"
            />

            <ThemedText type="caption" color="muted">Course ID</ThemedText>
            <TextInput
              value={courseId}
              onChangeText={setCourseId}
              placeholder="e.g. BIOL 1301"
              placeholderTextColor={Colors.muted}
              style={styles.input}
              accessibilityLabel="Course ID"
              autoCapitalize="characters"
              returnKeyType="next"
            />

            <ThemedText type="caption" color="muted">Description</ThemedText>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="What is this course about?"
              placeholderTextColor={Colors.muted}
              style={[styles.input, styles.descriptionInput]}
              accessibilityLabel="Course description"
              multiline
              textAlignVertical="top"
            />

            {formError ? (
              <ThemedText type="caption" style={styles.formError}>
                {formError}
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
    </ScrollView>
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
    gap: Spacing.xl,
  },
  intro: {
    gap: Spacing.sm,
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
  courseList: {
    gap: Spacing.md,
  },
  courseFolder: {
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  courseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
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
  linkAction: {
    color: Colors.primary,
  },
  material: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingTop: Spacing.md,
  },
  materialContent: {
    flex: 1,
    gap: Spacing.xs,
  },
  materialTitle: {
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
  formError: {
    color: '#b42318',
  },
  submitButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.sm,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
  },
});
