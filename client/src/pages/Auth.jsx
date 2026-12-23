import { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  ArrowRight,
  Sun,
  Moon,
  MailCheck,
  RotateCw,
  ArrowLeft,
} from 'lucide-react';
import API, { getApiErrorMessage } from '../api';

export default function Auth({ onAuthSuccess, theme, onToggleTheme }) {
  // 'login' | 'register' | 'otp' | 'forgot' | 'reset'
  const [mode, setMode] = useState('login');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [needsVerifyEmail, setNeedsVerifyEmail] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [form, setForm] = useState({
    name: '',
    collegeEmail: '',
    password: '',
    newPassword: '',
    confirmPassword: '',
    phone: '',
    course: '',
    year: '',
    section: '',
    otp: '',
  });

  // Gently wake up sleeping Render free-tier backend while user types
  useEffect(() => {
    API.get('/health', { timeout: 60000 }).catch(() => {});
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'otp') {
      const digits = value.replace(/\D/g, '').slice(0, 6);
      setForm((prev) => ({ ...prev, otp: digits }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const switchMode = (nextMode) => {
    setError('');
    setInfo('');
    setNeedsVerifyEmail('');
    setShowPassword(false);
    setMode(nextMode);
  };

  const handleResend = async (emailOverride, isReset = false) => {
    const email = (emailOverride || form.collegeEmail).trim().toLowerCase();
    if (!email) return;
    setError('');
    setInfo('');
    setResending(true);
    try {
      const endpoint = isReset ? '/auth/forgot-password' : '/auth/resend-otp';
      const { data } = await API.post(endpoint, { collegeEmail: email });
      setInfo(data.message || 'New code sent!');
      setCooldown(30);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not resend code'));
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setNeedsVerifyEmail('');
    setLoading(true);

    try {
      const normalizedEmail = form.collegeEmail.trim().toLowerCase();

      if (mode === 'register') {
        if (form.password.length < 6) {
          setError('Password must be at least 6 characters.');
          setLoading(false);
          return;
        }
        await API.post('/auth/register', { ...form, collegeEmail: normalizedEmail });
        setForm((prev) => ({ ...prev, collegeEmail: normalizedEmail, otp: '' }));
        setInfo(`We sent a 6-digit code to ${normalizedEmail}`);
        setCooldown(30);
        setMode('otp');
      } else if (mode === 'otp') {
        const { data } = await API.post('/auth/verify-otp', {
          collegeEmail: normalizedEmail,
          otp: form.otp.trim(),
        });
        localStorage.setItem('unikrew_token', data.token);
        localStorage.setItem('unikrew_user', JSON.stringify(data.user));
        onAuthSuccess(data.user);
      } else if (mode === 'forgot') {
        const { data } = await API.post('/auth/forgot-password', {
          collegeEmail: normalizedEmail,
        });
        setForm((prev) => ({
          ...prev,
          collegeEmail: normalizedEmail,
          otp: '',
          newPassword: '',
          confirmPassword: '',
        }));
        setInfo(data.message || `We sent a 6-digit reset code to ${normalizedEmail}`);
        setCooldown(30);
        setMode('reset');
      } else if (mode === 'reset') {
        if (form.newPassword.length < 6) {
          setError('New password must be at least 6 characters.');
          setLoading(false);
          return;
        }
        if (form.newPassword !== form.confirmPassword) {
          setError('Passwords do not match.');
          setLoading(false);
          return;
        }
        const { data } = await API.post('/auth/reset-password', {
          collegeEmail: normalizedEmail,
          otp: form.otp.trim(),
          newPassword: form.newPassword,
        });
        setForm((prev) => ({
          ...prev,
          collegeEmail: normalizedEmail,
          password: '',
          newPassword: '',
          confirmPassword: '',
          otp: '',
        }));
        setMode('login');
        setShowPassword(false);
        setInfo(data.message || 'Password updated! You can log in now.');
      } else {
        const { data } = await API.post('/auth/login', {
          collegeEmail: normalizedEmail,
          password: form.password,
        });
        localStorage.setItem('unikrew_token', data.token);
        localStorage.setItem('unikrew_user', JSON.stringify(data.user));
        onAuthSuccess(data.user);
      }
    } catch (err) {
      console.error('Auth error:', err);
      const resp = err.response?.data;
      setError(getApiErrorMessage(err));
      if (resp?.needsVerification && resp?.collegeEmail) {
        setNeedsVerifyEmail(resp.collegeEmail);
      }
    } finally {
      setLoading(false);
    }
  };

  const headings = {
    login: {
      title: 'Log in to your account',
      subtitle: 'Enter your college email and password.',
      cta: 'Log in',
    },
    register: {
      title: 'Join your campus',
      subtitle: 'Takes under a minute. We will verify with an OTP.',
      cta: 'Create account & send OTP',
    },
    otp: {
      title: 'Check your inbox',
      subtitle: `Enter the 6-digit code sent to ${form.collegeEmail}.`,
      cta: 'Verify & enter UniKrew',
    },
    forgot: {
      title: 'Forgot your password?',
      subtitle: "Enter your college email and we'll send a 6-digit reset code.",
      cta: 'Send reset code',
    },
    reset: {
      title: 'Set a new password',
      subtitle: `Enter the code sent to ${form.collegeEmail} and choose a new password.`,
      cta: 'Update password',
    },
  };

  const current = headings[mode];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Left Editorial Notebook Panel (Desktop) */}
      <div
        className="hidden lg:flex lg:w-[48%] bg-notebook-grid border-r p-12 xl:p-16 flex-col justify-between relative"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-3">
          <span
            className="w-10 h-10 rounded-xl flex items-center justify-center font-display font-extrabold text-base text-white -rotate-3"
            style={{ background: 'var(--accent)' }}
          >
            UK
          </span>
          <span className="font-display font-extrabold text-2xl tracking-tight">UniKrew</span>
        </div>

        <div className="max-w-md space-y-6">
          <h1 className="font-display font-extrabold text-4xl xl:text-[2.85rem] leading-[1.08] tracking-tight">
            One board for your whole campus.
          </h1>
          <p className="text-base leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
            Trade old textbooks, track down lost ID cards, grab senior notes before finals, and keep up with campus memes — all verified with your college email.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            {[
              { tag: 'FEED', text: 'Moments, memes & threads' },
              { tag: 'MARKET', text: 'Books, gadgets & hostel gear' },
              { tag: 'LOST & FOUND', text: 'Reunite lost campus stuff' },
              { tag: 'STUDY VAULT', text: 'Notes, PYQs & lab files' },
            ].map((item) => (
              <div
                key={item.tag}
                className="p-3.5 rounded-xl border"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <span
                  className="font-mono-num text-[10px] font-semibold tracking-wider"
                  style={{ color: 'var(--accent)' }}
                >
                  {item.tag}
                </span>
                <p className="text-xs font-medium mt-1" style={{ color: 'var(--ink-soft)' }}>
                  {item.text}
                </p>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs" style={{ color: 'var(--ink-faint)' }}>
          Built for students · Email & phone stay private
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex-1 flex flex-col justify-center px-6 py-10 sm:px-10 relative">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle color theme"
          className="absolute top-5 right-5 p-2 rounded-full border transition hover:bg-[var(--surface-muted)]"
          style={{ borderColor: 'var(--border)', color: 'var(--ink-soft)' }}
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <div className="w-full max-w-sm mx-auto">
          {/* Mobile Brand Header */}
          <div className="lg:hidden mb-8 flex items-center gap-2.5">
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center font-display font-extrabold text-base text-white -rotate-3"
              style={{ background: 'var(--accent)' }}
            >
              UK
            </span>
            <div>
              <h1 className="font-display font-extrabold text-xl leading-none">UniKrew</h1>
              <p className="text-xs mt-0.5" style={{ color: 'var(--ink-faint)' }}>
                Your campus crew, all in one place
              </p>
            </div>
          </div>

          {(mode === 'forgot' || mode === 'reset') && (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold mb-4 hover:underline"
              style={{ color: 'var(--ink-soft)' }}
            >
              <ArrowLeft size={14} /> Back to log in
            </button>
          )}

          <div className="mb-6">
            <h2 className="font-display font-bold text-2xl tracking-tight">{current.title}</h2>
            <p className="text-sm mt-1" style={{ color: 'var(--ink-soft)' }}>
              {current.subtitle}
            </p>
          </div>

          {error && (
            <div
              className="mb-4 p-3 rounded-xl border text-sm space-y-2"
              style={{
                background: 'var(--rose-bg)',
                borderColor: 'color-mix(in srgb, var(--rose-ink) 25%, transparent)',
                color: 'var(--rose-ink)',
              }}
            >
              <p>{error}</p>
              {needsVerifyEmail && (
                <button
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({ ...prev, collegeEmail: needsVerifyEmail, otp: '' }));
                    setMode('otp');
                    setError('');
                    handleResend(needsVerifyEmail, false);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold underline underline-offset-2"
                >
                  <MailCheck size={14} /> Verify email & resend OTP
                </button>
              )}
            </div>
          )}

          {info && (
            <div
              className="mb-4 p-3 rounded-xl border text-sm"
              style={{
                background: 'var(--sage-bg)',
                borderColor: 'color-mix(in srgb, var(--sage-ink) 25%, transparent)',
                color: 'var(--sage-ink)',
              }}
            >
              {info}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <>
                <div className="space-y-1">
                  <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                    Full name
                  </label>
                  <input
                    name="name"
                    value={form.name}
                    placeholder="e.g. Aarav Sharma"
                    onChange={handleChange}
                    required
                    className="w-full px-3.5 py-2.5 text-sm uk-input"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                    Mobile number <span style={{ color: 'var(--ink-faint)' }}>(kept private)</span>
                  </label>
                  <input
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    value={form.phone}
                    placeholder="10-digit number"
                    onChange={handleChange}
                    required
                    className="w-full px-3.5 py-2.5 text-sm uk-input"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                      Course
                    </label>
                    <input
                      name="course"
                      value={form.course}
                      placeholder="B.Tech CSE"
                      onChange={handleChange}
                      required
                      className="w-full px-3 py-2.5 text-sm uk-input"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                      Year
                    </label>
                    <input
                      name="year"
                      value={form.year}
                      placeholder="3rd Yr"
                      onChange={handleChange}
                      required
                      className="w-full px-3 py-2.5 text-sm uk-input"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                      Section
                    </label>
                    <input
                      name="section"
                      value={form.section}
                      placeholder="3FD"
                      onChange={handleChange}
                      required
                      className="w-full px-3 py-2.5 text-sm uk-input"
                    />
                  </div>
                </div>
              </>
            )}

            {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
              <div className="space-y-1">
                <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                  College email
                </label>
                <input
                  name="collegeEmail"
                  type="email"
                  autoComplete="email"
                  value={form.collegeEmail}
                  placeholder="you@college.edu"
                  onChange={handleChange}
                  required
                  className="w-full px-3.5 py-2.5 text-sm uk-input"
                />
              </div>
            )}

            {(mode === 'login' || mode === 'register') && (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-semibold hover:underline"
                      style={{ color: 'var(--accent)' }}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={form.password}
                    placeholder={mode === 'register' ? 'At least 6 characters' : 'Your password'}
                    onChange={handleChange}
                    required
                    className="w-full px-3.5 py-2.5 pr-10 text-sm uk-input"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-[var(--surface-muted)]"
                    style={{ color: 'var(--ink-faint)' }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            )}

            {(mode === 'otp' || mode === 'reset') && (
              <div className="space-y-2">
                <label className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
                  6-digit {mode === 'reset' ? 'reset' : 'verification'} code
                </label>
                <input
                  name="otp"
                  value={form.otp}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  maxLength={6}
                  onChange={handleChange}
                  required
                  className="w-full py-3.5 px-4 text-center font-mono-num tracking-[0.5em] text-2xl font-semibold uk-input"
                />
                <div className="flex items-center justify-between text-xs pt-0.5">
                  <span style={{ color: 'var(--ink-faint)' }}>Check Spam / Junk folder too</span>
                  <button
                    type="button"
                    disabled={cooldown > 0 || resending}
                    onClick={() => handleResend(undefined, mode === 'reset')}
                    className="inline-flex items-center gap-1 font-semibold disabled:opacity-50"
                    style={{ color: 'var(--accent)' }}
                  >
                    <RotateCw size={12} className={resending ? 'animate-spin' : ''} />
                    {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                  </button>
                </div>
              </div>
            )}

            {mode === 'reset' && (
              <>
                <div className="space-y-1">
                  <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                    New password
                  </label>
                  <div className="relative">
                    <input
                      name="newPassword"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={form.newPassword}
                      placeholder="At least 6 characters"
                      onChange={handleChange}
                      required
                      className="w-full px-3.5 py-2.5 pr-10 text-sm uk-input"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-[var(--surface-muted)]"
                      style={{ color: 'var(--ink-faint)' }}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                    Confirm new password
                  </label>
                  <input
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={form.confirmPassword}
                    placeholder="Re-enter new password"
                    onChange={handleChange}
                    required
                    className="w-full px-3.5 py-2.5 text-sm uk-input"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 mt-1 text-sm uk-btn-primary flex items-center justify-center gap-2"
            >
              <span>{loading ? 'Please wait...' : current.cta}</span>
              {!loading && <ArrowRight size={16} />}
            </button>
          </form>

          <p className="mt-6 text-center text-sm" style={{ color: 'var(--ink-soft)' }}>
            {mode === 'otp' ? (
              <>
                Wrong email?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-bold hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  Go back
                </button>
              </>
            ) : mode === 'forgot' || mode === 'reset' ? (
              <>
                Remembered it?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-bold hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  Log in
                </button>
              </>
            ) : mode === 'login' ? (
              <>
                New here?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-bold hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  Sign up
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-bold hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  Log in
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
