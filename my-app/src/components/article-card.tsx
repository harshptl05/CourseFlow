import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { type Href, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState, type ReactNode } from 'react';
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { InfoTooltip } from '@/components/info-tooltip';
import { ThemedText } from '@/components/themed-text';
import { COURSE_KEYWORDS, COURSE_NAMES } from '@/constants/courses';
import { Colors, Radius, Shadow, Spacing } from '@/constants/theme';
import type { Article } from '@/data/articles';

type Accent = { fg: string; bg: string };

const PUBLISHER_ACCENTS: Record<string, Accent> = {
  AJMC: { fg: '#1f6f6b', bg: '#e6f2f1' },
  BIOENGINEER: { fg: '#2f6b3a', bg: '#e8f2e9' },
  ETCIO: { fg: '#9a5410', bg: '#fbeedd' },
  FORBES: { fg: '#2b2f3a', bg: '#ebecef' },
  TECHXPLORE: { fg: '#2a52a8', bg: '#e8eefb' },
  ARXIV: { fg: '#a32020', bg: '#fae9e9' },
};

const DEFAULT_ACCENT: Accent = { fg: Colors.primary, bg: Colors.tint };

const KIND_ICONS = {
  news: 'file-text',
  research: 'book-open',
} as const;

export function splitSource(article: Article) {
  const [publisher, kindLabel] = article.source.split('·').map((part) => part.trim());

  return {
    publisher,
    kindLabel: kindLabel ?? article.kind.toUpperCase(),
    accent: PUBLISHER_ACCENTS[publisher] ?? DEFAULT_ACCENT,
  };
}

export function articleReaderHref(articleId: string): Href {
  return { pathname: '/article-reader', params: { id: articleId } };
}

export async function openFullArticle(url: string) {
  if (Platform.OS === 'web') {
    // expo-web-browser opens a toolbar-less popup on web; a regular tab is easier to return from
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }

  try {
    await WebBrowser.openBrowserAsync(url, {
      controlsColor: Colors.primary,
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
      dismissButtonStyle: 'done',
    });
  } catch {
    Linking.openURL(url).catch(() => {
      // The link stays unopened if no browser can handle it
    });
  }
}

export function ArticleActionButton({
  label,
  accessibilityLabel,
  onPress,
  status = false,
  destructive = false,
  trailingIcon,
}: {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  status?: boolean;
  destructive?: boolean;
  trailingIcon?: keyof typeof Feather.glyphMap;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.actionButton,
        trailingIcon && styles.readButton,
        status && styles.statusButton,
        destructive && styles.destructiveButton,
        pressed && styles.actionButtonPressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}>
      {status ? <Feather name="check" size={14} color="#237547" /> : null}
      <ThemedText
        type="label"
        style={[
          styles.actionButtonText,
          status && styles.statusButtonText,
          destructive && styles.destructiveButtonText,
        ]}>
        {label}
      </ThemedText>
      {trailingIcon ? <Feather name={trailingIcon} size={14} color={Colors.primary} /> : null}
    </Pressable>
  );
}

export function ArticleStatusBadge({ label }: { label: string }) {
  return (
    <View style={[styles.actionButton, styles.statusButton]} accessibilityRole="text">
      <Feather name="check" size={14} color="#237547" />
      <ThemedText type="label" style={[styles.actionButtonText, styles.statusButtonText]}>
        {label}
      </ThemedText>
    </View>
  );
}

