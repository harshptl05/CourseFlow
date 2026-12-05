import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ArticleCard } from '@/components/article-card';
import { CourseCard } from '@/components/course-card';
import { ThemedText } from '@/components/themed-text';
import { Colors, Layout, Radius, Shadow, Spacing } from '@/constants/theme';
import { ARTICLES, COURSE_TOPICS, getArticlesForCourse } from '@/data/articles';

const PUBLISHER_CHIPS = Array.from(
  new Set(ARTICLES.map((article) => article.source.split('·')[0].trim())),
);

export default function HomeScreen() {
  const router = useRouter();
  const totalReads = ARTICLES.length;

  const openTopic = (topic: string) => {
    router.push({ pathname: '/search', params: { topic } });
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}>
      <View style={styles.hero}>
        <ThemedText type="display">{'Your feed,\ncurated to help you learn.'}</ThemedText>

        <Pressable
          style={({ pressed }) => [styles.digest, pressed && styles.digestPressed]}
          accessibilityRole="button"
          accessibilityLabel="Explore all curated resources"
          onPress={() => router.push('/search')}>
          <View style={styles.digestIcon}>
            <Feather name="book-open" size={16} color={Colors.primary} />
          </View>
          <View style={styles.digestCopy}>
            <ThemedText type="label">Today&apos;s reading desk</ThemedText>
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
                resourceCount={`${articles.length} ${articles.length === 1 ? 'resource' : 'resources'}`}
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

        <View style={styles.feedList}>
          {COURSE_TOPICS.map((course) => {
            const [latest] = getArticlesForCourse(course.code);
            if (!latest) {
              return null;
            }

            return <ArticleCard key={latest.id} article={latest} compact />;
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
