import { useState } from 'react';
import { Eye, EyeOff, LogIn, UserPlus } from 'lucide-react';
import Card from '../components/ui/Card';
import PillButton from '../components/ui/PillButton';

/**
 * Default minimal Sign-In / Create Account screen.
 * Uses Litale's shared Card, PillButton, and color tokens so the frontend team can restyle freely.
 */
export default function AuthScreen({ onSignIn, onSignUp, onCancel = null }) {
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const isSignUp = mode === 'signup';

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setNotice('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (isSignUp) {
        const res = await onSignUp({ email, password, name });
        if (res?.emailConfirmationRequired) {
          setNotice('Account created! Please check your email to confirm your address, then sign in.');
          setMode('signin');
          setPassword('');
        }
      } else {
        await onSignIn({ email, password });
      }
    } catch (err) {
      setError(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg py-6 sm:py-10">
      <Card>
        <div className="mb-6 flex gap-2 rounded-full border border-litale-card-line bg-litale-bg p-1.5">
          <button
            type="button"
            onClick={() => switchMode('signin')}
            aria-pressed={!isSignUp}
            className={`flex-1 rounded-full py-3 text-base font-semibold transition-colors ${
              !isSignUp
                ? 'bg-litale-forest text-litale-on-forest shadow-sm'
                : 'text-litale-ink hover:bg-litale-mint'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode('signup')}
            aria-pressed={isSignUp}
            className={`flex-1 rounded-full py-3 text-base font-semibold transition-colors ${
              isSignUp
                ? 'bg-litale-forest text-litale-on-forest shadow-sm'
                : 'text-litale-ink hover:bg-litale-mint'
            }`}
          >
            Create Account
          </button>
        </div>

        <h1 className="text-2xl font-bold text-litale-ink sm:text-3xl">
          {isSignUp ? 'Create your Litale account' : 'Welcome back to Litale'}
        </h1>
        <p className="mt-2 text-base text-litale-muted">
          {isSignUp
            ? 'Save your family stories, coloring pages, and voice recordings securely.'
            : 'Sign in to open your Family Story Tree.'}
        </p>

        {notice && (
          <p
            role="status"
            className="mt-5 rounded-2xl border border-litale-mint-line bg-litale-mint px-4 py-3 text-base font-medium text-litale-mint-ink"
          >
            {notice}
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-2xl border border-litale-stop/40 bg-litale-stop/10 px-4 py-3 text-base font-medium text-litale-stop"
          >
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {isSignUp && (
            <div>
              <label htmlFor="auth-name" className="block text-base font-semibold text-litale-ink">
                Your name
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                placeholder="e.g. Lola Maria"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={busy}
                className="mt-1.5 w-full rounded-2xl border-[1.5px] border-litale-line bg-litale-bg px-4 py-3.5 text-lg text-litale-ink focus:border-litale-forest focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-base font-semibold text-litale-ink">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={busy}
              className="mt-1.5 w-full rounded-2xl border-[1.5px] border-litale-line bg-litale-bg px-4 py-3.5 text-lg text-litale-ink focus:border-litale-forest focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-base font-semibold text-litale-ink">
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                placeholder={isSignUp ? 'At least 6 characters' : 'Enter your password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={busy}
                className="w-full rounded-2xl border-[1.5px] border-litale-line bg-litale-bg py-3.5 pl-4 pr-14 text-lg text-litale-ink focus:border-litale-forest focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={busy}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl text-litale-muted transition-colors hover:bg-litale-mint hover:text-litale-forest"
              >
                {showPassword ? (
                  <EyeOff aria-hidden="true" className="h-5 w-5" strokeWidth={2.25} />
                ) : (
                  <Eye aria-hidden="true" className="h-5 w-5" strokeWidth={2.25} />
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <PillButton
              type="submit"
              variant="primary"
              size="md"
              icon={isSignUp ? UserPlus : LogIn}
              busy={busy}
              className="w-full"
            >
              {busy
                ? isSignUp
                  ? 'Creating account…'
                  : 'Signing in…'
                : isSignUp
                  ? 'Create Account'
                  : 'Sign In'}
            </PillButton>

            {onCancel && (
              <PillButton
                type="button"
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={onCancel}
                className="w-full"
              >
                Continue without signing in
              </PillButton>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}
