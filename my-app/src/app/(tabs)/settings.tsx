import {
  type ComponentProps,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { PasswordField, PasswordRequirements } from '@/app/auth';
import { HelpModal } from '@/components/help-modal';
import { InfoTooltip, TooltipPoint } from '@/components/info-tooltip';
import { ThemedText } from '@/components/themed-text';
import { Colors, Layout, Radius, Spacing } from '@/constants/theme';
import { syncDailyBriefNotification } from '@/utils/daily-brief-notifications';
import {
  checkEmail,
  type ContentInterest,
  getInitials,
  isStrongPassword,
  type NotificationPrefs,
  useCourseFlowDB,
} from '@/db/store';

const ERROR_COLOR = '#C0392B';
const MAX_INTEREST_LENGTH = 40;

type TimePeriod = 'AM' | 'PM';

function parseTimeParts(time: string): { hour: number; minute: number; period: TimePeriod } {
  const match = time.trim().match(/^(1[0-2]|[1-9]):([0-5]\d)\s*(AM|PM)$/i);
  if (!match) return { hour: 7, minute: 0, period: 'AM' };
  return {
    hour: Number.parseInt(match[1], 10),
    minute: Number.parseInt(match[2], 10),
    period: match[3].toUpperCase() as TimePeriod,
  };
}

function formatTimeParts(hour: number, minute: number, period: TimePeriod): string {
  const safeHour = ((hour - 1 + 12) % 12) + 1;
  const safeMinute = ((minute % 60) + 60) % 60;
  return `${safeHour}:${String(safeMinute).padStart(2, '0')} ${period}`;
}

type SettingsView =
  | 'main'
  | 'interests'
  | 'dailyBrief'
  | 'notifications'
  | 'account'
  | 'password';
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

function SubHeader({
  title,
  onBack,
  backLabel = 'Settings',
  info,
}: {
  title: string;
  onBack: () => void;
  backLabel?: string;
  info?: ReactNode;
}) {
  return (
    <View style={styles.subHeader}>
      <Pressable
        onPress={onBack}
        hitSlop={8}
        style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}
        accessibilityRole="button"
        accessibilityLabel={`Back to ${backLabel.toLowerCase()}`}>
        <Feather name="chevron-left" size={22} color={Colors.primary} />
        <ThemedText type="label" style={{ color: Colors.primary }}>
          {backLabel}
        </ThemedText>
      </Pressable>
      <View style={styles.subHeaderTitleRow}>
        <ThemedText type="title">{title}</ThemedText>
        {info ? (
          <InfoTooltip title={title} size={18}>
            {info}
          </InfoTooltip>
        ) : null}
      </View>
    </View>
  );
}

const HELP_PULSES = 3;

