import { Feather } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Colors, Layout, Radius, Spacing } from '@/constants/theme';

type FeatherIconName = ComponentProps<typeof Feather>['name'];

const GUIDE_SECTIONS: { icon: FeatherIconName; title: string; steps: string[] }[] = [
  {
    icon: 'search',
    title: 'Find readings',
    steps: [
      'Tap "Search materials or courses" on Home, or the magnifying glass in the top bar.',
      'Search by topic, course code, or publisher, or tap a course card to see its suggested reads.',
      'Use "Research only" on a course\u2019s results to hide news coverage.',
    ],
  },
  {
    icon: 'bookmark',
    title: 'Save vs. Add to course',
    steps: [
      'Save keeps a reading in your Saved tab, a private shortlist you can come back to later.',
      'Add to course puts a reading in one of your course folders, so it shows up under that course in the Courses tab.',
      'You can save first and add to a course later from the Saved tab.',
    ],
  },
  {
    icon: 'sliders',
    title: 'Customize your feed',
    steps: [
      'Content interests (Settings \u203a Content interests) choose the topics CourseFlow recommends. Turn a topic off to see less of it, or add your own.',
      'Daily Brief (Settings \u203a Daily Brief) sends one digest of new reads each day at the time you pick.',
      'Notifications (Settings \u203a Notifications) control which updates light up the bell.',
    ],
  },
  {
    icon: 'shield',
    title: 'Where readings come from',
    steps: [
      'Every reading comes from a named publisher, listed under Sources on Home.',
      'RESEARCH means a journal article or preprint. arXiv preprints have not been peer reviewed yet.',
      'NEWS means reporting from a news or trade outlet.',
      'Read a resource before adding it to your course materials.',
    ],
  },
];

export function HelpModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.screen, { paddingTop: Math.max(insets.top, Spacing.lg) }]}>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <ThemedText type="caption" color="muted" style={styles.eyebrow}>
              HELP
            </ThemedText>
            <ThemedText type="title">Quick guide</ThemedText>
          </View>
          <Pressable
            onPress={onClose}
            hitSlop={8}
            style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Close help">
            <Feather name="x" size={20} color={Colors.ink} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, Spacing.lg) + Spacing.xl },
          ]}
          showsVerticalScrollIndicator={false}>
          <ThemedText type="body" color="muted">
            CourseFlow finds current research and news for the courses you teach. Here&apos;s how
            to get the most out of it.
          </ThemedText>

          {GUIDE_SECTIONS.map((section, index) => (
            <View key={section.title} style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.iconBadge}>
                  <Feather name={section.icon} size={18} color={Colors.primary} />
                </View>
                <ThemedText type="caption" color="muted">
                  {index + 1} of {GUIDE_SECTIONS.length}
                </ThemedText>
              </View>
              <ThemedText type="label" style={styles.sectionTitle} accessibilityRole="header">
                {section.title}
              </ThemedText>
              {section.steps.map((step) => (
                <View key={step} style={styles.step}>
                  <View style={styles.bullet} />
                  <ThemedText type="body" color="muted" style={styles.stepText}>
                    {step}
                  </ThemedText>
                </View>
              ))}
            </View>
          ))}

          <ThemedText type="caption" color="muted" style={styles.footer}>
            Look for the info icon next to features to get a quick explanation. You can reopen this
            guide anytime from Settings.
          </ThemedText>

          <Pressable
            onPress={onClose}
            style={({ pressed }) => [styles.doneBtn, pressed && styles.pressed]}
            accessibilityRole="button">
            <ThemedText type="label" style={{ color: Colors.white }}>
              Done
            </ThemedText>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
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
    paddingHorizontal: Layout.gutter,
    paddingBottom: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  headerCopy: {
    flex: 1,
  },
  eyebrow: {
    letterSpacing: 0.6,
  },
  closeBtn: {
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
  content: {
    paddingHorizontal: Layout.gutter,
    paddingTop: Spacing.lg,
    gap: Spacing.lg,
  },
  section: {
    gap: Spacing.sm,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    backgroundColor: Colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 16,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 9,
    backgroundColor: Colors.primary,
  },
  stepText: {
    flex: 1,
  },
  footer: {
    textAlign: 'center',
  },
  doneBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
});
