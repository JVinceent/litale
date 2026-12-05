import { useState } from 'react';
import { Check, Pencil, Plus, Settings, Trash2 } from 'lucide-react';
import Card from '../components/ui/Card';
import PillButton from '../components/ui/PillButton';

export const PROFILE_COLORS = [
  '#2B6E38', // Forest
  '#A9512F', // Terracotta
  '#C58A00', // Honey
  '#2F6F9F', // Sky
  '#9E3F63', // Berry
  '#5D8E62', // Sage
];

const ROLE_LABELS = {
  storyteller: 'Storyteller',
  guardian: 'Parent / Guardian',
  child: 'Child',
};

const ROLE_OPTIONS = [
  { id: 'storyteller', label: 'Storyteller (Lola, Lolo, Elder)' },
  { id: 'guardian', label: 'Parent / Guardian' },
  { id: 'child', label: 'Child / Grandchild' },
];

export function profileColorFor(member, index = 0) {
  if (member?.avatarColor) return member.avatarColor;
  const seed = String(member?.id || member?.displayName || index);
  const hash = [...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, index);
  return PROFILE_COLORS[hash % PROFILE_COLORS.length];
}

export function profileInitial(name) {
  const clean = String(name ?? '').trim();
  return clean ? clean[0].toUpperCase() : '?';
}

/**
 * Netflix-style "Select your profile" screen shown when a signed-in parent opens Litale.
 * Supports picking a family profile, adding local profiles under the same login,
 * and managing (renaming / deleting) profiles.
 */
