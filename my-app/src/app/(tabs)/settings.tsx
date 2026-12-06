import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from 'react';
import {
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Switch,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';

import { ThemedText } from '@/components/themed-text';
import { Colors, Layout, Radius, Spacing } from '@/constants/theme';
import {
  type ContentInterest,
  DAILY_BRIEF_TIME_SLOTS as TIME_SLOTS,
  getInitials,
  type NotificationPrefs,
  useCourseFlowDB,
} from '@/db/store';

const ITEM_HEIGHT = 44;
const MAX_INTEREST_LENGTH = 40;
const SNAP_DELAY_MS = 120;

function slotIndex(time: string) {
  return Math.max(0, TIME_SLOTS.indexOf(time));
}

function clampSlot(index: number) {
  return Math.max(0, Math.min(index, TIME_SLOTS.length - 1));
}

type SettingsView = 'main' | 'interests' | 'dailyBrief' | 'notifications' | 'account';
type PreferenceView = 'interests' | 'dailyBrief' | 'notifications';
type FeatherIconName = ComponentProps<typeof Feather>['name'];

const PREFERENCE_TITLES: Record<PreferenceView, string> = {
  notifications: 'Notifications',
  dailyBrief: 'Daily Brief',
  interests: 'Content interests',
};

function summarizeInterests(interests: ContentInterest[]) {
  const enabled = interests.filter((item) => item.enabled).map((item) => item.name);
  if (enabled.length === 0) return 'No topics selected';
  if (enabled.length <= 2) return enabled.join(', ');
  return `${enabled.slice(0, 2).join(', ')} +${enabled.length - 2} more`;
}

function summarizeNotifications(prefs: NotificationPrefs) {
  if (prefs.dailyBriefAlerts && prefs.newCourseReads) return 'All on';
  if (prefs.dailyBriefAlerts) return 'Daily Brief only';
  if (prefs.newCourseReads) return 'Course reads only';
  return 'Off';
}

function sameInterests(a: ContentInterest[], b: ContentInterest[]) {
  return (
    a.length === b.length &&
    a.every(
      (item, index) =>
        item.id === b[index].id &&
        item.name === b[index].name &&
        item.enabled === b[index].enabled,
    )
  );
}

function SettingsSwitch({
  value,
  onValueChange,
  label,
}: {
  value: boolean;
  onValueChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      trackColor={{ false: Colors.border, true: Colors.primary }}
      thumbColor={Colors.white}
      ios_backgroundColor={Colors.border}
      accessibilityLabel={label}
      // react-native-web ignores thumbColor while the switch is on
      {...({ activeThumbColor: Colors.white } as object)}
    />
  );
}

function SubHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View style={styles.subHeader}>
      <Pressable
        onPress={onBack}
        hitSlop={8}
        style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}
        accessibilityRole="button"
        accessibilityLabel="Back to settings">
        <Feather name="chevron-left" size={22} color={Colors.primary} />
        <ThemedText type="label" style={{ color: Colors.primary }}>
          Settings
        </ThemedText>
      </Pressable>
      <ThemedText type="title" style={styles.subHeaderTitle}>
        {title}
      </ThemedText>
    </View>
  );
}

function SettingsRow({
  icon,
  label,
  description,
  value,
  trailingIcon = 'chevron-right',
  isLast,
  onPress,
}: {
  icon: FeatherIconName;
  label: string;
  description: string;
  value?: string;
  trailingIcon?: FeatherIconName;
  isLast?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !isLast && styles.rowDivider,
        pressed && styles.rowPressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      accessibilityHint={description}>
      <View style={styles.rowIcon}>
        <Feather name={icon} size={18} color={Colors.primary} />
      </View>
      <View style={styles.rowText}>
        <ThemedText type="label">{label}</ThemedText>
        <ThemedText type="caption" color="muted" numberOfLines={1}>
          {description}
        </ThemedText>
      </View>
      {value ? (
        <ThemedText type="caption" style={styles.rowValue} numberOfLines={1}>
          {value}
        </ThemedText>
      ) : null}
      <Feather name={trailingIcon} size={18} color={Colors.muted} />
    </Pressable>
  );
}