function HelpButton({
  onPress,
  pulse,
  onPulsed,
}: {
  onPress: () => void;
  pulse: boolean;
  onPulsed: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const halo = useSharedValue(1);
  const scale = useSharedValue(1);

  useEffect(() => {
    if (!pulse) return;
    onPulsed();
    if (reduceMotion) return;

    halo.value = 0;
    halo.value = withDelay(
      250,
      withRepeat(
        withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }),
        HELP_PULSES,
        false,
      ),
    );
    scale.value = withDelay(
      250,
      withRepeat(
        withSequence(
          withTiming(1.1, { duration: 220, easing: Easing.out(Easing.quad) }),
          withTiming(1, { duration: 880, easing: Easing.inOut(Easing.quad) }),
        ),
        HELP_PULSES,
        false,
      ),
    );
  }, [pulse, onPulsed, reduceMotion, halo, scale]);

  const haloStyle = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - halo.value),
    transform: [{ scaleX: 1 + halo.value * 0.35 }, { scaleY: 1 + halo.value * 0.8 }],
  }));
  const buttonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <View style={styles.helpWrap}>
      <Animated.View pointerEvents="none" style={[styles.helpHalo, haloStyle]} />
      <Animated.View style={buttonStyle}>
        <Pressable
          onPress={onPress}
          hitSlop={4}
          style={({ pressed }) => [styles.helpBtn, pressed && styles.backButtonPressed]}
          accessibilityRole="button"
          accessibilityLabel="Help and quick guide"
        >
          <Feather name="help-circle" size={18} color={Colors.primary} />
          <ThemedText type="label" style={{ color: Colors.primary }}>
            Help
          </ThemedText>
        </Pressable>
      </Animated.View>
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
  const [hourInput, setHourInput] = useState('7');
  const [minuteInput, setMinuteInput] = useState('00');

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
    accountExists,
    changePassword,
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
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSuggestion, setEmailSuggestion] = useState<string | null>(null);
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [helpVisible, setHelpVisible] = useState(false);
  const [helpPulsePending, setHelpPulsePending] = useState(true);
  const markHelpPulsed = useCallback(() => setHelpPulsePending(false), []);

  // Change password form local state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Reset to the main Settings view whenever the Settings tab is pressed or re-entered
  useEffect(() => {
    const unsubscribeTabPress = (navigation as any).addListener('tabPress', () => {
      setShowDiscardModal(false);
      setShowSignOutModal(false);
      setActiveView('main');
    });

    const unsubscribeBlur = navigation.addListener('blur', () => {
      setShowDiscardModal(false);
      setShowSignOutModal(false);
      setHelpVisible(false);
      setActiveView('main');
    });

    const unsubscribeFocus = navigation.addListener('focus', () => {
      setHelpPulsePending(true);
    });

    return () => {
      unsubscribeTabPress?.();
      unsubscribeBlur?.();
      unsubscribeFocus?.();
    };
  }, [navigation]);

  useEffect(() => {
    const parts = parseTimeParts(pendingTime);
    setHourInput(String(parts.hour));
    setMinuteInput(String(parts.minute).padStart(2, '0'));
  }, [pendingTime]);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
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
    setEmailError(null);
    setEmailSuggestion(null);
    setActiveView('account');
  };

  const openChangePassword = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setShowPasswords(false);
    setPasswordError(null);
    setActiveView('password');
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

  const saveNotifications = async () => {
    setNotificationPrefs(pendingNotifications);
    await syncDailyBriefNotification({
      enabled: dailyBriefEnabled,
      time: dailyBriefTime,
      alertsEnabled: pendingNotifications.dailyBriefAlerts,
    });
    showToast(`Notifications saved: ${summarizeNotifications(pendingNotifications)}`);
    leavePreferences();
  };

  const saveDailyBrief = async () => {
    setDailyBrief(pendingBriefEnabled, pendingTime);
    const result = await syncDailyBriefNotification({
      enabled: pendingBriefEnabled,
      time: pendingTime,
      alertsEnabled: notificationPrefs.dailyBriefAlerts,
    });
    if (result.permissionDenied) {
      showToast('Daily Brief saved, but notification permission was denied');
    } else {
      showToast(
        pendingBriefEnabled
          ? `Daily Brief delivery time saved: ${pendingTime}`
          : 'Daily Brief turned off',
      );
    }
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

  const stepHour = (delta: number) => {
    const parts = parseTimeParts(pendingTime);
    const nextHour = ((parts.hour - 1 + delta + 12) % 12) + 1;
    setPendingTime(formatTimeParts(nextHour, parts.minute, parts.period));
  };

  const stepMinute = (delta: number) => {
    const parts = parseTimeParts(pendingTime);
    const nextMinute = (parts.minute + delta + 60) % 60;
    setPendingTime(formatTimeParts(parts.hour, nextMinute, parts.period));
  };

  const setPeriod = (period: TimePeriod) => {
    const parts = parseTimeParts(pendingTime);
    setPendingTime(formatTimeParts(parts.hour, parts.minute, period));
  };

  const commitHourInput = () => {
    const parts = parseTimeParts(pendingTime);
    const parsed = Number.parseInt(hourInput, 10);
    const clamped = Number.isNaN(parsed) ? parts.hour : Math.max(1, Math.min(12, parsed));
    setPendingTime(formatTimeParts(clamped, parts.minute, parts.period));
    setHourInput(String(clamped));
  };

  const commitMinuteInput = () => {
    const parts = parseTimeParts(pendingTime);
    const parsed = Number.parseInt(minuteInput, 10);
    const clamped = Number.isNaN(parsed) ? parts.minute : Math.max(0, Math.min(59, parsed));
    setPendingTime(formatTimeParts(parts.hour, clamped, parts.period));
    setMinuteInput(String(clamped).padStart(2, '0'));
  };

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

  const validateAccountEmail = () => {
    const email = gmailInput.trim();
    const result = checkEmail(email);
    let error = result.error;
    if (!error && email.toLowerCase() !== userProfile.gmail.toLowerCase() && accountExists(email)) {
      error = 'Another account already uses this email.';
    }
    setEmailError(error);
    setEmailSuggestion(result.suggestion);
    return !error;
  };

  const handleSaveAccount = () => {
    if (!validateAccountEmail()) return;
    updateUserProfile({
      name: nameInput.trim() || 'Educator',
      university: universityInput.trim(),
      gmail: gmailInput.trim(),
    });
    showToast('Account details saved');
    setActiveView('main');
  };

  const handleChangePassword = () => {
    if (!currentPassword) {
      setPasswordError('Enter your current password.');
      return;
    }
    if (!isStrongPassword(newPassword)) {
      setPasswordError('Choose a new password that meets every requirement below.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError("The new passwords don't match.");
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('Choose a password that is different from your current one.');
      return;
    }
    if (!changePassword(currentPassword, newPassword)) {
      setPasswordError('Your current password is incorrect.');
      return;
    }
    showToast('Password updated');
    setActiveView('account');
  };

  const confirmSignOut = () => {
    setShowSignOutModal(false);
    signOut();
    setActiveView('main');
    router.replace('/auth');
  };

  let body: ReactNode;

  /* --- Account Subscreen --- */
  if (activeView === 'password') {
    /* --- Change Password Subscreen --- */
    body = (
      <>
        <SubHeader
          title="Change password"
          backLabel="Account"
          onBack={() => setActiveView('account')}
        />

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <ThemedText type="body" color="muted">
            Enter your current password, then choose a new one for signing in to CourseFlow.
          </ThemedText>

          <View style={styles.formSection}>
            <PasswordField
              label="Current password"
              value={currentPassword}
              onChangeText={(text) => {
                setCurrentPassword(text);
                setPasswordError(null);
              }}
              placeholder="Enter your current password"
              visible={showPasswords}
              onToggleVisible={() => setShowPasswords((prev) => !prev)}
            />
            <PasswordField
              label="New password"
              value={newPassword}
              onChangeText={(text) => {
                setNewPassword(text);
                setPasswordError(null);
              }}
              placeholder="Create a new password"
              visible={showPasswords}
              onToggleVisible={() => setShowPasswords((prev) => !prev)}
            />
            <PasswordField
              label="Confirm new password"
              value={confirmNewPassword}
              onChangeText={(text) => {
                setConfirmNewPassword(text);
                setPasswordError(null);
              }}
              placeholder="Re-enter your new password"
              visible={showPasswords}
              onToggleVisible={() => setShowPasswords((prev) => !prev)}
            />
            <PasswordRequirements password={newPassword} confirmPassword={confirmNewPassword} />
          </View>

          {passwordError ? (
            <ThemedText type="caption" style={styles.errorText} accessibilityRole="alert">
              {passwordError}
            </ThemedText>
          ) : null}

          <View style={styles.preferenceActions}>
            <Pressable
              onPress={handleChangePassword}
              style={({ pressed }) => [styles.saveBtn, pressed && styles.saveBtnPressed]}
              accessibilityRole="button"
            >
              <ThemedText type="label" style={{ color: Colors.white }}>
                Update password
              </ThemedText>
            </Pressable>
            <Pressable
              onPress={() => setActiveView('account')}
              style={({ pressed }) => [styles.cancelBtn, pressed && styles.rowPressed]}
              accessibilityRole="button"
            >
              <ThemedText type="label" color="muted">
                Cancel
              </ThemedText>
            </Pressable>
          </View>
        </ScrollView>
      </>
    );
  } else if (activeView === 'account') {
    /* --- Account Subscreen --- */
    const isAccountDirty =
      nameInput.trim() !== userProfile.name ||
      universityInput.trim() !== userProfile.university ||
      gmailInput.trim() !== userProfile.gmail;

    body = (
      <>
        <SubHeader title="Account" onBack={() => setActiveView('main')} />

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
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
              <ThemedText type="label">Email</ThemedText>
              <TextInput
                value={gmailInput}
                onChangeText={(text) => {
                  setGmailInput(text);
                  if (emailError) {
                    setEmailError(null);
                    setEmailSuggestion(null);
                  }
                }}
                onBlur={() => {
                  if (gmailInput.trim()) validateAccountEmail();
                }}
                placeholder="you@university.edu"
                placeholderTextColor={Colors.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.textInput, !!emailError && styles.inputError]}
                accessibilityLabel="Email"
              />
              {emailError ? (
                <View style={styles.emailFeedback}>
                  <ThemedText type="caption" style={styles.errorText}>
                    {emailError}
                    {emailSuggestion ? ` Did you mean ${emailSuggestion}?` : ''}
                  </ThemedText>
                  {emailSuggestion ? (
                    <Pressable
                      onPress={() => {
                        setGmailInput(emailSuggestion);
                        setEmailError(null);
                        setEmailSuggestion(null);
                      }}
                      style={styles.suggestionBtn}
                      accessibilityRole="button"
                      accessibilityLabel={`Use ${emailSuggestion}`}
                    >
                      <ThemedText type="caption" style={styles.suggestionText}>
                        Use suggestion
                      </ThemedText>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>
          </View>

          <Pressable
            onPress={handleSaveAccount}
            disabled={!isAccountDirty}
            style={({ pressed }) => [
              styles.saveBtn,
              !isAccountDirty && styles.saveBtnDisabled,
              pressed && styles.saveBtnPressed,
            ]}
            accessibilityRole="button"
            accessibilityState={{ disabled: !isAccountDirty }}
          >
            <ThemedText type="label" style={{ color: Colors.white }}>
              Save changes
            </ThemedText>
          </Pressable>

          {/* --- Security --- */}
          <View style={styles.section}>
            <ThemedText type="caption" color="muted" style={styles.sectionLabel}>
              SECURITY
            </ThemedText>
            <View style={styles.card}>
              <SettingsRow
                icon="lock"
                label="Change password"
                description="Update the password you use to sign in"
                isLast
                onPress={openChangePassword}
              />
            </View>
          </View>

          {/* --- Sign Out --- */}
          <View style={styles.signOutSection}>
            <TouchableOpacity
              style={styles.signOutBtn}
              activeOpacity={0.7}
              onPress={() => setShowSignOutModal(true)}
              accessibilityRole="button"
            >
              <Feather name="log-out" size={16} color={ERROR_COLOR} />
              <ThemedText type="label" style={styles.signOutText}>
                Sign out
              </ThemedText>
            </TouchableOpacity>
            <ThemedText type="caption" color="muted" style={styles.footerText}>
              You&apos;ll need your email and password to sign back in.
            </ThemedText>
          </View>
        </ScrollView>
      </>
    );
  } else if (activeView === 'dailyBrief') {
    /* --- Daily Brief Subscreen --- */
    const timeParts = parseTimeParts(pendingTime);
    const savedSummary = dailyBriefEnabled ? `On at ${dailyBriefTime}` : 'Off';

    body = (
      <>
        <SubHeader
          title="Daily Brief"
          onBack={handleBack}
          info={
            <>
              <ThemedText type="body" color="muted">
                The Daily Brief is one digest of new readings for your courses, sent once a day at
                the time you choose.
              </ThemedText>
              <TooltipPoint label="What's included">
                New readings that match your courses and your Content interests.
              </TooltipPoint>
              <TooltipPoint label="When it arrives">
                Pick any exact time (hour, minute, and AM/PM), then tap Save preferences.
              </TooltipPoint>
            </>
          }
        />

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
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
                ? 'Pick any exact hour, minute, and AM/PM for your Daily Brief.'
                : 'Turn on the Daily Brief to choose a delivery time.'}
            </ThemedText>

            <View style={styles.exactPickerCard}>
              {/* --- Hour --- */}
              <View style={styles.timeColumn}>
                <Pressable
                  onPress={() => stepHour(1)}
                  style={({ pressed }) => [styles.stepperBtn, pressed && styles.rowPressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Increase hour"
                >
                  <Feather name="chevron-up" size={20} color={Colors.primary} />
                </Pressable>
                <TextInput
                  style={styles.timeUnitInput}
                  value={hourInput}
                  onChangeText={(text) => {
                    const digits = text.replace(/\D/g, '').slice(0, 2);
                    setHourInput(digits);
                    const parsed = Number.parseInt(digits, 10);
                    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 12) {
                      setPendingTime(formatTimeParts(parsed, timeParts.minute, timeParts.period));
                    }
                  }}
                  onBlur={commitHourInput}
                  keyboardType="number-pad"
                  maxLength={2}
                  selectTextOnFocus
                  accessibilityLabel="Hour"
                />
                <Pressable
                  onPress={() => stepHour(-1)}
                  style={({ pressed }) => [styles.stepperBtn, pressed && styles.rowPressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease hour"
                >
                  <Feather name="chevron-down" size={20} color={Colors.primary} />
                </Pressable>
              </View>

              <ThemedText type="display" style={styles.timeColon}>
                :
              </ThemedText>

              {/* --- Minute --- */}
              <View style={styles.timeColumn}>
                <Pressable
                  onPress={() => stepMinute(1)}
                  style={({ pressed }) => [styles.stepperBtn, pressed && styles.rowPressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Increase minute"
                >
                  <Feather name="chevron-up" size={20} color={Colors.primary} />
                </Pressable>
                <TextInput
                  style={styles.timeUnitInput}
                  value={minuteInput}
                  onChangeText={(text) => {
                    const digits = text.replace(/\D/g, '').slice(0, 2);
                    setMinuteInput(digits);
                    const parsed = Number.parseInt(digits, 10);
                    if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 59) {
                      setPendingTime(formatTimeParts(timeParts.hour, parsed, timeParts.period));
                    }
                  }}
                  onBlur={commitMinuteInput}
                  keyboardType="number-pad"
                  maxLength={2}
                  selectTextOnFocus
                  accessibilityLabel="Minute"
                />
                <Pressable
                  onPress={() => stepMinute(-1)}
                  style={({ pressed }) => [styles.stepperBtn, pressed && styles.rowPressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease minute"
                >
                  <Feather name="chevron-down" size={20} color={Colors.primary} />
                </Pressable>
              </View>

              {/* --- AM / PM --- */}
              <View style={styles.periodColumn}>
                {(['AM', 'PM'] as const).map((period) => {
                  const active = timeParts.period === period;
                  return (
                    <Pressable
                      key={period}
                      onPress={() => setPeriod(period)}
                      style={({ pressed }) => [
                        styles.periodBtn,
                        active && styles.periodBtnActive,
                        pressed && styles.rowPressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={period}
                      accessibilityState={{ selected: active }}
                    >
                      <ThemedText
                        type="label"
                        style={active ? styles.periodTextActive : styles.periodText}
                      >
                        {period}
                      </ThemedText>
                    </Pressable>
                  );
                })}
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
        <SubHeader
          title="Content interests"
          onBack={handleBack}
          info={
            <>
              <ThemedText type="body" color="muted">
                Content interests are the topics CourseFlow uses to pick readings for your feed and
                Daily Brief.
              </ThemedText>
              <TooltipPoint label="Turn a topic off">
                You&apos;ll see fewer readings about it. Your saved readings and course folders
                aren&apos;t affected.
              </TooltipPoint>
              <TooltipPoint label="Add your own">
                Type a topic, like Computer Vision, and tap Add. Remove custom topics with the
                trash icon.
              </TooltipPoint>
            </>
          }
        />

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
        <SubHeader
          title="Notifications"
          onBack={handleBack}
          info={
            <>
              <TooltipPoint label="Daily Brief alerts">
                Tells you when your Daily Brief is ready and reminds you about saved readings.
              </TooltipPoint>
              <TooltipPoint label="New course reads">
                Tells you when new readings are suggested for the courses you teach.
              </TooltipPoint>
              <ThemedText type="caption" color="muted">
                Turning a type off also hides it from the bell in the top bar.
              </ThemedText>
            </>
          }
        />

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
        <View style={styles.titleRow}>
          <ThemedText type="title">Settings</ThemedText>
          <HelpButton
            onPress={() => setHelpVisible(true)}
            pulse={helpPulsePending}
            onPulsed={markHelpPulsed}
          />
        </View>

        {/* --- Profile Card --- */}
        <View style={styles.profileCard}>
          <View style={styles.profileTopRow}>
            <ThemedText type="display" style={styles.initials}>
              {initials}
            </ThemedText>
            <Pressable
              onPress={openAccount}
              hitSlop={6}
              style={({ pressed }) => [styles.editBtn, pressed && styles.profileCardPressed]}
              accessibilityRole="button"
              accessibilityLabel="Edit profile"
            >
              <Feather name="edit-2" size={14} color={Colors.primary} />
              <ThemedText type="label" style={{ color: Colors.primary }}>
                Edit
              </ThemedText>
            </Pressable>
          </View>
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
        </View>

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

        {/* --- Account --- */}
        <View style={styles.section}>
          <ThemedText type="caption" color="muted" style={styles.sectionLabel}>
            ACCOUNT
          </ThemedText>
          <View style={styles.card}>
            <SettingsRow
              icon="user"
              label="Account"
              description="Profile details, password, and sign out"
              isLast
              onPress={openAccount}
            />
          </View>
        </View>

        {/* --- Help --- */}
        <View style={styles.section}>
          <ThemedText type="caption" color="muted" style={styles.sectionLabel}>
            HELP
          </ThemedText>
          <View style={styles.card}>
            <SettingsRow
              icon="help-circle"
              label="Help & Quick Guide"
              description="Searching, saving, and customizing your feed"
              isLast
              onPress={() => setHelpVisible(true)}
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

      <HelpModal visible={helpVisible} onClose={() => setHelpVisible(false)} />

      {/* --- Sign Out Confirmation --- */}
      <Modal
        visible={showSignOutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSignOutModal(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowSignOutModal(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <ThemedText type="caption" color="muted">
              SIGN OUT
            </ThemedText>
            <ThemedText type="title">Are you sure you want to sign out?</ThemedText>
            <ThemedText type="body" color="muted" style={styles.confirmDescription}>
              You&apos;ll need your email and password to sign back in to {userProfile.gmail}.
            </ThemedText>

            <View style={styles.modalActions}>
              <Pressable
                style={({ pressed }) => [styles.signOutConfirmBtn, pressed && styles.saveBtnPressed]}
                onPress={confirmSignOut}
                accessibilityRole="button"
              >
                <ThemedText type="label" style={{ color: Colors.white }}>
                  Sign out
                </ThemedText>
              </Pressable>

              <Pressable
                style={({ pressed }) => [styles.cancelBtn, pressed && styles.rowPressed]}
                onPress={() => setShowSignOutModal(false)}
                accessibilityRole="button"
              >
                <ThemedText type="label" color="muted">
                  Stay signed in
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
  subHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  helpWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpHalo: {
    ...StyleSheet.absoluteFill,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
  },
  helpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    minHeight: Layout.touchTarget - 4,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    backgroundColor: Colors.tint,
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
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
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
    color: ERROR_COLOR,
  },
  inputError: {
    borderColor: ERROR_COLOR,
  },
  emailFeedback: {
    gap: Spacing.xs,
  },
  suggestionBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  suggestionText: {
    color: Colors.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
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
  exactPickerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    marginTop: Spacing.sm,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  timeColumn: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  timeUnitInput: {
    width: 64,
    height: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.bg,
    textAlign: 'center',
    fontFamily: 'Inter_600SemiBold',
    fontSize: 22,
    color: Colors.ink,
  },
  timeColon: {
    color: Colors.ink,
    marginBottom: 2,
  },
  periodColumn: {
    marginLeft: Spacing.sm,
    gap: Spacing.sm,
  },
  periodBtn: {
    width: 56,
    height: Layout.touchTarget,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  periodText: {
    color: Colors.ink,
  },
  periodTextActive: {
    color: Colors.white,
  },
  stepperBtn: {
    width: 64,
    height: 36,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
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
  secondaryActionBtn: {
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: Radius.md,
  },
  signOutSection: {
    gap: Spacing.sm,
    marginTop: Spacing.xl,
    paddingTop: Spacing.xl,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  signOutBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: ERROR_COLOR,
    backgroundColor: Colors.white,
    paddingVertical: 14,
    alignItems: 'center',
  },
  signOutText: {
    color: ERROR_COLOR,
  },
  signOutConfirmBtn: {
    backgroundColor: ERROR_COLOR,
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: 'center',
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
