import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ArticleActionButton, ArticleCard } from '@/components/article-card';
import { CourseCard } from '@/components/course-card';
import { ThemedText } from '@/components/themed-text';
import { Colors, Layout, Radius, Shadow, Spacing } from '@/constants/theme';
import { ARTICLES, COURSE_TOPICS, getArticlesForCourse, type Article } from '@/data/articles';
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

const PUBLISHER_CHIPS = Array.from(
  new Set(ARTICLES.map((article) => article.source.split('·')[0].trim())),
);

export default function HomeScreen() {
  const router = useRouter();
  const { isResourceSaved, saveResource, removeResource, courseCounts } = useSaved();
  const totalReads = ARTICLES.length;
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);

  const openTopic = (topic: string) => {
    router.push({ pathname: '/search', params: { topic } });
  };

  const handleToggleSave = async (article: Article) => {
    if (isResourceSaved(article.id)) {
      await removeResource(article.id);
      return;
    }

    await saveResource(toResource(article));
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}>
      <View style={styles.hero}>
      <ThemedText type="display">{'Your feed,\ncurated for the courses you teach.'}</ThemedText>
      <Pressable
          style={({ pressed }) => [styles.digest, pressed && styles.digestPressed]}
          accessibilityRole="button"
          accessibilityLabel="Search materials or courses"
          onPress={() => router.push('/search')}>
          <View style={styles.digestIcon}>
          <Feather name="search" size={24} color={Colors.primary} />
          </View>
          <View style={styles.digestCopy}>
          <ThemedText type="label">Search materials or courses</ThemedText>
            <ThemedText type="caption" color="muted">
              {totalReads} curated reads across {COURSE_TOPICS.length} courses
            </ThemedText>
          </View>
          <Feather name="arrow-right" size={16} color={Colors.primary} />
        </Pressable>

        <View style={styles.sourcesWrap}>
          <ThemedText type="caption" color="muted">
            Sources
          </ThemedText>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.sourcesRow}>
            {PUBLISHER_CHIPS.map((publisher) => (
              <View key={publisher} style={styles.sourceTag}>
                <ThemedText type="meta" color="muted">
                  {publisher}
                </ThemedText>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>

      <View style={styles.section}>
        <ThemedText type="label">For your courses</ThemedText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.courses}>
          {COURSE_TOPICS.map((course) => {
            const articles = getArticlesForCourse(course.code);

            return (
              <CourseCard
                key={course.code}
                code={course.code}
                icon={course.icon}
                addedCount={courseCounts[course.code]?.addedCount ?? 0}
                suggestedCount={courseCounts[course.code]?.suggestedCount ?? articles.length}
                suggestedReads={`• ${course.topic}`}
                surface={course.surface}
                onPress={() => openTopic(course.topic)}
              />
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <ThemedText type="label">Latest picks</ThemedText>
          <Pressable
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="See all resources"
            onPress={() => router.push('/search')}>
            <ThemedText type="caption" style={styles.seeAll}>
              See all
            </ThemedText>
          </Pressable>
        </View>
<ThemedText type="caption" color="muted">
  Filter by course
</ThemedText>
<ScrollView
  horizontal
  showsHorizontalScrollIndicator={false}
  contentContainerStyle={styles.sourcesRow}>
  <Pressable
    style={[
      styles.sourceTag,
      selectedCourse === null && styles.selectedCourseTag, ]}
      onPress={() => setSelectedCourse(null)}>
      <ThemedText type="label">All courses</ThemedText>
      </Pressable>
      {COURSE_TOPICS.map((course) => (
        <Pressable
        key={course.code}
        style={[
          styles.sourceTag,
          selectedCourse === course.code && styles.selectedCourseTag, ]}
        onPress={() => setSelectedCourse(course.code)}>
        <ThemedText type="label">{course.code}</ThemedText>
        </Pressable>
        ))}
      </ScrollView>

        <View style={styles.feedList}>
        {COURSE_TOPICS.filter(
          (course) => selectedCourse === null || course.code === selectedCourse ).map((course) => {
            const [latest] = getArticlesForCourse(course.code);
            if (!latest) {
              return null;
            }

            const isSaved = isResourceSaved(latest.id);

            return (
              <ArticleCard
                key={latest.id}
                article={latest}
                compact
                actions={
                  <ArticleActionButton
                    label={isSaved ? 'Saved' : 'Save'}
                    status={isSaved}
                    accessibilityLabel={
                      isSaved
                        ? `Remove ${latest.title} from Saved`
                        : `Save ${latest.title} to Saved`
                    }
                    onPress={() => handleToggleSave(latest)}
                  />
                }
              />
            );
          })}
        </View>
      </View>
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
    paddingBottom: 28,
    gap: Spacing.xl,
  },
  hero: {
    gap: Spacing.lg,
  },
  digest: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    ...Shadow.card,
  },
  digestPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.99 }],
  },
  digestIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    backgroundColor: Colors.tint,
  },
  digestCopy: {
    flex: 1,
    gap: 2,
  },
  sourcesWrap: {
    gap: Spacing.xs,
  },
  sourcesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  sourceTag: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    backgroundColor: Colors.tint,
  },
  selectedCourseTag: {
  backgroundColor: Colors.white,
  borderWidth: 1,
  borderColor: Colors.primary,
  },
  section: {
    gap: Spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  courses: {
    gap: 10,
  },
  seeAll: {
    color: Colors.primary,
  },
  feedList: {
    gap: Spacing.md,
  },
});