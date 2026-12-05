import { useEffect, useRef, useState } from 'react';
import { Check, CircleHelp, Copy, LogIn, LogOut, Sparkles, Users, X } from 'lucide-react';
import PillButton from '../ui/PillButton';
import { profileColorFor, profileInitial } from '../../screens/ProfileSelectScreen';

/**
 * Accessible native `<dialog>` Settings menu for switching family profiles,
 * viewing/copying the family invite code, replaying the tutorial, starting the demo story,
 * and signing out.
 */
export default function SettingsDialog({
  open,
  onClose,
  activeProfile = null,
  family = null,
  isSignedIn = false,
  onSwitchProfile = null,
  onOpenTutorial = null,
  onTryDemo = null,
  onOpenAuth = null,
  onSignOut = null,
}) {
  const dialogRef = useRef(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  const handleCopyCode = async () => {
    if (!family?.inviteCode) return;
    try {
      await navigator.clipboard?.writeText?.(family.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // User can copy directly from the displayed code.
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="settings-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-[min(92vw,28rem)] rounded-3xl border-2 border-b-4 border-litale-card-line bg-litale-card p-6 text-litale-ink shadow-2xl backdrop:bg-black/45 backdrop:backdrop-blur-[2px] sm:p-8"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="settings-dialog-title" className="text-2xl font-bold text-litale-ink">
          Settings
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-litale-line text-litale-ink hover:bg-litale-mint"
        >
          <X aria-hidden="true" className="h-5 w-5" strokeWidth={2.25} />
        </button>
      </div>

      {/* Active profile summary */}
      {activeProfile && (
        <div className="mt-5 flex items-center gap-4 rounded-2xl border border-litale-card-line bg-litale-bg p-4">
          <span
            aria-hidden="true"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-xl font-bold text-white"
            style={{ backgroundColor: profileColorFor(activeProfile) }}
          >
            {profileInitial(activeProfile.displayName || activeProfile.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-litale-ink">
              {activeProfile.displayName || activeProfile.name}
            </p>
            <p className="truncate text-sm text-litale-muted">
              {family?.name || 'Family Account'}
            </p>
          </div>
        </div>
      )}

      {/* Family invite code */}
      {family?.inviteCode && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-dashed border-litale-forest/40 bg-litale-mint/50 px-4 py-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-litale-muted">
              Family Invite Code
            </p>
            <p className="font-mono text-2xl font-bold tracking-[0.2em] text-litale-forest">
              {family.inviteCode}
            </p>
          </div>
          <PillButton
            type="button"
            variant="secondary"
            size="sm"
            icon={copied ? Check : Copy}
            onClick={handleCopyCode}
          >
            {copied ? 'Copied!' : 'Copy'}
          </PillButton>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3">
        {onSwitchProfile && (
          <PillButton
            type="button"
            variant="secondary"
            size="sm"
            icon={Users}
            className="w-full"
            onClick={() => {
              onClose();
              onSwitchProfile();
            }}
          >
            Switch Profile
          </PillButton>
        )}

        {onOpenTutorial && (
          <PillButton
            type="button"
            variant="tertiary"
            size="sm"
            icon={CircleHelp}
            className="w-full"
            onClick={() => {
              onClose();
              onOpenTutorial();
            }}
          >
            How Litale Works (Tutorial)
          </PillButton>
        )}

        {/* For presentations: the premade demo story, so there is something to show if the AI is down. */}
        {onTryDemo && (
          <PillButton
            type="button"
            variant="tertiary"
            size="sm"
            icon={Sparkles}
            className="w-full"
            onClick={() => {
              onClose();
              onTryDemo();
            }}
          >
            Try a Demo Story
          </PillButton>
        )}

        <hr className="my-1 border-litale-card-line" />

        {isSignedIn && onSignOut ? (
          <PillButton
            type="button"
            variant="stop"
            size="sm"
            icon={LogOut}
            className="w-full"
            onClick={() => {
              onClose();
              onSignOut();
            }}
          >
            Sign Out
          </PillButton>
        ) : onOpenAuth ? (
          <PillButton
            type="button"
            variant="primary"
            size="sm"
            icon={LogIn}
            className="w-full"
            onClick={() => {
              onClose();
              onOpenAuth();
            }}
          >
            Parent Sign In
          </PillButton>
        ) : null}
      </div>
    </dialog>
  );
}
