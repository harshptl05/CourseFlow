import { useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';

import { ArticleActionButton, ArticleCard } from '@/components/article-card';
import { CourseCard } from '@/components/course-card';
import { StandaloneTabBar } from '@/components/course-flow-tab-bar';
import { InfoTooltip } from '@/components/info-tooltip';
import { ThemedText } from '@/components/themed-text';
import { COURSE_NAMES, getCourseCodes } from '@/constants/courses';
import { Colors, Layout, Radius, Spacing } from '@/constants/theme';
import { COURSE_KEYWORDS } from '@/constants/courses';
import {
  COURSE_TOPICS,
  findCourseByTopic,
  getArticlesForCourse,
  type Article,
} from '@/data/articles';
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

export default function SearchScreen() {
  const router = useRouter();
  const courseSearchRef = useRef<TextInputInstance>(null);
  const { topic } = useLocalSearchParams<{ topic?: string }>();
  const {
    saveResource,
    removeResource,
    addResourceToCourse,
    removeArticleFromCourse,
    isResourceSaved,
    savedResources,
    courseAssignments,
    courses,
    courseCounts,
  } = useSaved();
  const [selectedTopic, setSelectedTopic] = useState<string | null>(topic ?? null);
  const [activeFilter, setActiveFilter] = useState<'all' | 'research' | 'news' | 'interview'>('all');
  const [selectedPublisher, setSelectedPublisher] = useState<string | null>(null);
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string | null>(null);
  const [selectedResourceType, setSelectedResourceType] = useState<string | null>(null);
  const [articleToAdd, setArticleToAdd] = useState<Article | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const focusSearchWhenMounted = useRef(false);

  const activeCourse = selectedTopic ? findCourseByTopic(selectedTopic) : undefined;
  const customCourse = selectedTopic
    ? courses.find((course) => course.id === selectedTopic)
    : undefined;
  const selectedCourseCode = activeCourse?.code ?? customCourse?.id;
  const topicArticles = selectedCourseCode ? getArticlesForCourse(selectedCourseCode, true) : [];
  const visibleArticles =
    activeFilter === 'all'
    ? topicArticles
    : topicArticles.filter((article) => article.kind === activeFilter);
  const customCourseResources = customCourse
    ? savedResources.filter(
        (resource) => courseAssignments[resource.id] === customCourse.id,
      )
    : [];
  const courseOptions = [
    ...COURSE_TOPICS.map((course) => ({
      code: course.code,
      title: course.title,
      topic: course.topic,
      description: course.topic,
    })),
    ...courses
      .filter((course) => !COURSE_TOPICS.some((topic) => topic.code === course.id))
      .map((course) => ({
        code: course.id,
        title: course.title,
        topic: course.id,
        description: course.description,
      })),
  ];
  const targetCourseCodes = getCourseCodes(
    savedResources.map((resource) => resource.courseCode),
    courseAssignments,
    courses.map((course) => course.id),
  );
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const matchingCourses = normalizedQuery
    ? courseOptions
        .map((course, index) => {
      const fields = [ course.code, course.title, course.topic, ...(COURSE_KEYWORDS[course.code] ?? []),]            
      .map((field) => field.toLowerCase());
          const score = Math.max(
            ...fields.map((field) =>
              field === normalizedQuery
                ? 3
                : field.startsWith(normalizedQuery)
                  ? 2
                  : field.split(/\s+/).some((word) => word.startsWith(normalizedQuery))
                    ? 1
                    : 0,
            ),
          );
          return { course, index, score };
        })
        .filter((result) => result.score > 0)
        .sort((left, right) => right.score - left.score || left.index - right.index)
        .slice(0, 5)
        .map((result) => result.course)
    : [];
    const allArticles = COURSE_TOPICS.flatMap((course) =>
  getArticlesForCourse(course.code, selectedCourseFilter !== null));
const filteredArticles = allArticles.filter((article) =>
  (!selectedCourseFilter || article.courseCode === selectedCourseFilter) &&
(!selectedPublisher || article.source.split('·')[0].trim() === selectedPublisher) &&
  (!selectedResourceType || article.kind === selectedResourceType));

const reportingArticles = selectedPublisher || selectedResourceType || selectedCourseFilter
  ? filteredArticles
  : COURSE_TOPICS.flatMap((course) =>
      getArticlesForCourse(course.code).slice(0, 1) );
  const matchingArticles = normalizedQuery
  ? filteredArticles.filter((article) =>
[article.title, article.summary, article.source]
  .some((field) => field.toLowerCase().includes(normalizedQuery))    )
  : [];

  const selectCourse = (course: (typeof courseOptions)[number]) => {
    setActiveFilter('all');
    setSearchQuery('');
    setSelectedTopic(course.topic);
  };

  const handleToggleSave = async (article: Article) => {
    if (isResourceSaved(article.id)) {
      await removeResource(article.id);
      return;
    }

    const resource = toResource(article);
    await saveResource(resource);
  };

  const handleAddToCourse = async (article: Article, courseCode: string) => {
    if (!isResourceSaved(article.id)) {
      await saveResource(toResource(article));
    }

    addResourceToCourse(article.id, courseCode);
  };
const handleBack = () => {
  if (selectedTopic) {
    setSelectedTopic(null);
  } else if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/');
  }
};
  return (
    <View style={styles.screen}>
      {/* --- Header --- */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={handleBack}
            style={styles.backButton}
            hitSlop={10}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Feather name="chevron-left" size={22} color={Colors.primary} />
            <ThemedText type="label" style={styles.backLabel}>
              Back
            </ThemedText>
          </TouchableOpacity>
          <ThemedText type="label" numberOfLines={1} style={styles.headerTitle}>
            {customCourse?.title ?? selectedTopic ?? 'Explore'}
          </ThemedText>
        </View>

        <TouchableOpacity
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Search courses"
          onPress={() => {
            focusSearchWhenMounted.current = selectedTopic !== null;
            setSelectedTopic(null);
            courseSearchRef.current?.focus();
          }}>
          <Feather name="search" size={26} color={Colors.ink} />
        </TouchableOpacity>
      </View>

      {selectedTopic ? (
        /* --- Topic Results View --- */
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* Active Search Pill */}
          <TouchableOpacity
            style={styles.activeSearchPill}
            activeOpacity={0.8}
            onPress={() => setSelectedTopic(null)}
          >
            <ThemedText type="label" style={{ color: Colors.primary }}>
              Search · {selectedTopic}   ×
            </ThemedText>
          </TouchableOpacity>
          {/* Filter Tabs */}
          {!customCourse ? (
            <View style={styles.filterRow}>
              <TouchableOpacity
                style={[
                  styles.filterTab,
                  activeFilter === 'all' && styles.filterTabActive,
                ]}
                activeOpacity={0.8}
                onPress={() => setActiveFilter('all')}
              >
                <ThemedText type="label" style={{ color: Colors.primary }}>
                  All resources
                </ThemedText>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterTab,
                  activeFilter === 'research' && styles.filterTabActive,
                ]}
                activeOpacity={0.8}
                onPress={() => setActiveFilter('research')}
              >
                <ThemedText type="label" style={{ color: Colors.primary }}>
                  Research Papers
                </ThemedText>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterTab,
                  activeFilter === 'news' && styles.filterTabActive,
                ]}
                activeOpacity={0.8}
                onPress={() => setActiveFilter('news')}
              >
                <ThemedText type="label" style={{ color: Colors.primary }}>
                  News
                </ThemedText>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterTab,
                  activeFilter === 'interview' && styles.filterTabActive,
                ]}
                activeOpacity={0.8}
                onPress={() => setActiveFilter('interview')}
              >
                <ThemedText type="label" style={{ color: Colors.primary }}>
                  Interviews
                </ThemedText>
              </TouchableOpacity>
            </View>
          ) : null}

          <View style={styles.verifiedRow}>
            <ThemedText type="caption" color="muted">
              {customCourse
                ? `${courseCounts[customCourse.id]?.addedCount ?? customCourseResources.length} added · ${
                    courseCounts[customCourse.id]?.suggestedCount ?? 0
                  } suggested`
                : `${courseCounts[selectedCourseCode ?? '']?.addedCount ?? 0} added · ${
                    courseCounts[selectedCourseCode ?? '']?.suggestedCount ?? topicArticles.length
                  } suggested · ${visibleArticles.length} shown`}
            </ThemedText>
            {!customCourse ? (
              <InfoTooltip
                label="Verified resources"
                icon="check-circle"
                title='What does "Verified" mean?'
                description="Every resource in CourseFlow is curated from vetted academic journals, peer-reviewed preprints, and established technical publications."
                bullets={[
                  'Reviewed for credible authorship and factual accuracy',
                  'Matched to university-level course topics',
                  'Filtered to exclude unverified blogs and spam',
                ]}
                accessibilityLabel="Learn what verified resources means"
              />
            ) : null}
          </View>

          {/* Resource Cards List */}
          <View style={styles.resourceList}>
            {customCourseResources.map((resource) => (
              <View key={resource.id} style={styles.courseResult}>
                <View style={styles.courseResultIcon}>
                  <Feather name="file-text" size={18} color={Colors.primary} />
                </View>
                <View style={styles.courseResultText}>
                  <ThemedText type="label">{resource.title}</ThemedText>
                  <ThemedText type="caption" color="muted">
                    {resource.category} · {resource.dateInfo}
                  </ThemedText>
                </View>
              </View>
            ))}
            {visibleArticles.map((article) => (
              <ArticleCard
                key={article.id}
                article={article}
                actions={
                  <>
                    <ArticleActionButton
                      label={isResourceSaved(article.id) ? 'Saved' : 'Save'}
                      status={isResourceSaved(article.id)}
                      accessibilityLabel={
                        isResourceSaved(article.id)
                          ? `Remove ${article.title} from Saved`
                          : `Save ${article.title} to Saved`
                      }
                      onPress={() => handleToggleSave(article)}
                    />
                    {courseAssignments[article.id] ? (
                      <ArticleActionButton
                        label={`Added to ${courseAssignments[article.id]}`}
                        status
                        accessibilityLabel={`Remove ${article.title} from ${courseAssignments[article.id]} folder`}
                        onPress={() =>
                          removeArticleFromCourse(
                            article.id,
                            courseAssignments[article.id],
                          )
                        }
                      />
                    ) : null}
                    {selectedCourseCode ? (
                      courseAssignments[article.id] === selectedCourseCode ? null : (
                        <ArticleActionButton
                          label={`Add to ${selectedCourseCode} folder`}
                          accessibilityLabel={`Add ${article.title} to ${selectedCourseCode} folder`}
                          onPress={() => handleAddToCourse(article, selectedCourseCode)}
                        />
                      )
                    ) : (
                      <ArticleActionButton
                        label="Add to course folder"
                        accessibilityLabel={`Add ${article.title} to a course folder`}
                        onPress={() => setArticleToAdd(article)}
                      />
                    )}
                  </>
                }
              />
            ))}
          </View>

          {visibleArticles.length === 0 && customCourseResources.length === 0 ? (
            <ThemedText type="body" color="muted">
              {customCourse
                ? 'No materials have been added to this course yet.'
                : 'No resources match the selected filter.'}
            </ThemedText>
          ) : null}
        </ScrollView>
      ) : (
        /* --- Default Explore View --- */
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {/* --- Hero Section --- */}
          <ThemedText type="display" style={styles.heroTitle}>
            Search reading material & courses.
          </ThemedText>

          <View style={styles.searchPill}>
            <Feather name="search" size={16} color={Colors.primary} />
            <TextInput
              ref={(input) => {
                courseSearchRef.current = input;
                if (input && focusSearchWhenMounted.current) {
                  input.focus();
                  focusSearchWhenMounted.current = false;
                }
              }}
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search materials or courses"
              placeholderTextColor={Colors.primary}
              accessibilityLabel="Search materials or courses"
              returnKeyType="search"
            />
          </View>
          {/* --- Featured Publishers --- */}
          <View style={styles.section}>
          <ThemedText type="title">Courses</ThemedText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {COURSE_TOPICS.map((course) => (
              <TouchableOpacity
                key={course.code}
                style={[ styles.pubTextBtn,
                { flex: 0, flexBasis: 'auto', flexShrink: 0, paddingHorizontal: 16, marginRight: 8 },
                  selectedCourseFilter === course.code && {
                    backgroundColor: Colors.tint, }, ]}
                onPress={() =>
                  setSelectedCourseFilter(
                    selectedCourseFilter === course.code ? null : course.code )}>
                <ThemedText type="label" style={{ color: Colors.primary }}>
                  {course.code}
                </ThemedText> 
                </TouchableOpacity> 
              ))}
          </ScrollView>
          <ThemedText type="title">Publishers</ThemedText>
          <View style={styles.publisherGrid}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {Array.from(new Set(allArticles.map((article) =>
                  article.source.split('·')[0].trim()
                ))).map((publisher) => (
                  <TouchableOpacity key={publisher} style={[
                  styles.pubTextBtn, { flex: 0, flexBasis: 'auto', flexShrink: 0, paddingHorizontal: 16, marginRight: 8 },
                      selectedPublisher === publisher && { backgroundColor: Colors.tint },]}
                    onPress={() => setSelectedPublisher(
                      selectedPublisher === publisher ? null : publisher )}>
                    <ThemedText type="label" style={{ color: Colors.primary }}>
                      {publisher}
                    </ThemedText>
                  </TouchableOpacity> ))}
              </ScrollView>
              <ThemedText type="title">Resource types</ThemedText>
              <View style={styles.pubRow}>
              <TouchableOpacity style={[
                styles.pubPillBtn,
                selectedResourceType === 'news' && { backgroundColor: Colors.tint },]}
                onPress={() => setSelectedResourceType(
                selectedResourceType === 'news' ? null : 'news')
                }>                  
                <ThemedText type="label" style={{ color: Colors.primary }}>
                    News
                  </ThemedText>
                </TouchableOpacity>
                <TouchableOpacity style={[ styles.pubPillBtn,
                  selectedResourceType === 'research' && { backgroundColor: Colors.tint },]}
                onPress={() => setSelectedResourceType(
                  selectedResourceType === 'research' ? null : 'research')
                  }>
                      <ThemedText type="label" style={{ color: Colors.primary }}>
                    Research Papers
                  </ThemedText>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.pubPillBtn,
                    selectedResourceType === 'interview' && { backgroundColor: Colors.tint }, ]}
                  onPress={() => setSelectedResourceType(
                    selectedResourceType === 'interview' ? null : 'interview' )}>
                  <ThemedText type="label" style={{ color: Colors.primary }}>
                    Interviews
                  </ThemedText>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {normalizedQuery ? (
            <View style={styles.courseSearchResults}>
              <ThemedText type="caption" color="muted">
                {matchingCourses.length
                  ? 'Matching courses'
                  : matchingArticles.length > 0
                  ? 'No matching courses'
                  : `No articles or courses found for "${searchQuery}". Try Machine Learning, Software Engineering, or Statistics.`
                  }
              </ThemedText>
              <View style={styles.courseResultList}>
                {matchingCourses.map((course) => (
                  <TouchableOpacity
                    key={course.code}
                    style={styles.courseResult}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${course.title}, ${course.code}`}
                    onPress={() => selectCourse(course)}>
                    <View style={styles.courseResultIcon}>
                      <Feather name="book-open" size={18} color={Colors.primary} />
                    </View>
                    <View style={styles.courseResultText}>
                      <ThemedText type="label">{course.title}</ThemedText>
                      <ThemedText type="caption" color="muted">
                        {course.code}
                        {course.description ? ` · ${course.description}` : ''}
                      </ThemedText>
                    </View>
                    <Feather name="chevron-right" size={18} color={Colors.muted} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : null}

          {normalizedQuery.length > 0 && matchingArticles.length > 0 && (
      <View style={styles.section}>
      <ThemedText type="title">Matching articles</ThemedText>
      <View style={styles.resourceList}>
      {matchingArticles.map((article) => (
        <ArticleCard
          key={article.id}
          article={article}
          actions={
            <>
              <ArticleActionButton
                label={isResourceSaved(article.id) ? 'Saved' : 'Save'}
                status={isResourceSaved(article.id)}
                accessibilityLabel={
                  isResourceSaved(article.id)
                    ? `Remove ${article.title} from Saved`
                    : `Save ${article.title} to Saved`
                }
                onPress={() => handleToggleSave(article)}
              />
              {courseAssignments[article.id] ? (
                <ArticleActionButton
                  label={`Added to ${courseAssignments[article.id]}`}
                  status
                  accessibilityLabel={`Remove ${article.title} from ${courseAssignments[article.id]} folder`}
                  onPress={() =>
                    removeArticleFromCourse(article.id, courseAssignments[article.id])
                  }
                />
              ) : null}
              <ArticleActionButton
                label="Add to course folder"
                accessibilityLabel={`Add ${article.title} to a course folder`}
                onPress={() => setArticleToAdd(article)}
              />
            </>
          }
        />
      ))}
     </View> 
     </View>
      )}
      {!normalizedQuery && (
        <>
          {/* --- Recent Searches --- */}
          <View style={styles.section}>
            <ThemedText type="title">Recent searches</ThemedText>
            <View style={styles.recentList}>
              {COURSE_TOPICS.map((course) => (
                <TouchableOpacity
                  key={course.code}
                  style={styles.recentItem}
                  activeOpacity={0.7}
                  onPress={() => setSelectedTopic(course.topic)}
                >
                  <ThemedText type="label" style={{ color: Colors.primary }}>
                    {course.topic}
                  </ThemedText>
                  <Feather name="arrow-right" size={16} color={Colors.primary} />
                </TouchableOpacity>
              ))}
            </View>
          </View>

              {/* --- Topic Collections --- */}
              <View style={styles.section}>
                <ThemedText type="title">Topic collections</ThemedText>
                <ThemedText type="label" style={styles.subHeading}>
                  For your courses
                </ThemedText>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.coursesScroll}
            >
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
                    onPress={() => setSelectedTopic(course.topic)}
                  />
                );
              })}
            </ScrollView>
          </View>

          {/* --- Latest Reporting --- */}
          <View style={styles.section}>
          <ThemedText type="title">
            {selectedPublisher || selectedResourceType || selectedCourseFilter
              ? 'Filtered resources'
              : 'Latest reporting'} 
              </ThemedText>
            <View style={styles.reportingList}>
              {reportingArticles.length === 0 && (
              <ThemedText>No resources match the selected filters.</ThemedText> )}
          {reportingArticles.map((latest) => {
                return (
                  <ArticleCard
                    key={latest.id}
                    article={latest}
                    actions={
                      <>
                        <ArticleActionButton
                          label={isResourceSaved(latest.id) ? 'Saved' : 'Save'}
                          status={isResourceSaved(latest.id)}
                          accessibilityLabel={
                            isResourceSaved(latest.id)
                              ? `Remove ${latest.title} from Saved`
                              : `Save ${latest.title} to Saved`
                          }
                          onPress={() => handleToggleSave(latest)}
                        />
                        {courseAssignments[latest.id] ? (
                          <ArticleActionButton
                            label={`Added to ${courseAssignments[latest.id]}`}
                            status
                            accessibilityLabel={`Remove ${latest.title} from ${courseAssignments[latest.id]} folder`}
                            onPress={() =>
                              removeArticleFromCourse(
                                latest.id,
                                courseAssignments[latest.id],
                              )
                            }
                          />
                        ) : null}
                        <ArticleActionButton
                          label="Add to course folder"
                          accessibilityLabel={`Add ${latest.title} to a course folder`}
                          onPress={() => setArticleToAdd(latest)}
                        />
                      </>
                    }
                  />
                );
              })}
            </View>
          </View>
        </>
      )}
        </ScrollView>
      )}

      <StandaloneTabBar />
      {articleToAdd !== null && (
      <Modal
        visible={articleToAdd !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setArticleToAdd(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setArticleToAdd(null)}>
          <Pressable
            style={styles.coursePicker}
            onPress={(event) => event.stopPropagation()}>
            <View style={styles.pickerHeader}>
              <ThemedText type="title">Add to course</ThemedText>
              <TouchableOpacity
                onPress={() => setArticleToAdd(null)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Close course picker">
                <Feather name="x" size={18} color={Colors.primary} />
              </TouchableOpacity>
            </View>
            {targetCourseCodes.map((courseCode) => {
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
                    if (articleToAdd) {
                      handleAddToCourse(articleToAdd, courseCode);
                    }
                    setArticleToAdd(null);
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
      </Modal> )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Layout.gutter,
    paddingTop: 60,
    paddingBottom: Spacing.md,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginRight: Spacing.sm,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: Layout.touchTarget,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginLeft: -10,
    borderRadius: Radius.md,
    gap: 2,
  },
  backLabel: {
    color: Colors.primary,
  },
  headerTitle: {
    flexShrink: 1,
    marginLeft: 2,
  },
  content: {
    paddingHorizontal: Layout.gutter,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xl * 2,
  },
  heroTitle: {
    marginBottom: Spacing.lg,
  },
  searchPill: {
    flexDirection: 'row',
    gap: Spacing.md,
    backgroundColor: Colors.tint,
    borderRadius: Radius.md,
    minHeight: 50,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: Spacing.md,
    color: Colors.ink,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
  },
  courseSearchResults: {
    gap: Spacing.md,
  },
  courseResultList: {
    gap: Spacing.sm,
  },
  courseResult: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
  },
  courseResultIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    backgroundColor: Colors.tint,
  },
  courseResultText: {
    flex: 1,
    gap: Spacing.xs,
  },
  noCourseResults: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
    gap: Spacing.sm,
  },
  activeSearchPill: {
    backgroundColor: Colors.tint,
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  filterRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  filterTabActive: {
    backgroundColor: Colors.tint,
  },
  verifiedRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  resourceList: {
    gap: Spacing.md,
  },
  section: {
    marginBottom: Spacing.xl + Spacing.sm,
  },
  recentList: {
    marginTop: Spacing.md,
    gap: Spacing.lg,
  },
  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  subHeading: {
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  coursesScroll: {
    gap: 10,
    paddingRight: Layout.gutter,
    marginHorizontal: -Layout.gutter,
    paddingLeft: Layout.gutter,
  },
  publisherGrid: {
    marginTop: Spacing.md,
    gap: Spacing.md,
  },
  pubRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    gap: Spacing.md,
  },
  pubTextBtn: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    paddingVertical: 12,
  },
  pubPillBtn: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    paddingVertical: 12,
  },
  reportingList: {
    marginTop: Spacing.md,
    gap: Spacing.md,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: Layout.gutter,
    backgroundColor: 'rgba(32, 33, 42, 0.4)',
  },
  coursePicker: {
    backgroundColor: Colors.bg,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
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