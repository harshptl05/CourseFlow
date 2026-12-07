import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { openFullArticle, splitSource } from '@/components/article-card';
import { ThemedText } from '@/components/themed-text';
import { Colors, Layout, Radius, Spacing } from '@/constants/theme';
import { useSaved, type Resource } from '@/context/SavedContext';
import { ARTICLES, getCourseTopic, type Article } from '@/data/articles';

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

function siteName(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'the publisher’s site';
  }
}

export default function ArticleReaderScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { isResourceSaved, saveResource, removeResource } = useSaved();
  const [imageFailed, setImageFailed] = useState(false);

  const article = ARTICLES.find((item) => item.id === id);

  const close = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const header = (
    <View style={[styles.header, { paddingTop: Math.max(insets.top, Spacing.lg) + Spacing.sm }]}>
      <Pressable
        onPress={close}
        hitSlop={10}
        style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Back"
        accessibilityHint="Closes the reader and returns to where you were">
        <Feather name="chevron-left" size={22} color={Colors.primary} />
        <ThemedText type="label" style={styles.primaryText}>
          Back
        </ThemedText>
      </Pressable>
      <ThemedText type="label" color="muted">
        Reader
      </ThemedText>
      <Pressable
        onPress={close}
        hitSlop={10}
        style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Close reader">
        <Feather name="x" size={20} color={Colors.ink} />
      </Pressable>
    </View>
  );

  if (!article) {
    return (
      <View style={styles.screen}>
        {header}
        <View style={styles.missing}>
          <Feather name="file-minus" size={28} color={Colors.muted} />
          <ThemedText type="title">Article not found</ThemedText>
          <ThemedText type="body" color="muted" style={styles.centerText}>
            This reading may have been removed. Go back to keep browsing.
          </ThemedText>
        </View>
      </View>
    );
  }

  const { publisher, kindLabel, accent } = splitSource(article);
  const course = getCourseTopic(article.courseCode);
  const saved = isResourceSaved(article.id);
  const site = siteName(article.url);

  const toggleSave = async () => {
    if (saved) {
      await removeResource(article.id);
    } else {
      await saveResource(toResource(article));
    }
  };

  return (
    <View style={styles.screen}>
      {header}

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, Spacing.lg) + Spacing.xl },
        ]}
        showsVerticalScrollIndicator={false}>
        <View style={styles.sourceRow}>
          <View style={[styles.publisherPill, { backgroundColor: accent.bg }]}>
            <ThemedText type="meta" style={[styles.publisherName, { color: accent.fg }]}>
              {publisher}
            </ThemedText>
          </View>
          <ThemedText type="meta" color="muted" style={styles.publisherName}>
            {kindLabel}
          </ThemedText>
        </View>

        <ThemedText type="display" style={styles.title} accessibilityRole="header">
          {article.title}
        </ThemedText>

        <ThemedText type="caption" color="muted">
          {article.dateInfo} · {article.readTime}
        </ThemedText>

        {article.imageUrl && !imageFailed ? (
          <Image
            source={{ uri: article.imageUrl }}
            style={styles.image}
            contentFit="cover"
            transition={200}
            onError={() => setImageFailed(true)}
            accessibilityIgnoresInvertColors
          />
        ) : null}

        <View style={styles.summaryCard}>
          <ThemedText type="caption" color="muted" style={styles.eyebrow}>
            SUMMARY
          </ThemedText>
          <ThemedText type="body" style={styles.summary}>
            {article.summary}
          </ThemedText>
          <View style={styles.relevance}>
            <Feather name="book" size={14} color={Colors.primary} />
            <ThemedText type="caption" style={styles.primaryText}>
              Relevant to {article.courseCode}
              {course ? ` · ${course.topic}` : ''}
            </ThemedText>
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={() => openFullArticle(article.url)}
            style={({ pressed }) => [styles.fullButton, pressed && styles.pressed]}
            accessibilityRole="link"
            accessibilityLabel={`Read the full article on ${site}`}>
            <ThemedText type="label" style={{ color: Colors.white }}>
              Read full article
            </ThemedText>
            <Feather name="external-link" size={16} color={Colors.white} />
          </Pressable>
          <View style={styles.notice}>
            <Feather name="info" size={14} color={Colors.muted} />
            <ThemedText type="caption" color="muted" style={styles.noticeText}>
              {Platform.OS === 'web'
                ? `Opens ${site} in a new tab. Close that tab to come back to CourseFlow.`
                : `Opens ${site} in an in-app browser. Tap Done to come back to CourseFlow.`}
            </ThemedText>
          </View>

          <Pressable
            onPress={toggleSave}
            style={({ pressed }) => [
              styles.saveButton,
              saved && styles.saveButtonActive,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: saved }}
            accessibilityLabel={saved ? `Remove ${article.title} from Saved` : `Save ${article.title}`}>
            <Feather
              name={saved ? 'check' : 'bookmark'}
              size={16}
              color={saved ? '#237547' : Colors.primary}
            />
            <ThemedText type="label" style={{ color: saved ? '#237547' : Colors.primary }}>
              {saved ? 'Saved' : 'Save for later'}
            </ThemedText>
          </Pressable>
        </View>
      </ScrollView>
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
    paddingBottom: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: Layout.touchTarget,
    paddingRight: Spacing.md,
    marginLeft: -6,
  },
  closeButton: {
    width: Layout.touchTarget,
    height: Layout.touchTarget,
    borderRadius: Layout.touchTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.tint,
  },
  pressed: {
    opacity: 0.7,
  },
  primaryText: {
    color: Colors.primary,
  },
  content: {
    paddingHorizontal: Layout.gutter,
    paddingTop: Spacing.xl,
    gap: Spacing.md,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  publisherPill: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  publisherName: {
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 26,
    lineHeight: 34,
  },
  image: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: Radius.lg,
    backgroundColor: Colors.tint,
  },
  summaryCard: {
    gap: Spacing.sm,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  eyebrow: {
    letterSpacing: 0.6,
  },
  summary: {
    fontSize: 16,
    lineHeight: 26,
  },
  relevance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  actions: {
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  fullButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: 15,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.xs,
  },
  noticeText: {
    flex: 1,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    paddingVertical: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.primary,
    backgroundColor: Colors.white,
  },
  saveButtonActive: {
    borderColor: '#237547',
    backgroundColor: '#e8f4ec',
  },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Layout.gutter,
  },
  centerText: {
    textAlign: 'center',
  },
});
