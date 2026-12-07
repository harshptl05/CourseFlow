import { Feather } from '@expo/vector-icons';
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { articleReaderHref } from '@/components/article-card';
import { StandaloneTabBar } from '@/components/course-flow-tab-bar';
import { ThemedText } from '@/components/themed-text';
import { Colors, Layout, Radius, Spacing } from '@/constants/theme';
import { ARTICLES } from '@/data/articles';
import {
  type NotificationCategory,
  type NotificationPrefs,
  useCourseFlowDB,
} from '@/db/store';

type NotificationKind = 'resource' | 'course' | 'reminder' | 'brief';

interface NotificationItem {
  id: string;
  kind: NotificationKind;
  category: NotificationCategory;
  title: string;
  summary: string;
  body: string;
  courseCode?: string;
  timeAgo: string;
  group: 'Today' | 'Earlier this week';
  unread: boolean;
  articleIds?: string[];
  action?: { label: string; href: Href };
}

const ICONS: Record<NotificationKind, keyof typeof Feather.glyphMap> = {
  resource: 'file-text',
  course: 'folder',
  reminder: 'clock',
  brief: 'sunrise',
};

const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  dailyBriefAlerts: 'Daily Brief alerts',
  newCourseReads: 'New course reads',
};

export const NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'daily-brief-ready',
    kind: 'brief',
    category: 'dailyBriefAlerts',
    title: 'Your Daily Brief is ready',
    summary: 'New readings for all three of your courses',
    body: 'Today’s brief covers new reads for CS 4375, CS 3354, and STAT 3355. Review them and add the strongest ones to your course materials.',
    timeAgo: '1h ago',
    group: 'Today',
    unread: true,
    articleIds: [
      'ajmc-mpn-machine-learning',
      'etcio-mercedes-software-defined-vehicle',
      'forbes-cleveland-clinic-analytics',
    ],
    action: { label: 'Open Home', href: '/' },
  },
  {
    id: 'new-ml-paper',
    kind: 'resource',
    category: 'newCourseReads',
    title: '2 new reads for CS 4375',
    summary: 'Clinical ML validation and kidney-function models',
    body: 'AJMC on the validation gap in clinical machine learning, plus a random forest that beats standard kidney function equations.',
    courseCode: 'CS 4375',
    timeAgo: '2h ago',
    group: 'Today',
    unread: true,
    articleIds: ['ajmc-mpn-machine-learning', 'bioengineer-egfr-random-forest'],
    action: {
      label: 'View CS 4375 readings',
      href: { pathname: '/search', params: { topic: 'Machine Learning' } },
    },
  },
  {
    id: 'data-analysis-digest',
    kind: 'resource',
    category: 'newCourseReads',
    title: 'Data analysis picks for STAT 3355',
    summary: 'Hospital analytics and X-ray imaging pipelines',
    body: 'How Cleveland Clinic runs on data and analytics, and SYNAPS-I applying intelligent computing across the X-ray imaging pipeline.',
    courseCode: 'STAT 3355',
    timeAgo: '4h ago',
    group: 'Today',
    unread: true,
    articleIds: ['forbes-cleveland-clinic-analytics', 'techxplore-synaps-i-xray'],
    action: {
      label: 'View STAT 3355 readings',
      href: { pathname: '/search', params: { topic: 'Data analysis' } },
    },
  },
  {
    id: 'stat-digest',
    kind: 'resource',
    category: 'newCourseReads',
    title: 'Tidy Data is popular among educators',
    summary: 'Instructors teaching STAT 3355 are adding it',
    body: 'Instructors teaching STAT 3355 added this reading to their course materials this week. Consider adding it to yours ahead of your data-cleaning lectures.',
    courseCode: 'STAT 3355',
    timeAgo: '5h ago',
    group: 'Today',
    unread: true,
    articleIds: ['tidy-data'],
    action: {
      label: 'View STAT 3355 readings',
      href: { pathname: '/search', params: { topic: 'Data analysis' } },
    },
  },
  {
    id: 'folder-ready',
    kind: 'course',
    category: 'newCourseReads',
    title: 'New suggestions for CS 3354',
    summary: 'Software-defined vehicles and research software',
    body: 'Suggested readings for your Software Engineering course: Mercedes-Benz on software-defined vehicles, and the NSF-funded PhyNetPy infrastructure project at Rice.',
    courseCode: 'CS 3354',
    timeAgo: '1d ago',
    group: 'Earlier this week',
    unread: false,
    articleIds: ['etcio-mercedes-software-defined-vehicle', 'bioengineer-phynetpy-infrastructure'],
    action: { label: 'Open Courses', href: '/courses' },
  },
  {
    id: 'reading-reminder',
    kind: 'reminder',
    category: 'dailyBriefAlerts',
    title: '2 saved readings to review',
    summary: 'They aren’t in a course folder yet',
    body: 'You saved 2 readings that aren’t in a course folder yet. Review them in Saved and add each one to the course it fits.',
    timeAgo: '3d ago',
    group: 'Earlier this week',
    unread: false,
    action: { label: 'Go to Saved', href: '/saved' },
  },
];

