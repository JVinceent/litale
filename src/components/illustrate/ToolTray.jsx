import { Redo2 } from 'lucide-react';
import { ClearIcon, UndoIcon } from '../icons';
import { BRUSH_SIZES, MODE_TOOLS } from '../../constants/illustrate';

const Divider = () => <span aria-hidden="true" className="hidden h-12 w-px shrink-0 bg-litale-line sm:block" />;

const toolButton = (isActive) =>
  `flex min-h-[56px] min-w-[64px] flex-col items-center justify-center gap-0.5 rounded-2xl border px-2 text-sm font-semibold transition-colors duration-200 ${
    isActive
      ? 'border-litale-forest bg-litale-forest text-litale-on-forest shadow-sm'
      : 'border-litale-line bg-litale-card text-litale-ink hover:border-litale-forest hover:bg-litale-mint'
  }`;

const actionButton =
  'flex min-h-[56px] min-w-[64px] flex-col items-center justify-center gap-0.5 rounded-2xl border border-litale-line bg-litale-card px-2 text-sm font-semibold text-litale-forest transition-colors duration-200 hover:bg-litale-mint disabled:cursor-not-allowed disabled:border-litale-disabled-line disabled:bg-litale-disabled disabled:text-litale-disabled-ink';

/**
 * The whiteboard's pen tray: tools, brush size, undo / clear. (The chosen
 * colour is shown by the ticked swatch in the colour dock.)
 * Only shown in Color and Draw modes.
 */
export default function ToolTray({
  mode,
  tool,
  onSelectTool,
  color,
  size,
  onSelectSize,
  onUndo,
  canUndo,
  onRedo,
  canRedo = false,
  onClear,
  canClear,
}) {
  const tools = MODE_TOOLS[mode];

  return (
    <div
      role="toolbar"
      aria-label="Drawing tools"
      className="flex flex-wrap items-center justify-center gap-x-4 gap-y-3 border-t-4 border-litale-line bg-litale-card px-3 py-3 sm:px-5"
    >
      {/* tools */}
      <div className="flex gap-2">
        {tools.map(({ id, label, hint, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onSelectTool(id)}
            aria-pressed={tool === id}
            title={hint}
            className={toolButton(tool === id)}
          >
            <Icon aria-hidden="true" className="h-6 w-6" strokeWidth={2.25} />
            {label}
          </button>
        ))}
      </div>

      <Divider />

      {/* brush size */}
      <div className="flex items-center gap-3">
        <div role="radiogroup" aria-label="Brush size" className="flex gap-1.5">
          {BRUSH_SIZES.map(({ id, label, dot }) => {
            const isActive = id === size;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={isActive}
                aria-label={`${label} brush`}
                title={`${label} brush`}
                onClick={() => onSelectSize(id)}
                className={`flex h-12 w-12 items-center justify-center rounded-full border transition-colors duration-200 ${
                  isActive
                    ? 'border-2 border-litale-forest bg-litale-mint'
                    : 'border-litale-line bg-litale-card hover:border-litale-forest'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="rounded-full bg-litale-ink"
                  style={{ width: dot, height: dot }}
                />
              </button>
            );
          })}
        </div>
      </div>

      <Divider />

      {/* history */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-keyshortcuts="Control+Z"
          title="Undo (Ctrl+Z)"
          className={actionButton}
        >
          <UndoIcon aria-hidden="true" className="h-6 w-6" strokeWidth={2.25} />
          Undo
        </button>
        {onRedo && (
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-keyshortcuts="Control+Shift+Z Control+Y"
            title="Redo (Ctrl+Y)"
            className={actionButton}
          >
            <Redo2 aria-hidden="true" className="h-6 w-6" strokeWidth={2.25} />
            Redo
          </button>
        )}
        <button type="button" onClick={onClear} disabled={!canClear} title="Clear this page (you can undo it)" className={actionButton}>
          <ClearIcon aria-hidden="true" className="h-6 w-6" strokeWidth={2.25} />
          Clear
        </button>
      </div>
    </div>
  );
}
