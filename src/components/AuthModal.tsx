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