export function countUnreadNotifications(prefs: NotificationPrefs, readIds: string[]) {
  return NOTIFICATIONS.filter(
    (item) => item.unread && prefs[item.category] && !readIds.includes(item.id),
  ).length;
}

const GROUPS: NotificationItem['group'][] = ['Today', 'Earlier this week'];

export default function NotificationsScreen() {
  const router = useRouter();
  const { notificationPrefs, readNotificationIds, markNotificationsRead } = useCourseFlowDB();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const visible = NOTIFICATIONS.filter((item) => notificationPrefs[item.category]);
  const mutedCategories = (Object.keys(CATEGORY_LABELS) as NotificationCategory[]).filter(
    (category) => !notificationPrefs[category],
  );
  const allMuted = visible.length === 0;

  const isUnread = (item: NotificationItem) =>
    item.unread && !readNotificationIds.includes(item.id);
  const unreadCount = visible.filter(isUnread).length;

  const markAllRead = () => markNotificationsRead(visible.map((item) => item.id));

  const toggleItem = (item: NotificationItem) => {
    markNotificationsRead([item.id]);
    setExpandedId((current) => (current === item.id ? null : item.id));
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            style={styles.backButton}
            hitSlop={10}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Go back">
            <Feather name="chevron-left" size={22} color={Colors.primary} />
            <ThemedText type="label" style={styles.backLabel}>
              Back
            </ThemedText>
          </Pressable>
          <ThemedText type="label" style={styles.headerTitle}>
            Notifications
          </ThemedText>
        </View>

        {unreadCount > 0 ? (
          <Pressable
            onPress={markAllRead}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Mark all notifications as read">
            <ThemedText type="label" style={styles.markAll}>
              Mark all read
            </ThemedText>
          </Pressable>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.intro}>
          <ThemedText type="caption" color="muted">
            {allMuted
              ? 'NOTIFICATIONS OFF'
              : unreadCount > 0
                ? `${unreadCount} UNREAD`
                : 'ALL CAUGHT UP'}
          </ThemedText>
          <ThemedText type="display">What&apos;s new for your courses</ThemedText>
          {!allMuted ? (
            <ThemedText type="caption" color="muted">
              Tap a notification to see details.
            </ThemedText>
          ) : null}
        </View>

        {mutedCategories.length > 0 ? (
          <Pressable
            style={({ pressed }) => [styles.mutedBanner, pressed && styles.mutedBannerPressed]}
            onPress={() => router.push('/settings')}
            accessibilityRole="button"
            accessibilityLabel="Manage notifications in Settings">
            <Feather name="bell-off" size={16} color={Colors.muted} />
            <ThemedText type="caption" style={styles.mutedText}>
              {allMuted
                ? 'All notifications are turned off.'
                : `${mutedCategories.map((category) => CATEGORY_LABELS[category]).join(' and ')} are turned off.`}{' '}
              <ThemedText type="caption" style={styles.mutedLink}>
                Manage in Settings
              </ThemedText>
            </ThemedText>
          </Pressable>
        ) : null}

        {GROUPS.map((group) => {
          const items = visible.filter((item) => item.group === group);

          if (items.length === 0) {
            return null;
          }

          return (
            <View key={group} style={styles.group}>
              <ThemedText type="label" color="muted">
                {group}
              </ThemedText>

              <View style={styles.list}>
                {items.map((item) => {
                  const unread = isUnread(item);
                  const expanded = expandedId === item.id;

                  return (
                    <View key={item.id} style={[styles.card, unread && styles.cardUnread]}>
                      <Pressable
                        style={({ pressed }) => [styles.cardMain, pressed && styles.cardPressed]}
                        accessibilityRole="button"
                        accessibilityLabel={`${item.title}. ${item.summary}${unread ? ', unread' : ''}`}
                        accessibilityState={{ expanded }}
                        onPress={() => toggleItem(item)}>
                        <View style={styles.iconBadge}>
                          <Feather name={ICONS[item.kind]} size={16} color={Colors.primary} />
                        </View>

                        <View style={styles.cardBody}>
                          <View style={styles.cardTop}>
                            <ThemedText type="label" style={styles.cardTitle}>
                              {item.title}
                            </ThemedText>
                            {unread ? <View style={styles.unreadDot} /> : null}
                            <Feather
                              name={expanded ? 'chevron-up' : 'chevron-down'}
                              size={16}
                              color={Colors.muted}
                            />
                          </View>

                          {expanded ? (
                            <ThemedText type="body" color="muted">
                              {item.body}
                            </ThemedText>
                          ) : (
                            <ThemedText type="caption" color="muted" numberOfLines={1}>
                              {item.summary}
                            </ThemedText>
                          )}

                          <View style={styles.cardMeta}>
                            <ThemedText type="caption" color="muted">
                              {item.timeAgo}
                            </ThemedText>
                            {item.courseCode ? (
                              <ThemedText type="caption" style={styles.courseTag}>
                                {item.courseCode}
                              </ThemedText>
                            ) : null}
                          </View>
                        </View>
                      </Pressable>

                      {expanded && item.articleIds?.length ? (
                        <View style={styles.readings}>
                          {item.articleIds.map((articleId) => {
                            const article = ARTICLES.find((entry) => entry.id === articleId);
                            if (!article) return null;
                            return (
                              <Pressable
                                key={articleId}
                                style={({ pressed }) => [
                                  styles.readingRow,
                                  pressed && styles.cardPressed,
                                ]}
                                onPress={() => router.push(articleReaderHref(articleId))}
                                accessibilityRole="link"
                                accessibilityLabel={`Read ${article.title}`}
                                accessibilityHint="Opens the article in the CourseFlow reader">
                                <Feather name="book-open" size={14} color={Colors.primary} />
                                <ThemedText
                                  type="caption"
                                  style={styles.readingTitle}
                                  numberOfLines={2}>
                                  {article.title}
                                </ThemedText>
                                <Feather name="chevron-right" size={16} color={Colors.muted} />
                              </Pressable>
                            );
                          })}
                        </View>
                      ) : null}

                      {expanded && item.action ? (
                        <Pressable
                          style={({ pressed }) => [
                            styles.actionButton,
                            pressed && styles.cardPressed,
                          ]}
                          onPress={() => router.push(item.action!.href)}
                          accessibilityRole="button">
                          <ThemedText type="label" style={styles.actionText}>
                            {item.action.label}
                          </ThemedText>
                          <Feather name="arrow-right" size={14} color={Colors.primary} />
                        </Pressable>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </View>
          );
        })}

        <Pressable
          style={styles.exploreButton}
          accessibilityRole="button"
          onPress={() => router.push('/search')}>
          <ThemedText type="label" style={styles.exploreButtonText}>
            Explore more resources
          </ThemedText>
          <Feather name="arrow-right" size={16} color={Colors.white} />
        </Pressable>
      </ScrollView>

      <StandaloneTabBar />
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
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
    marginLeft: 2,
  },
  markAll: {
    color: Colors.primary,
  },
  content: {
    paddingHorizontal: Layout.gutter,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.xl,
  },
  intro: {
    gap: Spacing.sm,
  },
  mutedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  mutedBannerPressed: {
    backgroundColor: Colors.tint,
  },
  mutedText: {
    flex: 1,
    color: Colors.ink,
  },
  mutedLink: {
    color: Colors.primary,
    textDecorationLine: 'underline',
  },
  group: {
    gap: Spacing.md,
  },
  list: {
    gap: Spacing.sm,
  },
  card: {
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  cardMain: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  cardUnread: {
    borderColor: Colors.primary,
    backgroundColor: Colors.tint,
  },
  cardPressed: {
    opacity: 0.85,
  },
  iconBadge: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
    backgroundColor: Colors.bg,
  },
  cardBody: {
    flex: 1,
    gap: Spacing.xs,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  cardTitle: {
    flex: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.primary,
  },
  cardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  courseTag: {
    color: Colors.primary,
  },
  readings: {
    gap: Spacing.xs,
    marginLeft: 32 + Spacing.md,
  },
  readingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: Layout.touchTarget,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  readingTitle: {
    flex: 1,
    color: Colors.ink,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.xs,
    marginLeft: 32 + Spacing.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.primary,
    backgroundColor: Colors.white,
  },
  actionText: {
    color: Colors.primary,
  },
  exploreButton: {
    minHeight: Layout.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
  },
  exploreButtonText: {
    color: Colors.white,
  },
});
