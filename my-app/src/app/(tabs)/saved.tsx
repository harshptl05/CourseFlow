import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import {
  ArticleActionButton,
  ArticleStatusBadge,
  articleReaderHref,
  openFullArticle,
} from '@/components/article-card';
import { ThemedText } from '@/components/themed-text';
import { COURSE_NAMES, getCourseCodes } from '@/constants/courses';
import { Colors, Layout, Radius, Shadow, Spacing } from '@/constants/theme';
import { useSaved } from '@/context/SavedContext';
import { ARTICLES } from '@/data/articles';

export default function SavedScreen() {
  const router = useRouter();
  const {
    savedResources,
    courseAssignments,
    courses,
    addResourceToCourse,
    unsaveArticle,
    removeArticleFromCourse,
  } = useSaved();
  const [resourceToAdd, setResourceToAdd] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const courseCodes = getCourseCodes(
    savedResources.map((resource) => resource.courseCode),
    courseAssignments,
    courses.map((course) => course.id),
  );

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}>
      <View style={styles.intro}>
        <ThemedText type="display">Saved resources</ThemedText>
      </View>

      {savedResources.length === 0 ? (
        <View style={styles.emptyState}>
          <Feather name="bookmark" size={24} color={Colors.primary} />
          <ThemedText type="title">Save a resource</ThemedText>
          <ThemedText type="body" color="muted" style={styles.emptyDescription}>
            Save a resource from Explore to keep it in Saved, then add it to a course folder.
          </ThemedText>
          <Pressable
            style={({ pressed }) => [styles.exploreButton, pressed && styles.exploreButtonPressed]}
            accessibilityRole="button"
            accessibilityLabel="Explore resources"
            onPress={() => router.push('/search')}>
            <ThemedText type="label" style={styles.primaryButtonText}>
              Explore resources
            </ThemedText>
            <Feather name="arrow-right" size={16} color={Colors.white} />
          </Pressable>
        </View>
      ) : (
        <View style={styles.resourceList}>
          {savedResources.map((resource) => {
            const assignedCourse = courseAssignments[resource.id];
            const isExpanded = Boolean(expandedIds[resource.id]);

            return (
              <View key={resource.id} style={styles.resourceCard}>
                <View style={styles.cardTopRow}>
                  <ThemedText type="meta" color="muted" style={styles.category}>
                    {resource.category}
                  </ThemedText>
                  <ThemedText type="caption" style={styles.relevance}>
                    {resource.courseCode}
                  </ThemedText>
                </View>
                <ThemedText type="title" style={styles.resourceTitle}>
                  {resource.title}
                </ThemedText>
                <ThemedText type="body" color="muted" numberOfLines={isExpanded ? undefined : 2}>
                  {resource.description}
                </ThemedText>
                <View style={styles.resourceMeta}>
                  <ThemedText type="caption" color="muted">
                    {resource.dateInfo}
                  </ThemedText>
                  <Pressable
                    hitSlop={6}
                    onPress={() => toggleExpanded(resource.id)}
                    accessibilityRole="button">
                    <ThemedText type="caption" style={styles.relevance}>
                      {isExpanded ? 'Show less' : 'Read more'}
                    </ThemedText>
                  </Pressable>
                </View>
                <View style={styles.courseActions}>
                  {resource.url ? (
                    <Pressable
                      style={styles.readButton}
                      accessibilityRole="link"
                      accessibilityLabel={`Read ${resource.title}`}
                      hitSlop={8}
                      onPress={() => {
                        if (ARTICLES.some((article) => article.id === resource.id)) {
                          router.push(articleReaderHref(resource.id));
                        } else {
                          openFullArticle(resource.url as string);
                        }
                      }}>
                      <Feather name="book-open" size={14} color={Colors.primary} />
                      <ThemedText type="label" style={styles.relevance}>
                        Read
                      </ThemedText>
                    </Pressable>
                  ) : null}
                  {assignedCourse ? (
                    <>
                      <ArticleStatusBadge label={`Added to ${assignedCourse}`} />
                      <ArticleActionButton
                        label="Remove from folder"
                        destructive
                        accessibilityLabel={`Remove ${resource.title} from ${assignedCourse} folder`}
                        onPress={() => removeArticleFromCourse(resource.id, assignedCourse)}
                      />
                      <Pressable
                        style={styles.viewFolder}
                        accessibilityRole="button"
                        accessibilityLabel={`View ${resource.title} in ${assignedCourse}`}
                        onPress={() => router.navigate('/(tabs)/courses')}>
                        <ThemedText type="label" style={styles.relevance}>
                          View folder
                        </ThemedText>
                        <Feather name="arrow-right" size={14} color={Colors.primary} />
                      </Pressable>
                    </>
                  ) : (
                    <ArticleActionButton
                      label="Add to course"
                      accessibilityLabel={`Add ${resource.title} to a course`}
                      onPress={() => setResourceToAdd(resource.id)}
                    />
                  )}
                  <ArticleActionButton
                    label="Unsave"
                    destructive
                    accessibilityLabel={`Unsave ${resource.title} from Saved`}
                    onPress={() => unsaveArticle(resource.id)}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}

      <Modal
        visible={resourceToAdd !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setResourceToAdd(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setResourceToAdd(null)}>
          <Pressable style={styles.coursePicker} onPress={(event) => event.stopPropagation()}>
            <View style={styles.pickerHeader}>
              <ThemedText type="title">Add to course</ThemedText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close course picker"
                hitSlop={10}
                onPress={() => setResourceToAdd(null)}>
                <Feather name="x" size={20} color={Colors.muted} />
              </Pressable>
            </View>
            {courseCodes.map((courseCode) => {
              const courseTitle =
                courses.find((course) => course.id === courseCode)?.title ??
                COURSE_NAMES[courseCode] ??
                'Course materials';

              return (
                <Pressable
                  key={courseCode}
                  style={styles.courseOption}
                  accessibilityRole="button"
                  accessibilityLabel={`Add to ${courseCode} — ${courseTitle}`}
                  onPress={() => {
                    if (resourceToAdd) {
                      addResourceToCourse(resourceToAdd, courseCode);
                    }
                    setResourceToAdd(null);
                  }}>
                  <View style={styles.courseOptionText}>
                    <ThemedText type="label">{courseCode}</ThemedText>
                    <ThemedText type="caption" color="muted">{courseTitle}</ThemedText>
                  </View>
                  <Feather name="folder-plus" size={18} color={Colors.primary} />
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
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
  emptyState: {
    alignItems: 'center',
    padding: Spacing.xl,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    gap: Spacing.md,
    ...Shadow.card,
  },
  emptyDescription: {
    textAlign: 'center',
  },
  primaryButtonText: {
    color: Colors.white,
  },
  exploreButton: {
    minHeight: Layout.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
  },
  exploreButtonPressed: {
    opacity: 0.85,
  },
  resourceList: {
    gap: Spacing.md,
  },
  resourceCard: {
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    gap: Spacing.xs,
    ...Shadow.card,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  category: {
    letterSpacing: 0.5,
  },
  resourceTitle: {
    fontSize: 16,
    lineHeight: 22,
  },
  resourceMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  relevance: {
    color: Colors.primary,
  },
  readButton: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.tint,
  },
  courseActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  viewFolder: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: Layout.gutter,
    backgroundColor: 'rgba(32, 33, 42, 0.4)',
  },
  coursePicker: {
    padding: Spacing.lg,
    borderRadius: Radius.xl,
    backgroundColor: Colors.bg,
    gap: Spacing.sm,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  courseOption: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
  },
  courseOptionText: {
    gap: 2,
  },
});
