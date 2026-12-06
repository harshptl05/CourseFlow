import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';

import { ThemedText } from '@/components/themed-text';
import { Colors, Layout, Radius, Spacing } from '@/constants/theme';
import { checkEmail, isStrongPassword, PASSWORD_RULES, useCourseFlowDB } from '@/db/store';

type AuthMode = 'signIn' | 'createAccount' | 'forgotPassword';

const ERROR_COLOR = '#C0392B';

export function PasswordField({
  label,
  value,
  onChangeText,
  placeholder,
  visible,
  onToggleVisible,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  visible: boolean;
  onToggleVisible: () => void;
}) {
  return (
    <View style={styles.fieldGroup}>
      <ThemedText type="label">{label}</ThemedText>
      <View style={styles.passwordWrapper}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={Colors.muted}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.passwordInput}
          accessibilityLabel={label}
        />
        <TouchableOpacity
          onPress={onToggleVisible}
          style={styles.eyeBtn}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Hide password' : 'Show password'}
        >
          <Feather name={visible ? 'eye-off' : 'eye'} size={18} color={Colors.muted} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export function PasswordRequirements({ password, confirmPassword }: { password: string; confirmPassword: string }) {
  const showMatch = confirmPassword.length > 0;
  const matches = password === confirmPassword;

  return (
    <View style={styles.requirements}>
      <ThemedText type="caption" color="muted">
        Your password needs:
      </ThemedText>
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(password);
        return (
          <View key={rule.label} style={styles.requirementRow}>
            <Feather
              name={met ? 'check-circle' : 'circle'}
              size={14}
              color={met ? Colors.primary : Colors.muted}
            />
            <ThemedText type="caption" style={{ color: met ? Colors.primary : Colors.muted }}>
              {rule.label}
            </ThemedText>
          </View>
        );
      })}
      {showMatch ? (
        <View style={styles.requirementRow}>
          <Feather
            name={matches ? 'check-circle' : 'x-circle'}
            size={14}
            color={matches ? Colors.primary : ERROR_COLOR}
          />
          <ThemedText type="caption" style={{ color: matches ? Colors.primary : ERROR_COLOR }}>
            {matches ? 'Passwords match' : "Passwords don't match yet"}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}

export default function AuthScreen() {
  const router = useRouter();
  const { signIn, createAccount, accountExists, resetPassword } = useCourseFlowDB();

  const [mode, setMode] = useState<AuthMode>('signIn');
  const [name, setName] = useState('');
  const [university, setUniversity] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSuggestion, setEmailSuggestion] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');
  // Set once the account is found in the forgot-password flow
  const [resetEmail, setResetEmail] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setPassword('');
    setConfirmPassword('');
    setErrorMessage('');
    setNoticeMessage('');
    setEmailError(null);
    setEmailSuggestion(null);
    setResetEmail(null);
  };

  const validateEmail = () => {
    // Accounts created before validation existed may not pass the format check
    if (mode !== 'createAccount' && accountExists(email)) {
      setEmailError(null);
      setEmailSuggestion(null);
      return true;
    }
    const result = checkEmail(email);
    setEmailError(result.error);
    setEmailSuggestion(result.suggestion);
    return !result.error;
  };

  const applySuggestion = () => {
    if (!emailSuggestion) return;
    setEmail(emailSuggestion);
    setEmailError(null);
    setEmailSuggestion(null);
  };

  const handleSubmit = () => {
    setErrorMessage('');
    setNoticeMessage('');

    if (mode === 'forgotPassword') {
      if (!resetEmail) {
        if (!validateEmail()) return;
        if (!accountExists(email)) {
          setErrorMessage('No account uses this email. Check the spelling or create an account.');
          return;
        }
        setResetEmail(email.trim());
        return;
      }

      if (!isStrongPassword(password)) {
        setErrorMessage('Choose a password that meets every requirement below.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage("The passwords don't match.");
        return;
      }
      resetPassword(resetEmail, password);
      switchMode('signIn');
      setEmail(resetEmail);
      setNoticeMessage('Password updated. Sign in with your new password.');
      return;
    }

    if (mode === 'createAccount' && !name.trim()) {
      setErrorMessage('Enter your full name.');
      return;
    }
    if (!validateEmail()) return;
    if (!password) {
      setErrorMessage('Enter your password.');
      return;
    }

    if (mode === 'signIn') {
      if (!signIn(email, password)) {
        setErrorMessage("That email and password don't match. Try again or reset your password.");
        return;
      }
    } else {
      if (!isStrongPassword(password)) {
        setErrorMessage('Choose a password that meets every requirement below.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage("The passwords don't match.");
        return;
      }
      if (!createAccount({ name, university, gmail: email, password })) {
        setErrorMessage('An account with this email already exists. Sign in instead.');
        return;
      }
    }

    router.replace('/');
  };

  const heroTitle = {
    signIn: 'Welcome back to\nyour teaching workspace.',
    createAccount: 'Create your\nteaching workspace.',
    forgotPassword: 'Reset your\npassword.',
  }[mode];

  const heroSubtitle =
    mode === 'forgotPassword'
      ? resetEmail
        ? `Choose a new password for ${resetEmail}.`
        : 'Enter the email you signed up with and we’ll help you set a new password.'
      : 'Find current research and news for the courses you teach, and add the best readings to your course materials.';

  const submitLabel = {
    signIn: 'Sign in to CourseFlow',
    createAccount: 'Create account & continue',
    forgotPassword: resetEmail ? 'Update password' : 'Continue',
  }[mode];

  const showEmailField = mode !== 'forgotPassword' || !resetEmail;
  const showPasswordField = mode !== 'forgotPassword' || !!resetEmail;
  const needsNewPassword = mode === 'createAccount' || (mode === 'forgotPassword' && !!resetEmail);

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* --- Brand Header --- */}
        <View style={styles.brandSection}>
          <ThemedText type="caption" color="muted" style={styles.brandBadge}>
            COURSEFLOW · FOR INSTRUCTORS
          </ThemedText>
          <ThemedText type="display" style={styles.heroTitle}>
            {heroTitle}
          </ThemedText>
          <ThemedText type="body" color="muted">
            {heroSubtitle}
          </ThemedText>
        </View>

        {mode === 'forgotPassword' ? (
          <TouchableOpacity
            style={styles.backLink}
            activeOpacity={0.7}
            onPress={() => switchMode('signIn')}
            accessibilityRole="button"
          >
            <Feather name="chevron-left" size={18} color={Colors.primary} />
            <ThemedText type="label" style={{ color: Colors.primary }}>
              Back to sign in
            </ThemedText>
          </TouchableOpacity>
        ) : (
          /* --- Mode Switcher Tabs (Sign In / Create Account) --- */
          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tabBtn, mode === 'signIn' && styles.tabBtnActive]}
              activeOpacity={0.8}
              onPress={() => switchMode('signIn')}
              accessibilityRole="button"
              accessibilityState={{ selected: mode === 'signIn' }}
            >
              <ThemedText
                type="label"
                color={mode === 'signIn' ? undefined : 'muted'}
                style={mode === 'signIn' ? { color: Colors.primary } : undefined}
              >
                Sign in
              </ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabBtn, mode === 'createAccount' && styles.tabBtnActive]}
              activeOpacity={0.8}
              onPress={() => switchMode('createAccount')}
              accessibilityRole="button"
              accessibilityState={{ selected: mode === 'createAccount' }}
            >
              <ThemedText
                type="label"
                color={mode === 'createAccount' ? undefined : 'muted'}
                style={mode === 'createAccount' ? { color: Colors.primary } : undefined}
              >
                Create account
              </ThemedText>
            </TouchableOpacity>
          </View>
        )}

        {/* --- Form Card --- */}
        <View style={styles.formCard}>
          {noticeMessage ? (
            <View style={styles.notice} accessibilityRole="alert">
              <Feather name="check-circle" size={16} color={Colors.primary} />
              <ThemedText type="caption" style={styles.noticeText}>
                {noticeMessage}
              </ThemedText>
            </View>
          ) : null}

          {mode === 'createAccount' && (
            <>
              <View style={styles.fieldGroup}>
                <ThemedText type="label">Full name</ThemedText>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Enter your full name"
                  placeholderTextColor={Colors.muted}
                  style={styles.textInput}
                />
              </View>

              <View style={styles.fieldGroup}>
                <ThemedText type="label">University</ThemedText>
                <TextInput
                  value={university}
                  onChangeText={setUniversity}
                  placeholder="Enter your university"
                  placeholderTextColor={Colors.muted}
                  style={styles.textInput}
                />
              </View>
            </>
          )}

          {showEmailField ? (
            <View style={styles.fieldGroup}>
              <ThemedText type="label">Email</ThemedText>
              <TextInput
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  setErrorMessage('');
                  if (emailError) {
                    setEmailError(null);
                    setEmailSuggestion(null);
                  }
                }}
                onBlur={() => {
                  if (email.trim()) validateEmail();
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
                    <TouchableOpacity
                      onPress={applySuggestion}
                      activeOpacity={0.7}
                      style={styles.suggestionBtn}
                      accessibilityRole="button"
                      accessibilityLabel={`Use ${emailSuggestion}`}
                    >
                      <ThemedText type="caption" style={styles.suggestionText}>
                        Use suggestion
                      </ThemedText>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}

          {showPasswordField ? (
            <PasswordField
              label={needsNewPassword && mode === 'forgotPassword' ? 'New password' : 'Password'}
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                setErrorMessage('');
              }}
              placeholder={needsNewPassword ? 'Create a password' : 'Enter password'}
              visible={showPassword}
              onToggleVisible={() => setShowPassword((prev) => !prev)}
            />
          ) : null}

          {mode === 'signIn' ? (
            <TouchableOpacity
              style={styles.forgotLink}
              activeOpacity={0.7}
              onPress={() => {
                const typedEmail = email;
                switchMode('forgotPassword');
                setEmail(typedEmail);
              }}
              accessibilityRole="button"
            >
              <ThemedText type="caption" style={styles.suggestionText}>
                Forgot password?
              </ThemedText>
            </TouchableOpacity>
          ) : null}

          {needsNewPassword ? (
            <>
              <PasswordField
                label="Confirm password"
                value={confirmPassword}
                onChangeText={(text) => {
                  setConfirmPassword(text);
                  setErrorMessage('');
                }}
                placeholder="Re-enter your password"
                visible={showPassword}
                onToggleVisible={() => setShowPassword((prev) => !prev)}
              />
              <PasswordRequirements password={password} confirmPassword={confirmPassword} />
            </>
          ) : null}

          {errorMessage ? (
            <ThemedText type="caption" style={styles.errorText} accessibilityRole="alert">
              {errorMessage}
            </ThemedText>
          ) : null}

          <TouchableOpacity
            style={styles.submitBtn}
            activeOpacity={0.85}
            onPress={handleSubmit}
            accessibilityRole="button"
          >
            <ThemedText type="label" style={{ color: Colors.white }}>
              {submitLabel}
            </ThemedText>
            <Feather name="arrow-right" size={16} color={Colors.white} />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  content: {
    paddingHorizontal: Layout.gutter,
    paddingTop: 72,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.xl,
  },
  brandSection: {
    gap: Spacing.sm,
  },
  brandBadge: {
    letterSpacing: 0.8,
  },
  heroTitle: {
    marginTop: 4,
  },
  tabRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: Radius.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tabBtnActive: {
    backgroundColor: Colors.tint,
    borderColor: Colors.tint,
  },
  backLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 2,
    minHeight: Layout.touchTarget,
    marginLeft: -4,
  },
  formCard: {
    backgroundColor: Colors.cream,
    borderRadius: Radius.md,
    padding: Spacing.lg,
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
  forgotLink: {
    alignSelf: 'flex-end',
    marginTop: -Spacing.sm,
    paddingVertical: 4,
  },
  passwordWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
    fontSize: 15,
    color: Colors.ink,
  },
  eyeBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
  },
  requirements: {
    gap: 6,
    marginTop: -Spacing.xs,
  },
  requirementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.tint,
  },
  noticeText: {
    color: Colors.ink,
    flexShrink: 1,
  },
  errorText: {
    color: ERROR_COLOR,
  },
  submitBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
});
