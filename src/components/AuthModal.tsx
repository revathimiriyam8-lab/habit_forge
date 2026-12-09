import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, Mail, User, X } from 'lucide-react';
import { useHabitForge } from '../context/HabitForgeContext.tsx';

export const AuthModal: React.FC = () => {
  const {
    authModalOpen,
    authModalReason,
    hasLocalAccounts,
    closeAuthModal,
    loginAccount,
    registerAccount,
  } = useHabitForge();

  const [mode, setMode] = useState<'login' | 'register'>(hasLocalAccounts ? 'login' : 'register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (authModalOpen) {
      setMode(hasLocalAccounts ? 'login' : 'register');
      setErrorMessage(null);
      setPassword('');
      setConfirmPassword('');
    }
  }, [authModalOpen, hasLocalAccounts]);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalOpen, closeAuthModal]);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    if (mode === 'register') {
      const trimmedName = name.trim();
      if (!trimmedName) {
        setErrorMessage('Please enter your name.');
        return;
      }
      if (password.length < 8) {
        setErrorMessage('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      const res = await registerAccount(trimmedName, trimmedEmail, password);
      setSubmitting(false);
      if (!res.ok) {
        setErrorMessage(res.error || 'Could not create your local account.');
      }
      return;
    }

    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }
    setSubmitting(true);
    const res = await loginAccount(trimmedEmail, password);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMessage(res.error || 'Invalid email or password.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#302B34]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={closeAuthModal}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#231E2A] border border-[#493B54]/18 dark:border-[#BCA9DC]/20 rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 bg-[#FFF9F0] dark:bg-[#1C1821] border-b border-[#493B54]/12 dark:border-[#BCA9DC]/14 flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-[#493B54]/70 dark:text-[#BCA9DC]/80">
              HabitForge Local Account
            </div>
            <h2
              id="auth-modal-title"
              className="mt-1 font-display text-xl font-bold text-[#302B34] dark:text-[#FFF9F0]"
            >
              {mode === 'login' ? 'Sign in to continue' : 'Create your local account'}
            </h2>
            <p className="mt-1 text-xs text-[#302B34]/75 dark:text-[#E9E1F5]/75">
              {authModalReason ||
                'Sign in to access your habits, routines, goals, and local JSON workspace.'}
            </p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            className="p-1.5 rounded-lg text-[#493B54]/70 dark:text-[#BCA9DC]/75 hover:bg-[#E9E1F5]/60 dark:hover:bg-[#302B34] transition-colors"
            aria-label="Close sign in dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 border-b border-[#493B54]/12 dark:border-[#BCA9DC]/14 bg-[#FFF9F0]/60 dark:bg-[#1E1924]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMessage(null);
            }}
            className={`py-3 text-xs font-semibold transition-colors border-b-2 ${
              mode === 'login'
                ? 'border-[#493B54] dark:border-[#BCA9DC] text-[#302B34] dark:text-[#FFF9F0] bg-white dark:bg-[#231E2A]'
                : 'border-transparent text-[#493B54]/65 dark:text-[#BCA9DC]/65 hover:text-[#302B34] dark:hover:text-[#FFF9F0]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMessage(null);
            }}
            className={`py-3 text-xs font-semibold transition-colors border-b-2 ${
              mode === 'register'
                ? 'border-[#493B54] dark:border-[#BCA9DC] text-[#302B34] dark:text-[#FFF9F0] bg-white dark:bg-[#231E2A]'
                : 'border-transparent text-[#493B54]/65 dark:text-[#BCA9DC]/65 hover:text-[#302B34] dark:hover:text-[#FFF9F0]'
            }`}
          >
            Create Account
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {!hasLocalAccounts && mode === 'register' && (
            <div className="px-3.5 py-2.5 rounded-lg bg-[#E9E1F5]/65 dark:bg-[#31283D] text-xs text-[#493B54] dark:text-[#E9E1F5]">
              First-time setup: create a local password-protected profile saved securely on your machine.
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-lg bg-[#F3DCE8] dark:bg-[#3F2636] text-xs font-medium text-[#493B54] dark:text-[#FFF9F0] border border-[#493B54]/15 dark:border-[#F3DCE8]/20"
            >
              {errorMessage}
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-name"
                className="block text-xs font-medium text-[#493B54] dark:text-[#E9E1F5] mb-1.5"
              >
                Your Name
              </label>
              <div className="relative">
                <User className="h-4 w-4 text-[#493B54]/50 dark:text-[#BCA9DC]/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg text-sm bg-[#FFF9F0]/60 dark:bg-[#1C1821] border border-[#493B54]/20 dark:border-[#BCA9DC]/25 text-[#302B34] dark:text-[#FFF9F0] placeholder:text-[#493B54]/45 focus:outline-none focus:ring-2 focus:ring-[#493B54] dark:focus:ring-[#BCA9DC]"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-medium text-[#493B54] dark:text-[#E9E1F5] mb-1.5"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-[#493B54]/50 dark:text-[#BCA9DC]/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-9 pr-3 py-2.5 rounded-lg text-sm bg-[#FFF9F0]/60 dark:bg-[#1C1821] border border-[#493B54]/20 dark:border-[#BCA9DC]/25 text-[#302B34] dark:text-[#FFF9F0] placeholder:text-[#493B54]/45 focus:outline-none focus:ring-2 focus:ring-[#493B54] dark:focus:ring-[#BCA9DC]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-medium text-[#493B54] dark:text-[#E9E1F5] mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="h-4 w-4 text-[#493B54]/50 dark:text-[#BCA9DC]/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'}
                className="w-full pl-9 pr-10 py-2.5 rounded-lg text-sm bg-[#FFF9F0]/60 dark:bg-[#1C1821] border border-[#493B54]/20 dark:border-[#BCA9DC]/25 text-[#302B34] dark:text-[#FFF9F0] placeholder:text-[#493B54]/45 focus:outline-none focus:ring-2 focus:ring-[#493B54] dark:focus:ring-[#BCA9DC]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#493B54]/60 dark:text-[#BCA9DC]/70 hover:text-[#302B34] dark:hover:text-[#FFF9F0]"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-confirm-password"
                className="block text-xs font-medium text-[#493B54] dark:text-[#E9E1F5] mb-1.5"
              >
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-[#493B54]/50 dark:text-[#BCA9DC]/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg text-sm bg-[#FFF9F0]/60 dark:bg-[#1C1821] border border-[#493B54]/20 dark:border-[#BCA9DC]/25 text-[#302B34] dark:text-[#FFF9F0] placeholder:text-[#493B54]/45 focus:outline-none focus:ring-2 focus:ring-[#493B54] dark:focus:ring-[#BCA9DC]"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-lg text-sm font-medium bg-[#493B54] text-[#FFF9F0] hover:bg-[#302B34] dark:bg-[#BCA9DC] dark:text-[#1C1821] dark:hover:bg-[#E9E1F5] disabled:opacity-60 transition-colors"
          >
            {submitting
              ? mode === 'login'
                ? 'Signing in...'
                : 'Creating account...'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Local Account & Continue'}
          </button>

          <p className="text-[11px] text-center text-[#493B54]/65 dark:text-[#BCA9DC]/70 pt-1">
            Stored locally in <span className="font-mono">HabitForgeData/accounts.json</span> with salted password hashing. Zero external database.
          </p>
        </form>
      </div>
    </div>
  );
};
