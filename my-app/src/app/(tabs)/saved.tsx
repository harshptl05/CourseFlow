import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Colors, Layout, Radius, Shadow, Spacing } from '@/constants/theme';
import { useSaved } from '@/context/SavedContext';

export default function SavedScreen() {
  const router = useRouter();
  const { savedResources, courseAssignments, addResourceToCourse } = useSaved();
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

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
            Save a resource from Explore to add it to a course folder.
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
            const isAssigned = Boolean(assignedCourse);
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
                <View style={styles.actionRow}>
                  {resource.url ? (
                    <Pressable
                      style={styles.readButton}
                      accessibilityRole="link"
                      accessibilityLabel={`Read ${resource.title}`}
                      hitSlop={8}
                      onPress={() => {
                        Linking.openURL(resource.url as string).catch(() => {});
                      }}>
                      <ThemedText type="label" style={styles.relevance}>
                        Read
                      </ThemedText>
                      <Feather name="external-link" size={14} color={Colors.primary} />
                    </Pressable>
                  ) : null}
                  <Pressable
                    style={[styles.primaryButton, isAssigned && styles.assignedButton]}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isAssigned
                        ? `View ${resource.title} in ${assignedCourse}`
                        : `Add ${resource.title} to ${resource.courseCode}`
                    }
                    onPress={() => {
                      if (assignedCourse) {
                        router.navigate('/(tabs)/courses');
                      } else {
                        addResourceToCourse(resource.id, resource.courseCode);
                      }
                    }}>
                    <ThemedText type="label" style={styles.primaryButtonText} numberOfLines={1}>
                      {assignedCourse
                        ? `Added to ${assignedCourse} · View folder`
                        : `Add to ${resource.courseCode} folder`}
                    </ThemedText>
                    <Feather
                      name={isAssigned ? 'check' : 'folder-plus'}
                      size={15}
                      color={Colors.white}
                    />
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}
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
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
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
  primaryButton: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
  },
  assignedButton: {
    backgroundColor: Colors.accent,
  },
  primaryButtonText: {
    color: Colors.white,
  },
});