function PreferenceActions({
  isDirty,
  onSave,
  onCancel,
}: {
  isDirty: boolean;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <View style={styles.preferenceActions}>
      <ThemedText type="caption" color="muted">
        {isDirty
          ? 'You have unsaved changes. Tap Save preferences to apply them.'
          : 'Changes apply when you tap Save preferences.'}
      </ThemedText>
      <Pressable
        onPress={onSave}
        disabled={!isDirty}
        style={({ pressed }) => [
          styles.saveBtn,
          !isDirty && styles.saveBtnDisabled,
          pressed && styles.saveBtnPressed,
        ]}
        accessibilityRole="button"
        accessibilityState={{ disabled: !isDirty }}>
        <ThemedText type="label" style={{ color: Colors.white }}>
          Save preferences
        </ThemedText>
      </Pressable>
      <Pressable
        onPress={onCancel}
        style={({ pressed }) => [styles.cancelBtn, pressed && styles.rowPressed]}
        accessibilityRole="button">
        <ThemedText type="label" color="muted">
          Cancel
        </ThemedText>
      </Pressable>
    </View>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const [activeView, setActiveView] = useState<SettingsView>('main');
  const [showDiscardModal, setShowDiscardModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timeScrollRef = useRef<ScrollViewInstance>(null);
  // While the wheel animates to a chosen slot, intermediate scroll events must not
  // overwrite the selection, or rapid taps would land on the wrong time.
  const programmaticTargetY = useRef<number | null>(null);
  const programmaticTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    interests,
    setInterests,
    dailyBriefEnabled,
    dailyBriefTime,
    setDailyBrief,
    notificationPrefs,
    setNotificationPrefs,
    userProfile,
    updateUserProfile,
    signOut,
  } = useCourseFlowDB();

  // Pending preference state; only written to the store on "Save preferences"
  const [pendingNotifications, setPendingNotifications] =
    useState<NotificationPrefs>(notificationPrefs);
  const [pendingBriefEnabled, setPendingBriefEnabled] = useState(dailyBriefEnabled);
  const [pendingTime, setPendingTime] = useState<string>(dailyBriefTime);
  const [pendingInterests, setPendingInterests] = useState<ContentInterest[]>(interests);
  const [newInterest, setNewInterest] = useState('');
  const [interestError, setInterestError] = useState<string | null>(null);

  // Account form local state
  const [nameInput, setNameInput] = useState(userProfile.name);
  const [universityInput, setUniversityInput] = useState(userProfile.university);
  const [gmailInput, setGmailInput] = useState(userProfile.gmail);

  // Reset to the main Settings view whenever the Settings tab is pressed or re-entered
  useEffect(() => {
    const unsubscribeTabPress = (navigation as any).addListener('tabPress', () => {
      setShowDiscardModal(false);
      setActiveView('main');
    });

    const unsubscribeBlur = navigation.addListener('blur', () => {
      setShowDiscardModal(false);
      setActiveView('main');
    });

    return () => {
      unsubscribeTabPress?.();
      unsubscribeBlur?.();
    };
  }, [navigation]);

  const scrollWheelTo = (index: number, animated: boolean) => {
    const y = index * ITEM_HEIGHT;
    programmaticTargetY.current = y;
    if (programmaticTimer.current) clearTimeout(programmaticTimer.current);
    programmaticTimer.current = setTimeout(() => {
      programmaticTargetY.current = null;
      programmaticTimer.current = null;
    }, 500);
    timeScrollRef.current?.scrollTo({ y, animated });
  };

  // contentOffset is ignored on web, so position the time wheel explicitly
  useEffect(() => {
    if (activeView !== 'dailyBrief') return;
    const frame = requestAnimationFrame(() => scrollWheelTo(slotIndex(dailyBriefTime), false));
    return () => cancelAnimationFrame(frame);
  }, [activeView, dailyBriefTime]);

  useEffect(
    () => () => {
      [toastTimer, programmaticTimer, snapTimer].forEach((timer) => {
        if (timer.current) clearTimeout(timer.current);
      });
    },
    [],
  );

  const showToast = (message: string) => {
    setToastMessage(message);
    if (toastTimer.current) {
      clearTimeout(toastTimer.current);
    }
    toastTimer.current = setTimeout(() => {
      setToastMessage(null);
      toastTimer.current = null;
    }, 3000);
  };

  const isDirty = (() => {
    switch (activeView) {
      case 'notifications':
        return (
          pendingNotifications.dailyBriefAlerts !== notificationPrefs.dailyBriefAlerts ||
          pendingNotifications.newCourseReads !== notificationPrefs.newCourseReads
        );
      case 'dailyBrief':
        return pendingBriefEnabled !== dailyBriefEnabled || pendingTime !== dailyBriefTime;
      case 'interests':
        return !sameInterests(pendingInterests, interests);
      default:
        return false;
    }
  })();

  const openNotifications = () => {
    setPendingNotifications(notificationPrefs);
    setActiveView('notifications');
  };

  const openDailyBrief = () => {
    setPendingBriefEnabled(dailyBriefEnabled);
    setPendingTime(dailyBriefTime);
    setActiveView('dailyBrief');
  };

  const openInterests = () => {
    setPendingInterests(interests);
    setNewInterest('');
    setInterestError(null);
    setActiveView('interests');
  };

  const openAccount = () => {
    setNameInput(userProfile.name);
    setUniversityInput(userProfile.university);
    setGmailInput(userProfile.gmail);
    setActiveView('account');
  };

  const leavePreferences = () => {
    setShowDiscardModal(false);
    setActiveView('main');
  };

  const handleBack = () => {
    if (isDirty) {
      setShowDiscardModal(true);
      return;
    }
    leavePreferences();
  };

  const saveNotifications = () => {
    setNotificationPrefs(pendingNotifications);
    showToast(`Notifications saved: ${summarizeNotifications(pendingNotifications)}`);
    leavePreferences();
  };

  const saveDailyBrief = () => {
    setDailyBrief(pendingBriefEnabled, pendingTime);
    showToast(
      pendingBriefEnabled
        ? `Daily Brief delivery time saved: ${pendingTime}`
        : 'Daily Brief turned off',
    );
    leavePreferences();
  };

  const saveInterests = () => {
    setInterests(pendingInterests);
    showToast('Content interests saved');
    leavePreferences();
  };

  const saveActivePreferences = () => {
    if (activeView === 'notifications') saveNotifications();
    else if (activeView === 'dailyBrief') saveDailyBrief();
    else if (activeView === 'interests') saveInterests();
  };

  const handleTimeScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetY = event.nativeEvent.contentOffset.y;

    if (programmaticTargetY.current !== null) {
      if (Math.abs(offsetY - programmaticTargetY.current) < 1) {
        programmaticTargetY.current = null;
      }
      return;
    }

    const index = clampSlot(Math.round(offsetY / ITEM_HEIGHT));
    setPendingTime(TIME_SLOTS[index]);

    // Web has no snapToInterval, so settle on the nearest slot once scrolling stops
    if (snapTimer.current) clearTimeout(snapTimer.current);
    snapTimer.current = setTimeout(() => {
      snapTimer.current = null;
      if (Math.abs(offsetY - index * ITEM_HEIGHT) > 1) {
        scrollWheelTo(index, true);
      }
    }, SNAP_DELAY_MS);
  };

  const selectTimeSlot = (index: number) => {
    const next = clampSlot(index);
    setPendingTime(TIME_SLOTS[next]);
    scrollWheelTo(next, true);
  };

  const stepTime = (delta: number) => selectTimeSlot(slotIndex(pendingTime) + delta);

  const togglePendingInterest = (id: string, enabled: boolean) => {
    setPendingInterests((current) =>
      current.map((item) => (item.id === id ? { ...item, enabled } : item)),
    );
  };

  const setAllPendingInterests = (enabled: boolean) => {
    setPendingInterests((current) => current.map((item) => ({ ...item, enabled })));
  };

  const removePendingInterest = (id: string) => {
    setPendingInterests((current) => current.filter((item) => item.id !== id));
  };

  const addPendingInterest = () => {
    const name = newInterest.trim().replace(/\s+/g, ' ');
    if (!name) {
      setInterestError('Enter a topic name to add it.');
      return;
    }
    if (name.length > MAX_INTEREST_LENGTH) {
      setInterestError(`Keep topic names under ${MAX_INTEREST_LENGTH} characters.`);
      return;
    }
    if (pendingInterests.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
      setInterestError(`"${name}" is already in your interests.`);
      return;
    }

    setPendingInterests((current) => [
      ...current,
      { id: `custom-${Date.now()}`, name, enabled: true, custom: true },
    ]);
    setNewInterest('');
    setInterestError(null);
  };

  const handleSaveAccount = () => {
    updateUserProfile({
      name: nameInput.trim() || 'Educator',
      university: universityInput.trim(),
      gmail: gmailInput.trim(),
    });
    showToast('Account details saved');
    setActiveView('main');
  };

  const handleSignOut = () => {
    signOut();
    setActiveView('main');
    router.replace('/auth');
  };

  let body: ReactNode;

  /* --- Account Subscreen --- */
  if (activeView === 'account') {
    const previewInitials = getInitials(nameInput || userProfile.name);

    body = (
      <>
        <SubHeader title="Account" onBack={() => setActiveView('main')} />

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* --- Live Profile Preview Card --- */}
          <View style={styles.profileCard}>
            <ThemedText type="display" style={styles.initials}>
              {previewInitials}
            </ThemedText>
            <ThemedText type="title" style={styles.name}>
              {nameInput.trim() || 'Your Name'}
            </ThemedText>
            <ThemedText type="caption" color="muted">
              {universityInput.trim()
                ? `${universityInput.trim()} · Teaching workspace`
                : 'Your teaching workspace'}
            </ThemedText>
            {gmailInput.trim() ? (
              <ThemedText type="caption" style={{ color: Colors.primary, marginTop: 2 }}>
                {gmailInput.trim()}
              </ThemedText>
            ) : null}
          </View>

          {/* --- Editable Form Fields --- */}
          <View style={styles.formSection}>
            <View style={styles.fieldGroup}>
              <ThemedText type="label">Full name</ThemedText>
              <TextInput
                value={nameInput}
                onChangeText={setNameInput}
                placeholder="Enter your full name"
                placeholderTextColor={Colors.muted}
                style={styles.textInput}
              />
            </View>

            <View style={styles.fieldGroup}>
              <ThemedText type="label">University</ThemedText>
              <TextInput
                value={universityInput}
                onChangeText={setUniversityInput}
                placeholder="e.g. UT Dallas"
                placeholderTextColor={Colors.muted}
                style={styles.textInput}
              />
            </View>

            <View style={styles.fieldGroup}>
              <ThemedText type="label">Gmail</ThemedText>
              <TextInput
                value={gmailInput}
                onChangeText={setGmailInput}
                placeholder="you@gmail.com"
                placeholderTextColor={Colors.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.textInput}
              />
            </View>
          </View>

          {/* --- Account Actions --- */}
          <View style={styles.accountActions}>
            <TouchableOpacity
              style={styles.primaryActionBtn}
              activeOpacity={0.8}
              onPress={handleSaveAccount}
            >
              <ThemedText type="label" style={{ color: Colors.primary }}>
                Save changes
              </ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.signOutBtn}
              activeOpacity={0.7}
              onPress={handleSignOut}
            >
              <ThemedText type="label" style={styles.signOutText}>
                Sign out
              </ThemedText>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </>
    );
  } else if (activeView === 'dailyBrief') {
    /* --- Daily Brief Subscreen --- */
    const pendingIndex = slotIndex(pendingTime);
    const savedSummary = dailyBriefEnabled ? `On at ${dailyBriefTime}` : 'Off';

    body = (
      <>
        <SubHeader title="Daily Brief" onBack={handleBack} />

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <ThemedText type="body" color="muted">
            Get one digest of new reads for your courses each day, delivered at the time you
            choose.
          </ThemedText>

          <View style={styles.card}>
            <View style={styles.switchRow}>
              <View style={styles.switchCopy}>
                <ThemedText type="label">Send me a Daily Brief</ThemedText>
                <ThemedText type="caption" color="muted">
                  {pendingBriefEnabled ? `On · arrives at ${pendingTime}` : 'Off'}
                </ThemedText>
              </View>
              <SettingsSwitch
                value={pendingBriefEnabled}
                onValueChange={setPendingBriefEnabled}
                label="Daily Brief"
              />
            </View>
          </View>

          {/* --- Saved Status --- */}
          <View style={[styles.savedStatus, isDirty && styles.savedStatusDirty]}>
            <Feather
              name={isDirty ? 'alert-circle' : 'check-circle'}
              size={16}
              color={isDirty ? Colors.accent : Colors.primary}
            />
            <ThemedText type="caption" style={styles.savedStatusText}>
              Saved: {savedSummary}
              {isDirty ? ' · Unsaved changes' : ''}
            </ThemedText>
          </View>

          {/* --- Delivery Time Section --- */}
          <View
            style={[styles.deliverySection, !pendingBriefEnabled && styles.disabledSection]}
            pointerEvents={pendingBriefEnabled ? 'auto' : 'none'}
          >
            <ThemedText type="label">Delivery time</ThemedText>
            <ThemedText type="display" style={styles.selectedTimeDisplay}>
              {pendingTime}
            </ThemedText>
            <ThemedText type="caption" color="muted">
              {pendingBriefEnabled
                ? 'Scroll, tap a time, or use the arrows to move 30 minutes at a time.'
                : 'Turn on the Daily Brief to choose a delivery time.'}
            </ThemedText>

            <View style={styles.pickerRow}>
              {/* --- Scrollable Time Wheel --- */}
              <View
                style={styles.wheelContainer}
                accessible
                accessibilityRole="adjustable"
                accessibilityLabel="Delivery time"
                accessibilityValue={{ text: pendingTime }}
                accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
                onAccessibilityAction={(event) =>
                  stepTime(event.nativeEvent.actionName === 'increment' ? 1 : -1)
                }
              >
                <View style={styles.wheelHighlight} pointerEvents="none" />
                <ScrollView
                  ref={timeScrollRef}
                  nestedScrollEnabled
                  showsVerticalScrollIndicator={false}
                  snapToInterval={ITEM_HEIGHT}
                  decelerationRate="fast"
                  scrollEventThrottle={16}
                  contentOffset={{ x: 0, y: pendingIndex * ITEM_HEIGHT }}
                  contentContainerStyle={styles.wheelContent}
                  onScroll={handleTimeScroll}
                >
                  {TIME_SLOTS.map((time, index) => {
                    const isSelected = index === pendingIndex;
                    return (
                      <Pressable
                        key={time}
                        style={styles.wheelItem}
                        onPress={() => selectTimeSlot(index)}
                        accessibilityRole="button"
                        accessibilityLabel={time}
                        accessibilityState={{ selected: isSelected }}
                      >
                        <ThemedText
                          type="label"
                          style={isSelected ? styles.wheelTextSelected : styles.wheelText}
                        >
                          {time}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              {/* --- 30-minute Steppers --- */}
              <View style={styles.stepperColumn}>
                <Pressable
                  onPress={() => stepTime(-1)}
                  disabled={pendingIndex === 0}
                  style={({ pressed }) => [
                    styles.stepperBtn,
                    pressed && styles.rowPressed,
                    pendingIndex === 0 && styles.stepperBtnDisabled,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="30 minutes earlier"
                >
                  <Feather name="chevron-up" size={20} color={Colors.primary} />
                </Pressable>
                <Pressable
                  onPress={() => stepTime(1)}
                  disabled={pendingIndex === TIME_SLOTS.length - 1}
                  style={({ pressed }) => [
                    styles.stepperBtn,
                    pressed && styles.rowPressed,
                    pendingIndex === TIME_SLOTS.length - 1 && styles.stepperBtnDisabled,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="30 minutes later"
                >
                  <Feather name="chevron-down" size={20} color={Colors.primary} />
                </Pressable>
              </View>
            </View>
          </View>

          <PreferenceActions isDirty={isDirty} onSave={saveDailyBrief} onCancel={leavePreferences} />
        </ScrollView>
      </>
    );
  } else if (activeView === 'interests') {
    /* --- Content Interests Subscreen --- */
    const allEnabled =
      pendingInterests.length > 0 && pendingInterests.every((item) => item.enabled);
    const enabledCount = pendingInterests.filter((item) => item.enabled).length;

    body = (
      <>
        <SubHeader title="Content interests" onBack={handleBack} />

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <ThemedText type="body" color="muted">
            Choose the topics CourseFlow uses to recommend readings. Turn a topic off to see
            less of it, or add your own.
          </ThemedText>

          <View style={styles.card}>
            <View style={[styles.switchRow, styles.rowDivider]}>
              <View style={styles.switchCopy}>
                <ThemedText type="label">Select all</ThemedText>
                <ThemedText type="caption" color="muted">
                  {enabledCount} of {pendingInterests.length} topics on
                </ThemedText>
              </View>
              <SettingsSwitch
                value={allEnabled}
                onValueChange={setAllPendingInterests}
                label="Select all interests"
              />
            </View>

            {pendingInterests.map((item, index) => (
              <View
                key={item.id}
                style={[
                  styles.switchRow,
                  index < pendingInterests.length - 1 && styles.rowDivider,
                ]}
              >
                <View style={styles.switchCopy}>
                  <ThemedText type="label">{item.name}</ThemedText>
                  <ThemedText type="caption" color="muted">
                    {item.enabled ? 'Shown in your feed' : 'Hidden from your feed'}
                  </ThemedText>
                </View>
                {item.custom ? (
                  <Pressable
                    onPress={() => removePendingInterest(item.id)}
                    hitSlop={8}
                    style={({ pressed }) => [styles.removeBtn, pressed && styles.rowPressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${item.name}`}>
                    <Feather name="trash-2" size={16} color={Colors.muted} />
                  </Pressable>
                ) : null}
                <SettingsSwitch
                  value={item.enabled}
                  onValueChange={(enabled) => togglePendingInterest(item.id, enabled)}
                  label={item.name}
                />
              </View>
            ))}
          </View>

          {/* --- Add Interest --- */}
          <View style={styles.fieldGroup}>
            <ThemedText type="label">Add an interest</ThemedText>
            <View style={styles.addInterestRow}>
              <TextInput
                value={newInterest}
                onChangeText={(text) => {
                  setNewInterest(text);
                  if (interestError) setInterestError(null);
                }}
                onSubmitEditing={addPendingInterest}
                placeholder="e.g. Computer Vision"
                placeholderTextColor={Colors.muted}
                returnKeyType="done"
                maxLength={MAX_INTEREST_LENGTH + 10}
                style={[styles.textInput, styles.addInterestInput]}
                accessibilityLabel="New interest name"
              />
              <Pressable
                onPress={addPendingInterest}
                style={({ pressed }) => [styles.addInterestBtn, pressed && styles.saveBtnPressed]}
                accessibilityRole="button"
                accessibilityLabel="Add interest">
                <Feather name="plus" size={16} color={Colors.white} />
                <ThemedText type="label" style={{ color: Colors.white }}>
                  Add
                </ThemedText>
              </Pressable>
            </View>
            {interestError ? (
              <ThemedText type="caption" style={styles.errorText}>
                {interestError}
              </ThemedText>
            ) : null}
          </View>

          <PreferenceActions isDirty={isDirty} onSave={saveInterests} onCancel={leavePreferences} />
        </ScrollView>
      </>
    );
  } else if (activeView === 'notifications') {
    /* --- Notifications Subscreen --- */
    body = (
      <>
        <SubHeader title="Notifications" onBack={handleBack} />

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}>
          <ThemedText type="body" color="muted">
            Choose which updates CourseFlow sends you. Turning a type off also hides it from
            the bell in the header.
          </ThemedText>

          <View style={styles.card}>
            <View style={[styles.switchRow, styles.rowDivider]}>
              <View style={styles.switchCopy}>
                <ThemedText type="label">Daily Brief alerts</ThemedText>
                <ThemedText type="caption" color="muted">
                  When your Daily Brief is ready, plus reminders about saved readings
                </ThemedText>
              </View>
              <SettingsSwitch
                value={pendingNotifications.dailyBriefAlerts}
                onValueChange={(dailyBriefAlerts) =>
                  setPendingNotifications((current) => ({ ...current, dailyBriefAlerts }))
                }
                label="Daily Brief alerts"
              />
            </View>
            <View style={styles.switchRow}>
              <View style={styles.switchCopy}>
                <ThemedText type="label">New course reads</ThemedText>
                <ThemedText type="caption" color="muted">
                  New suggested readings for the courses you teach
                </ThemedText>
              </View>
              <SettingsSwitch
                value={pendingNotifications.newCourseReads}
                onValueChange={(newCourseReads) =>
                  setPendingNotifications((current) => ({ ...current, newCourseReads }))
                }
                label="New course reads"
              />
            </View>
          </View>

          <PreferenceActions
            isDirty={isDirty}
            onSave={saveNotifications}
            onCancel={leavePreferences}
          />
        </ScrollView>
      </>
    );
  } else {
    /* --- Main Settings Screen --- */
    const initials = getInitials(userProfile.name);
    const workspaceSubtitle = userProfile.university
      ? `${userProfile.university} · Teaching workspace`
      : 'Your teaching workspace';
    const enabledInterestCount = interests.filter((item) => item.enabled).length;

    body = (
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <ThemedText type="title">Settings</ThemedText>

        {/* --- Profile Card --- */}
        <Pressable
          style={({ pressed }) => [styles.profileCard, pressed && styles.profileCardPressed]}
          onPress={openAccount}
          accessibilityRole="button"
          accessibilityLabel="Edit account"
        >
          <ThemedText type="display" style={styles.initials}>
            {initials}
          </ThemedText>
          <ThemedText type="title" style={styles.name}>
            {userProfile.name}
          </ThemedText>
          <ThemedText type="caption" color="muted">
            {workspaceSubtitle}
          </ThemedText>
          {userProfile.gmail ? (
            <ThemedText type="caption" style={{ color: Colors.primary, marginTop: 2 }}>
              {userProfile.gmail}
            </ThemedText>
          ) : null}
        </Pressable>

        {/* --- Preferences --- */}
        <View style={styles.section}>
          <ThemedText type="caption" color="muted" style={styles.sectionLabel}>
            PREFERENCES
          </ThemedText>
          <View style={styles.card}>
            <SettingsRow
              icon="bell"
              label="Notifications"
              description="Daily Brief alerts and new course reads"
              value={summarizeNotifications(notificationPrefs)}
              onPress={openNotifications}
            />
            <SettingsRow
              icon="sunrise"
              label="Daily Brief"
              description="One daily digest of new reads"
              value={dailyBriefEnabled ? `On · ${dailyBriefTime}` : 'Off'}
              onPress={openDailyBrief}
            />
            <SettingsRow
              icon="sliders"
              label="Content interests"
              description={summarizeInterests(interests)}
              value={`${enabledInterestCount} of ${interests.length}`}
              isLast
              onPress={openInterests}
            />
          </View>
        </View>

        {/* --- Courses & Account --- */}
        <View style={styles.section}>
          <ThemedText type="caption" color="muted" style={styles.sectionLabel}>
            COURSES & ACCOUNT
          </ThemedText>
          <View style={styles.card}>
            <SettingsRow
              icon="book-open"
              label="Go to Courses"
              description="Opens the Courses tab to add or remove folders"
              trailingIcon="arrow-up-right"
              onPress={() => router.push('/courses')}
            />
            <SettingsRow
              icon="user"
              label="Account"
              description={userProfile.gmail || 'Name, university, and email'}
              isLast
              onPress={openAccount}
            />
          </View>
        </View>

        {/* --- Footer Tagline --- */}
        <ThemedText type="caption" color="muted" style={styles.footerText}>
          CourseFlow
        </ThemedText>
      </ScrollView>
    );
  }

  const discardTitle =
    activeView === 'notifications' || activeView === 'dailyBrief' || activeView === 'interests'
      ? PREFERENCE_TITLES[activeView]
      : 'Settings';

  return (
    <View style={styles.screen}>
      {body}

      {toastMessage ? (
        <View pointerEvents="none" style={styles.toastContainer}>
          <View style={styles.toast} accessibilityRole="alert" accessibilityLiveRegion="polite">
            <Feather name="check-circle" size={18} color={Colors.white} />
            <ThemedText type="label" style={styles.toastText}>
              {toastMessage}
            </ThemedText>
          </View>
        </View>
      ) : null}

      {/* --- Unsaved Changes Modal --- */}
      <Modal
        visible={showDiscardModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDiscardModal(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowDiscardModal(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <ThemedText type="caption" color="muted">
              UNSAVED CHANGES
            </ThemedText>
            <ThemedText type="title">Save your changes?</ThemedText>
            <ThemedText type="body" color="muted" style={styles.confirmDescription}>
              You changed your {discardTitle} settings but haven&apos;t saved them yet.
            </ThemedText>

            <View style={styles.modalActions}>
              <Pressable
                style={({ pressed }) => [styles.saveBtn, pressed && styles.saveBtnPressed]}
                onPress={saveActivePreferences}
                accessibilityRole="button"
              >
                <ThemedText type="label" style={{ color: Colors.white }}>
                  Save preferences
                </ThemedText>
              </Pressable>

              <Pressable
                style={({ pressed }) => [styles.cancelBtn, pressed && styles.rowPressed]}
                onPress={leavePreferences}
                accessibilityRole="button"
              >
                <ThemedText type="label" style={styles.signOutText}>
                  Discard changes
                </ThemedText>
              </Pressable>

              <Pressable
                style={({ pressed }) => [styles.secondaryActionBtn, pressed && styles.rowPressed]}
                onPress={() => setShowDiscardModal(false)}
                accessibilityRole="button"
              >
                <ThemedText type="label" color="muted">
                  Keep editing
                </ThemedText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  subHeader: {
    paddingHorizontal: Layout.gutter,
    paddingTop: Spacing.sm,
    gap: Spacing.xs,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 2,
    minHeight: Layout.touchTarget,
    paddingRight: Spacing.md,
    marginLeft: -6,
    borderRadius: Radius.sm,
  },
  backButtonPressed: {
    opacity: 0.6,
  },
  subHeaderTitle: {
    marginBottom: Spacing.xs,
  },
  content: {
    paddingHorizontal: Layout.gutter,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.xl,
  },
  profileCard: {
    backgroundColor: Colors.cream,
    borderRadius: Radius.md,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  profileCardPressed: {
    opacity: 0.85,
  },
  initials: {
    color: Colors.primary,
    marginBottom: Spacing.xs,
  },
  name: {
    marginBottom: 2,
  },
  section: {
    gap: Spacing.sm,
  },
  sectionLabel: {
    letterSpacing: 0.6,
    paddingHorizontal: Spacing.xs,
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 64,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  rowPressed: {
    backgroundColor: Colors.tint,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    backgroundColor: Colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowValue: {
    color: Colors.primary,
    maxWidth: '35%',
  },
  footerText: {
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 64,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  switchCopy: {
    flex: 1,
    gap: 2,
  },
  removeBtn: {
    width: Layout.touchTarget,
    height: Layout.touchTarget,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addInterestRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: Spacing.sm,
  },
  addInterestInput: {
    flex: 1,
  },
  addInterestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
  },
  errorText: {
    color: '#C0392B',
  },
  preferenceActions: {
    gap: Spacing.sm,
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.4,
  },
  saveBtnPressed: {
    opacity: 0.85,
  },
  cancelBtn: {
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 14,
    alignItems: 'center',
  },
  deliverySection: {
    gap: Spacing.sm,
  },
  disabledSection: {
    opacity: 0.4,
  },
  selectedTimeDisplay: {
    color: Colors.primary,
  },
  savedStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    backgroundColor: Colors.tint,
  },
  savedStatusDirty: {
    backgroundColor: Colors.cream,
  },
  savedStatusText: {
    color: Colors.ink,
    flexShrink: 1,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  wheelContainer: {
    flex: 1,
    height: ITEM_HEIGHT * 3,
    position: 'relative',
    justifyContent: 'center',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    overflow: 'hidden',
  },
  wheelHighlight: {
    position: 'absolute',
    top: ITEM_HEIGHT,
    left: Spacing.xs,
    right: Spacing.xs,
    height: ITEM_HEIGHT,
    backgroundColor: Colors.primary,
    borderRadius: Radius.sm,
  },
  wheelContent: {
    paddingVertical: ITEM_HEIGHT,
  },
  wheelItem: {
    height: ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelText: {
    color: Colors.ink,
    opacity: 0.55,
  },
  wheelTextSelected: {
    color: Colors.white,
    fontSize: 16,
  },
  stepperColumn: {
    gap: Spacing.sm,
  },
  stepperBtn: {
    width: Layout.touchTarget + 4,
    height: Layout.touchTarget + 4,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnDisabled: {
    opacity: 0.35,
  },
  formSection: {
    gap: Spacing.lg,
  },
  fieldGroup: {
    gap: Spacing.xs,
  },
  textInput: {
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
    fontSize: 15,
    color: Colors.ink,
  },
  accountActions: {
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  primaryActionBtn: {
    backgroundColor: Colors.tint,
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  secondaryActionBtn: {
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: Radius.md,
  },
  signOutBtn: {
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 14,
    alignItems: 'center',
  },
  signOutText: {
    color: '#C0392B',
  },
  toastContainer: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  toast: {
    maxWidth: '100%',
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: '#237547',
  },
  toastText: {
    color: Colors.white,
    flexShrink: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Layout.gutter,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: Colors.bg,
    borderRadius: Radius.md,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  confirmDescription: {
    lineHeight: 22,
  },
  modalActions: {
    marginTop: Spacing.sm,
    gap: Spacing.sm,
  },
});
