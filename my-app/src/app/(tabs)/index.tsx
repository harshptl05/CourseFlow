import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ArticleActionButton, ArticleCard } from '@/components/article-card';
import { CourseCard } from '@/components/course-card';
import { HelpModal } from '@/components/help-modal';
import { InfoTooltip, TooltipPoint } from '@/components/info-tooltip';
import { ThemedText } from '@/components/themed-text';
import { Colors, Layout, Radius, Shadow, Spacing } from '@/constants/theme';
import { ARTICLES, COURSE_TOPICS, getArticlesForCourse, type Article } from '@/data/articles';
import { useSaved, type Resource } from '@/context/SavedContext';
import { useCourseFlowDB } from '@/db/store';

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
<<<<<<< HEAD
  const { isResourceSaved, saveResource, removeResource, courseCounts } = useSaved();
  const { quickGuideDismissed, dismissQuickGuide } = useCourseFlowDB();
  const [helpVisible, setHelpVisible] = useState(false);
=======
  const {
    isResourceSaved,
    saveResource,
    removeResource,
    addResourceToCourse,
    removeArticleFromCourse,
    courseAssignments,
    courseCounts,
  } = useSaved();
>>>>>>> 1abfe4c (standarizing article cards and separating button controls)
  const totalReads = ARTICLES.length;
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);

  const closeHelp = () => {
    setHelpVisible(false);
    dismissQuickGuide();
  };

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

  const handleAddToCourse = async (article: Article) => {
    if (!isResourceSaved(article.id)) {
      await saveResource(toResource(article));
    }

    addResourceToCourse(article.id, article.courseCode);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}>
      <View style={styles.hero}>
        <ThemedText type="display">{'Your feed,\ncurated for the courses you teach.'}</ThemedText>

        {!quickGuideDismissed ? (
          <View style={styles.onboarding}>
            <View style={styles.onboardingTop}>
              <View style={styles.onboardingIcon}>
                <Feather name="compass" size={18} color={Colors.primary} />
              </View>
              <View style={styles.digestCopy}>
                <ThemedText type="label">New to CourseFlow?</ThemedText>
                <ThemedText type="caption" color="muted">
                  Take the quick guide to learn how to find readings, save them, and add them to
                  your courses.
                </ThemedText>
              </View>
              <Pressable
                onPress={dismissQuickGuide}
                hitSlop={10}
                style={({ pressed }) => [styles.dismissBtn, pressed && styles.digestPressed]}
                accessibilityRole="button"
                accessibilityLabel="Dismiss quick guide">
                <Feather name="x" size={16} color={Colors.muted} />
              </Pressable>
            </View>
            <Pressable
              onPress={() => setHelpVisible(true)}
              style={({ pressed }) => [styles.onboardingBtn, pressed && styles.digestPressed]}
              accessibilityRole="button">
              <ThemedText type="label" style={{ color: Colors.white }}>
                Open quick guide
              </ThemedText>
              <Feather name="arrow-right" size={16} color={Colors.white} />
            </Pressable>
          </View>
        ) : null}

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
          <View style={styles.labelRow}>
            <ThemedText type="caption" color="muted">
              Sources
            </ThemedText>
            <InfoTooltip title="Where readings come from" size={14}>
              <ThemedText type="body" color="muted">
                Every reading in CourseFlow comes from one of these named publishers.
              </ThemedText>
              <TooltipPoint label="Research">
                A journal article or preprint. arXiv preprints have not been peer reviewed yet.
              </TooltipPoint>
              <TooltipPoint label="News">
                Reporting from a news or trade outlet about recent developments.
              </TooltipPoint>
              <ThemedText type="caption" color="muted">
                Read a resource before adding it to your course materials.
              </ThemedText>
            </InfoTooltip>
          </View>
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
          <View style={styles.labelRow}>
            <ThemedText type="label">Latest picks</ThemedText>
            <InfoTooltip title="Save vs. Add to course">
              <TooltipPoint label="Save">
                Keeps a reading in your Saved tab, a private shortlist to come back to later.
              </TooltipPoint>
              <TooltipPoint label="Add to course">
                Puts a reading in a course folder, so it shows up under that course in the Courses
                tab. You can add saved readings to a course from the Saved tab.
              </TooltipPoint>
            </InfoTooltip>
          </View>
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
            const assignedCourse = courseAssignments[latest.id];

            return (
              <ArticleCard
                key={latest.id}
                article={latest}
                compact
                actions={
                  <>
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
                    {assignedCourse ? (
                      <ArticleActionButton
                        label={`Added to ${assignedCourse}`}
                        status
                        accessibilityLabel={`Remove ${latest.title} from ${assignedCourse} folder`}
                        onPress={() => removeArticleFromCourse(latest.id, assignedCourse)}
                      />
                    ) : (
                      <ArticleActionButton
                        label={`Add to ${latest.courseCode} folder`}
                        accessibilityLabel={`Add ${latest.title} to ${latest.courseCode} folder`}
                        onPress={() => handleAddToCourse(latest)}
                      />
                    )}
                  </>
                }
              />
            );
          })}
        </View>
      </View>

      <HelpModal visible={helpVisible} onClose={closeHelp} />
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
  onboarding: {
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.xl,
    backgroundColor: Colors.cream,
  },
  onboardingTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  onboardingIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
  },
  dismissBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  onboardingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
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