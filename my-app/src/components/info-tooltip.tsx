import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Colors, Layout, Radius, Shadow, Spacing } from '@/constants/theme';

type InfoTooltipProps = {
  label: string;
  title: string;
  description: string;
  bullets?: string[];
  accessibilityLabel?: string;
  icon?: 'info' | 'check-circle';
};

export function InfoTooltip({
  label,
  title,
  description,
  bullets,
  accessibilityLabel,
  icon = 'info',
}: InfoTooltipProps) {
  const [visible, setVisible] = useState(false);

  return (
    <>
      <Pressable
        style={({ pressed }) => [styles.trigger, pressed && styles.triggerPressed]}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? `More info about ${label}`}
        onPress={() => setVisible(true)}>
        <Feather name={icon} size={13} color={Colors.primary} />
        <ThemedText type="caption" style={styles.triggerText}>
          {label}
        </ThemedText>
      </Pressable>

      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => setVisible(false)}>
        <Pressable style={styles.backdrop} onPress={() => setVisible(false)}>
          <Pressable style={styles.card} onPress={(event) => event.stopPropagation()}>
            <View style={styles.header}>
              <View style={styles.titleRow}>
                <View style={styles.iconBadge}>
                  <Feather name={icon} size={16} color={Colors.primary} />
                </View>
                <ThemedText type="title" style={styles.title}>
                  {title}
                </ThemedText>
              </View>
              <TouchableOpacity
                onPress={() => setVisible(false)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Close info dialog">
                <Feather name="x" size={18} color={Colors.muted} />
              </TouchableOpacity>
            </View>

            <ThemedText type="body" color="muted" style={styles.description}>
              {description}
            </ThemedText>

            {bullets && bullets.length > 0 ? (
              <View style={styles.bulletList}>
                {bullets.map((bullet) => (
                  <View key={bullet} style={styles.bulletRow}>
                    <Feather name="check" size={14} color={Colors.primary} style={styles.bulletIcon} />
                    <ThemedText type="caption" style={styles.bulletText}>
                      {bullet}
                    </ThemedText>
                  </View>
                ))}
              </View>
            ) : null}

            <Pressable
              style={({ pressed }) => [styles.closeButton, pressed && styles.closeButtonPressed]}
              accessibilityRole="button"
              accessibilityLabel="Got it"
              onPress={() => setVisible(false)}>
              <ThemedText type="label" style={styles.closeButtonText}>
                Got it
              </ThemedText>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    backgroundColor: Colors.tint,
  },
  triggerPressed: {
    opacity: 0.72,
  },
  triggerText: {
    color: Colors.primary,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: Layout.gutter,
    backgroundColor: 'rgba(32, 33, 42, 0.4)',
  },
  card: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    padding: Spacing.lg,
    gap: Spacing.md,
    ...Shadow.raised,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  titleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconBadge: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    backgroundColor: Colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontSize: 18,
    lineHeight: 24,
  },
  description: {
    lineHeight: 21,
  },
  bulletList: {
    gap: Spacing.xs,
    padding: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.bg,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  bulletIcon: {
    marginTop: 2,
  },
  bulletText: {
    flex: 1,
    color: Colors.ink,
  },
  closeButton: {
    alignSelf: 'flex-end',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
  },
  closeButtonPressed: {
    opacity: 0.82,
  },
  closeButtonText: {
    color: Colors.white,
  },
});
