import { Feather } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Colors, Layout, Radius, Shadow, Spacing } from '@/constants/theme';

export function InfoTooltip({
  title,
  children,
  size = 16,
  label,
  description,
  bullets,
  accessibilityLabel,
  icon = 'info',
}: {
  title: string;
  children?: ReactNode;
  size?: number;
  label?: string;
  description?: string;
  bullets?: string[];
  accessibilityLabel?: string;
  icon?: 'info' | 'check-circle';
}) {
  const [open, setOpen] = useState(false);
  const labeled = Boolean(label);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        hitSlop={labeled ? 6 : 12}
        style={({ pressed }) => [
          labeled ? styles.labeledTrigger : styles.trigger,
          pressed && styles.triggerPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? `About ${title}`}>
        <Feather name={icon} size={labeled ? 13 : size} color={Colors.primary} />
        {labeled ? (
          <ThemedText type="caption" style={styles.triggerText}>
            {label}
          </ThemedText>
        ) : null}
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.card} onPress={() => {}} accessibilityViewIsModal>
            <View style={styles.header}>
              <View style={styles.titleRow}>
                <View style={styles.iconBadge}>
                  <Feather name={icon} size={16} color={Colors.primary} />
                </View>
                <ThemedText type={labeled ? 'title' : 'label'} style={styles.title}>
                  {title}
                </ThemedText>
              </View>
              {labeled ? (
                <TouchableOpacity
                  onPress={() => setOpen(false)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Close info dialog">
                  <Feather name="x" size={18} color={Colors.muted} />
                </TouchableOpacity>
              ) : null}
            </View>

            {children ? (
              <View style={styles.body}>
                {typeof children === 'string' ? (
                  <ThemedText type="body" color="muted">
                    {children}
                  </ThemedText>
                ) : (
                  children
                )}
              </View>
            ) : (
              <>
                {description ? (
                  <ThemedText type="body" color="muted" style={styles.description}>
                    {description}
                  </ThemedText>
                ) : null}
                {bullets && bullets.length > 0 ? (
                  <View style={styles.bulletList}>
                    {bullets.map((bullet) => (
                      <View key={bullet} style={styles.bulletRow}>
                        <Feather
                          name="check"
                          size={14}
                          color={Colors.primary}
                          style={styles.bulletIcon}
                        />
                        <ThemedText type="caption" style={styles.bulletText}>
                          {bullet}
                        </ThemedText>
                      </View>
                    ))}
                  </View>
                ) : null}
              </>
            )}

            <Pressable
              onPress={() => setOpen(false)}
              style={({ pressed }) => [styles.doneBtn, pressed && styles.triggerPressed]}
              accessibilityRole="button"
              accessibilityLabel="Got it">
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
  labeledTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    backgroundColor: Colors.tint,
  },
  triggerPressed: {
    opacity: 0.6,
  },
  triggerText: {
    color: Colors.primary,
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
  description: {
    lineHeight: 21,
  },
  bulletList: {
    gap: Spacing.xs,
    padding: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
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