export default function ProfileSelectScreen({
  family = null,
  members = [],
  onSelectProfile,
  onAddProfile,
  onUpdateProfile,
  onRemoveProfile,
  onOpenSettings = null,
}) {
  const [managing, setManaging] = useState(false);
  const [editing, setEditing] = useState(null); // null | { mode: 'add' } | { mode: 'edit', member }
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState('child');
  const [avatarColor, setAvatarColor] = useState(PROFILE_COLORS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const openAdd = () => {
    setError('');
    setDisplayName('');
    setRole('child');
    setAvatarColor(PROFILE_COLORS[members.length % PROFILE_COLORS.length]);
    setEditing({ mode: 'add' });
  };

  const openEdit = (member, index) => {
    setError('');
    setDisplayName(member.displayName || '');
    setRole(member.role || 'storyteller');
    setAvatarColor(profileColorFor(member, index));
    setEditing({ mode: 'edit', member });
  };

  const handleSaveForm = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (editing?.mode === 'edit') {
        await onUpdateProfile({
          memberId: editing.member.id,
          displayName,
          role,
          avatarColor,
        });
      } else {
        await onAddProfile({ displayName, role, avatarColor });
      }
      setEditing(null);
    } catch (err) {
      setError(err?.message || 'Could not save profile. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (editing) {
    const isEdit = editing.mode === 'edit';
    return (
      <div className="mx-auto max-w-lg py-6 sm:py-10">
        <Card>
          <h1 className="text-2xl font-bold text-litale-ink sm:text-3xl">
            {isEdit ? 'Edit profile' : 'Add a family profile'}
          </h1>
          <p className="mt-2 text-base text-litale-muted">
            {isEdit
              ? 'Update this profile name, role, or avatar color.'
              : 'Add a storyteller, parent, or child on this device — no separate login needed.'}
          </p>

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-2xl border border-litale-stop/40 bg-litale-stop/10 px-4 py-3 text-base font-medium text-litale-stop"
            >
              {error}
            </p>
          )}

          <form onSubmit={handleSaveForm} className="mt-6 space-y-5">
            <div className="flex items-center gap-4">
              <div
                aria-hidden="true"
                className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl text-3xl font-bold text-white shadow-md"
                style={{ backgroundColor: avatarColor }}
              >
                {profileInitial(displayName || '?')}
              </div>
              <div className="flex flex-wrap gap-2">
                {PROFILE_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setAvatarColor(hex)}
                    aria-label={`Choose color ${hex}`}
                    aria-pressed={avatarColor === hex}
                    className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition-transform ${
                      avatarColor === hex ? 'scale-110 border-litale-ink' : 'border-transparent hover:scale-105'
                    }`}
                    style={{ backgroundColor: hex }}
                  >
                    {avatarColor === hex && <Check aria-hidden="true" className="h-5 w-5 text-white" strokeWidth={3} />}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="profile-name" className="block text-base font-semibold text-litale-ink">
                Name
              </label>
              <input
                id="profile-name"
                type="text"
                required
                placeholder="e.g. Lola Rosa, Lolo Ben, Ambo"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                disabled={busy}
                className="mt-1.5 w-full rounded-2xl border-[1.5px] border-litale-line bg-litale-bg px-4 py-3.5 text-lg text-litale-ink focus:border-litale-forest focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="profile-role" className="block text-base font-semibold text-litale-ink">
                Role
              </label>
              <select
                id="profile-role"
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

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <PillButton
                type="button"
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => setEditing(null)}
              >
                Cancel
              </PillButton>
              <PillButton type="submit" variant="primary" size="md" busy={busy}>
                {busy ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Profile'}
              </PillButton>
            </div>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl py-8 text-center sm:py-12">
      {family?.name && (
        <p className="text-sm font-bold uppercase tracking-wider text-litale-forest">
          {family.name}
        </p>
      )}
      <h1 className="mt-2 text-3xl font-bold text-litale-ink sm:text-4xl">
        {managing ? 'Manage Profiles' : 'Select your profile'}
      </h1>
      <p className="mt-2 text-lg text-litale-muted">
        {managing
          ? 'Tap a profile to rename or remove it.'
          : "Who's telling or reading a story today?"}
      </p>

      <ul className="mt-10 flex flex-wrap items-start justify-center gap-6 sm:gap-8">
        {members.map((member, index) => {
          const color = profileColorFor(member, index);
          return (
            <li key={member.id} className="relative flex w-36 flex-col items-center sm:w-40">
              <button
                type="button"
                onClick={() => (managing ? openEdit(member, index) : onSelectProfile(member))}
                className="group flex w-full flex-col items-center gap-3 focus:outline-none"
              >
                <span
                  className="relative flex h-32 w-32 items-center justify-center rounded-3xl border-4 border-transparent text-5xl font-bold text-white shadow-md transition-all duration-200 group-hover:-translate-y-1 group-hover:border-litale-ink/80 group-focus-visible:border-litale-forest sm:h-36 sm:w-36"
                  style={{ backgroundColor: color }}
                >
                  {profileInitial(member.displayName)}
                  {managing && (
                    <span className="absolute inset-0 flex items-center justify-center rounded-[1.25rem] bg-black/40">
                      <Pencil aria-hidden="true" className="h-8 w-8 text-white" strokeWidth={2.25} />
                    </span>
                  )}
                </span>
                <span className="w-full truncate text-xl font-bold text-litale-ink">
                  {member.displayName}
                </span>
                <span className="-mt-2 text-sm font-medium text-litale-muted">
                  {ROLE_LABELS[member.role] || 'Family'}
                </span>
              </button>

              {managing && members.length > 1 && (
                <button
                  type="button"
                  onClick={() => onRemoveProfile(member)}
                  aria-label={`Remove ${member.displayName}`}
                  title={`Remove ${member.displayName}`}
                  className="absolute -right-1 -top-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-litale-card bg-litale-stop text-white shadow-md transition-transform hover:scale-105"
                >
                  <Trash2 aria-hidden="true" className="h-4 w-4" strokeWidth={2.25} />
                </button>
              )}
            </li>
          );
        })}

        {/* + Add Profile tile */}
        <li className="flex w-36 flex-col items-center sm:w-40">
          <button
            type="button"
            onClick={openAdd}
            className="group flex w-full flex-col items-center gap-3 focus:outline-none"
          >
            <span className="flex h-32 w-32 items-center justify-center rounded-3xl border-2 border-dashed border-litale-line bg-litale-card text-litale-forest transition-all duration-200 group-hover:-translate-y-1 group-hover:border-litale-forest group-hover:bg-litale-mint sm:h-36 sm:w-36">
              <Plus aria-hidden="true" className="h-12 w-12" strokeWidth={2.25} />
            </span>
            <span className="text-xl font-semibold text-litale-muted group-hover:text-litale-ink">
              Add Profile
            </span>
          </button>
        </li>
      </ul>

      <div className="mt-12 flex flex-wrap items-center justify-center gap-3">
        <PillButton
          type="button"
          variant={managing ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setManaging((m) => !m)}
        >
          {managing ? 'Done' : 'Manage Profiles'}
        </PillButton>

        {onOpenSettings && (
          <PillButton
            type="button"
            variant="tertiary"
            size="sm"
            icon={Settings}
            onClick={onOpenSettings}
          >
            Settings
          </PillButton>
        )}
      </div>
    </div>
  );
}