function ArticleThumbnail({
  article,
  accent,
  compact,
}: {
  article: Article;
  accent: Accent;
  compact?: boolean;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const thumbStyle = compact ? [styles.thumbnail, styles.thumbnailCompact] : styles.thumbnail;

  if (article.imageUrl && !imageFailed) {
    return (
      <View style={thumbStyle}>
        <Image
          source={{ uri: article.imageUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={200}
          onError={() => setImageFailed(true)}
        />
      </View>
    );
  }

  return (
    <View style={[thumbStyle, styles.thumbnailFallback, { backgroundColor: accent.bg }]}>
      <Feather name={KIND_ICONS[article.kind]} size={compact ? 20 : 24} color={accent.fg} />
    </View>
  );
}

export function ArticleCard({
  article,
  actions,
  compact = false,
}: {
  article: Article;
  actions?: ReactNode;
  compact?: boolean;
}) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const { publisher, kindLabel, accent } = splitSource(article);
  const openReader = () => router.push(articleReaderHref(article.id));
  const courseName = COURSE_NAMES[article.courseCode];
  const courseKeywords = COURSE_KEYWORDS[article.courseCode];
  const relevanceBullets = [
    `Course: ${article.courseCode}${courseName ? ` — ${courseName}` : ''}`,
    `Source: ${publisher} (${kindLabel})`,
    ...(courseKeywords?.length ? [`Key topics: ${courseKeywords.slice(0, 4).join(', ')}`] : []),
  ];

  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <View style={styles.sourceRow}>
        <View style={[styles.publisherPill, { backgroundColor: accent.bg }]}>
          <ThemedText type="meta" style={[styles.publisherName, { color: accent.fg }]}>
            {publisher}
          </ThemedText>
        </View>
        <ThemedText type="meta" color="muted" style={styles.kindLabel}>
          {kindLabel}
        </ThemedText>
      </View>

      <Pressable
        style={({ pressed }) => [styles.headline, pressed && styles.headlinePressed]}
        accessibilityRole="link"
        accessibilityLabel={`Open ${article.title}`}
        accessibilityHint="Opens the article in the CourseFlow reader"
        onPress={openReader}>
        <ThemedText type="title" style={[styles.title, compact && styles.titleCompact]}>
          {article.title}
        </ThemedText>
        <ArticleThumbnail article={article} accent={accent} compact={compact} />
      </Pressable>

      <ThemedText
        type="body"
        color="muted"
        numberOfLines={expanded ? undefined : compact ? 2 : 3}>
        {article.summary}
      </ThemedText>

      {compact ? (
        <Pressable
          hitSlop={6}
          onPress={() => setExpanded((prev) => !prev)}
          accessibilityRole="button">
          <ThemedText type="caption" style={styles.readMoreText}>
            {expanded ? 'Show less' : 'Read more'}
          </ThemedText>
        </Pressable>
      ) : null}

      <ThemedText type="caption" color="muted">
        {article.dateInfo} · {article.readTime}
      </ThemedText>

      <View style={[styles.footer, compact && styles.footerCompact]}>
        <InfoTooltip
          label={`Relevant to ${article.courseCode}`}
          title={`Relevant to ${article.courseCode}`}
          description={`This ${article.kind === 'research' ? 'research paper' : 'article'} from ${publisher} was matched to ${article.courseCode}${courseName ? ` (${courseName})` : ''} based on its topic coverage and syllabus alignment.`}
          bullets={relevanceBullets}
          accessibilityLabel={`Why this article is relevant to ${article.courseCode}`}
        />

        <View style={styles.actions}>
          <ArticleActionButton
            label="Read"
            accessibilityLabel={`Read ${article.title}`}
<<<<<<< HEAD
            accessibilityHint="Opens the article in the CourseFlow reader"
            hitSlop={8}
            onPress={openReader}>
            <View style={styles.readAction}>
              <Feather name="book-open" size={14} color={Colors.primary} />
              <ThemedText type="label" style={styles.actionText}>
                Read
              </ThemedText>
            </View>
          </Pressable>
=======
            onPress={() => openArticle(article)}
            trailingIcon="external-link"
          />
>>>>>>> 1abfe4c (standarizing article cards and separating button controls)
          {actions}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    gap: Spacing.sm,
    ...Shadow.card,
  },
  cardCompact: {
    padding: Spacing.md,
    borderRadius: Radius.lg,
    gap: Spacing.xs,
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
  kindLabel: {
    letterSpacing: 0.6,
  },
  headline: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  headlinePressed: {
    opacity: 0.6,
  },
  title: {
    flex: 1,
    fontSize: 19,
    lineHeight: 26,
  },
  titleCompact: {
    fontSize: 16,
    lineHeight: 22,
  },
  thumbnail: {
    width: 72,
    height: 72,
    borderRadius: Radius.md,
    overflow: 'hidden',
    backgroundColor: Colors.tint,
  },
  thumbnailCompact: {
    width: 56,
    height: 56,
  },
  thumbnailFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  readMoreText: {
    color: Colors.primary,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  footerCompact: {
    marginTop: Spacing.xs,
    paddingTop: Spacing.sm,
  },
  relevance: {
    color: Colors.primary,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  actionButton: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.md,
    backgroundColor: '#f0f1ef',
  },
  readButton: {
    backgroundColor: Colors.tint,
  },
  actionButtonText: {
    color: Colors.ink,
  },
  statusButton: {
    backgroundColor: '#e8f4ec',
  },
  statusButtonText: {
    color: '#237547',
  },
  destructiveButton: {
    backgroundColor: '#fbe9e7',
  },
  destructiveButtonText: {
    color: '#b42318',
  },
  actionButtonPressed: {
    opacity: 0.72,
  },
});
