import { useState } from 'react';
import { KeyRound, Users } from 'lucide-react';
import Card from '../components/ui/Card';
import PillButton from '../components/ui/PillButton';
import TutorialWalkthrough from '../components/onboarding/TutorialWalkthrough';

const ROLE_OPTIONS = [
  { id: 'storyteller', label: 'Storyteller (Lola, Lolo, Elder)' },
  { id: 'guardian', label: 'Parent / Guardian' },
  { id: 'child', label: 'Child / Grandchild' },
];

/**
 * Default minimal Family Onboarding screen (Create a Family or Join via 6-character invite code).
 * Uses Litale's shared Card, PillButton, and color tokens so the frontend team can restyle freely.
 */
export default function OnboardingScreen({
  defaultDisplayName = '',
  onCreateFamily,
  onJoinFamily,
  onComplete,
  onSignOut = null,
}) {
  const [tab, setTab] = useState('create'); // 'create' | 'join'
  const [familyName, setFamilyName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [displayName, setDisplayName] = useState(defaultDisplayName || '');
  const [role, setRole] = useState('storyteller');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [completed, setCompleted] = useState(null); // { family, member }

  const switchTab = (next) => {
    setTab(next);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result =
        tab === 'create'
          ? await onCreateFamily({ name: familyName, displayName, role })
          : await onJoinFamily({ inviteCode, displayName, role });
      setCompleted(result);
    } catch (err) {
      setError(err?.message || 'Could not complete family setup. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (completed?.family) {
    const { family, member } = completed;
    return (
      <TutorialWalkthrough
        family={family}
        memberName={member?.displayName || displayName}
        onFinish={({ startRecording }) => onComplete({ family, member, startRecording })}
        onSkip={() => onComplete({ family, member, startRecording: false })}
      />
    );
  }

  const isCreate = tab === 'create';

  return (
    <div className="mx-auto max-w-lg py-6 sm:py-10">
      <Card>
        <div className="mb-6 flex gap-2 rounded-full border border-litale-card-line bg-litale-bg p-1.5">
          <button
            type="button"
            onClick={() => switchTab('create')}
            aria-pressed={isCreate}
            className={`flex-1 rounded-full py-3 text-base font-semibold transition-colors ${
              isCreate
                ? 'bg-litale-forest text-litale-on-forest shadow-sm'
                : 'text-litale-ink hover:bg-litale-mint'
            }`}
          >
            Create a Family
          </button>
          <button
            type="button"
            onClick={() => switchTab('join')}
            aria-pressed={!isCreate}
            className={`flex-1 rounded-full py-3 text-base font-semibold transition-colors ${
              !isCreate
                ? 'bg-litale-forest text-litale-on-forest shadow-sm'
                : 'text-litale-ink hover:bg-litale-mint'
            }`}
          >
            Join with Code
          </button>
        </div>

        <h1 className="text-2xl font-bold text-litale-ink sm:text-3xl">
          {isCreate ? 'Start your family story tree' : 'Join your family'}
        </h1>
        <p className="mt-2 text-base text-litale-muted">
          {isCreate
            ? 'Give your family space a name. You will get an invite code to share with relatives.'
            : 'Ask a family member for their 6-character Litale invite code.'}
        </p>

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-2xl border border-litale-stop/40 bg-litale-stop/10 px-4 py-3 text-base font-medium text-litale-stop"
          >
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {isCreate ? (
            <div>
              <label htmlFor="onboard-family-name" className="block text-base font-semibold text-litale-ink">
                Family name
              </label>
              <input
                id="onboard-family-name"
                type="text"
                required
                placeholder="e.g. Santos Family"
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
                disabled={busy}
                className="mt-1.5 w-full rounded-2xl border-[1.5px] border-litale-line bg-litale-bg px-4 py-3.5 text-lg text-litale-ink focus:border-litale-forest focus:outline-none"
              />
            </div>
          ) : (
            <div>
              <label htmlFor="onboard-invite-code" className="block text-base font-semibold text-litale-ink">
                Family invite code
              </label>
              <input
                id="onboard-invite-code"
                type="text"
                required
                maxLength={6}
                placeholder="e.g. LITALE"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                disabled={busy}
                className="mt-1.5 w-full rounded-2xl border-[1.5px] border-litale-line bg-litale-bg px-4 py-3.5 font-mono text-xl uppercase tracking-[0.2em] text-litale-ink focus:border-litale-forest focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="onboard-display-name" className="block text-base font-semibold text-litale-ink">
              What should we call you?
            </label>
            <input
              id="onboard-display-name"
              type="text"
              required
              placeholder="e.g. Lola Rosa"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              disabled={busy}
              className="mt-1.5 w-full rounded-2xl border-[1.5px] border-litale-line bg-litale-bg px-4 py-3.5 text-lg text-litale-ink focus:border-litale-forest focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="onboard-role" className="block text-base font-semibold text-litale-ink">
              Your role in the family
            </label>
            <select
              id="onboard-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              disabled={busy}
              className="mt-1.5 w-full rounded-2xl border-[1.5px] border-litale-line bg-litale-bg px-4 py-3.5 text-lg text-litale-ink focus:border-litale-forest focus:outline-none"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-3 pt-2">
            <PillButton
              type="submit"
              variant="primary"
              size="md"
              icon={isCreate ? Users : KeyRound}
              busy={busy}
              className="w-full"
            >
              {busy
                ? isCreate
                  ? 'Creating family…'
                  : 'Joining family…'
                : isCreate
                  ? 'Create Family'
                  : 'Join Family'}
            </PillButton>

            {onSignOut && (
              <PillButton
                type="button"
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={onSignOut}
                className="w-full"
              >
                Use a different account
              </PillButton>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}
