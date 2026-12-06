import { Feather } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Colors, Layout, Radius, Spacing } from '@/constants/theme';

export function InfoTooltip({
  title,
  children,
  size = 16,
}: {
  title: string;
  children: ReactNode;
  size?: number;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        hitSlop={12}
        style={({ pressed }) => [styles.trigger, pressed && styles.triggerPressed]}
        accessibilityRole="button"
        accessibilityLabel={`About ${title}`}>
        <Feather name="info" size={size} color={Colors.primary} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.card} onPress={() => {}} accessibilityViewIsModal>
            <View style={styles.titleRow}>
              <View style={styles.iconBadge}>
                <Feather name="info" size={16} color={Colors.primary} />
              </View>
              <ThemedText type="label" style={styles.title}>
                {title}
              </ThemedText>
            </View>

            <View style={styles.body}>
              {typeof children === 'string' ? (
                <ThemedText type="body" color="muted">
                  {children}
                </ThemedText>
              ) : (
                children
              )}
            </View>

            <Pressable
              onPress={() => setOpen(false)}
              style={({ pressed }) => [styles.doneBtn, pressed && styles.triggerPressed]}
              accessibilityRole="button">
              <ThemedText type="label" style={{ color: Colors.white }}>
                Got it
              </ThemedText>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

export function TooltipPoint({ label, children }: { label: string; children: string }) {
  return (
    <View style={styles.point}>
      <ThemedText type="label">{label}</ThemedText>
      <ThemedText type="body" color="muted">
        {children}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  trigger: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  triggerPressed: {
    opacity: 0.6,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Layout.gutter,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.bg,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm,
    backgroundColor: Colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontSize: 16,
  },
  body: {
    gap: Spacing.md,
  },
  point: {
    gap: 2,
  },
  doneBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
});
