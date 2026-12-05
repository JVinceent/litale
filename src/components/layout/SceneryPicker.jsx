import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Flame, Flower2, Sparkles, Sprout, Waves } from 'lucide-react';
import { SCENERIES, getScenery } from '../../constants/sceneries';

const ICONS = { meadow: Sprout, campfire: Flame, blossom: Flower2, waterfall: Waves };

const TRIGGER =
  'inline-flex h-10 min-h-[40px] w-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#C8DEC0] bg-[#FFFFFF] text-base md:w-auto md:px-3 font-semibold text-litale-ink transition-colors duration-200 hover:bg-[#EFF7EC] dark:border-[#2C3E32] dark:bg-[#18221B] dark:hover:bg-[#233328]';

// Phones: a round icon button like its neighbours. md: adds the chevron. lg: adds the label.
/**
 * Scenery dropdown beside the theme toggle: picks the ambient background.
 * A listbox popup (WAI-ARIA "select-only combobox" style, without typing): arrow keys,
 * Home/End and Enter/Space work inside it; Escape, Tab, a choice or a click outside close it.
 *
 * Props
 *  - value: the active scenery id
 *  - onChange(id): called with the newly picked scenery
 *  - labelClassName: classes for the trigger's text label, so TopNav can hide it when space is tight
 */
export default function SceneryPicker({ value, onChange, labelClassName = 'hidden lg:inline' }) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const listId = useId();
  const current = getScenery(value);

  const selectedIndex = SCENERIES.findIndex((s) => s.id === current.id);

  const openMenu = (index = selectedIndex) => {
    setActiveIndex(index);
    setOpen(true);
  };

  const close = ({ focusTrigger = false } = {}) => {
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  };

  const choose = (index) => {
    const picked = SCENERIES[index];
    close({ focusTrigger: true });
    if (picked.id !== current.id) onChange?.(picked.id);
  };

  // Focus the list when it opens, so the keyboard lands inside it.
  useEffect(() => {
    if (open) listRef.current?.focus();
  }, [open]);

  // A press anywhere outside closes the menu.
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const onTriggerKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openMenu();
    }
  };

  const onListKeyDown = (event) => {
    const last = SCENERIES.length - 1;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setActiveIndex((i) => Math.min(last, i + 1));
        break;
      case 'ArrowUp':
        event.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
        break;
      case 'Home':
        event.preventDefault();
        setActiveIndex(0);
        break;
      case 'End':
        event.preventDefault();
        setActiveIndex(last);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        choose(activeIndex);
        break;
      case 'Escape':
        event.preventDefault();
        close({ focusTrigger: true });
        break;
      case 'Tab':
        close();
        break;
      default:
    }
  };

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onTriggerKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`Scenery: ${current.label}`}
        title="Change the scenery"
        className={TRIGGER}
      >
        <Sparkles aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-litale-forest" strokeWidth={2} />
        <span className={labelClassName}>{current.label}</span>
        <ChevronDown
          aria-hidden="true"
          className={`hidden h-4 w-4 shrink-0 text-litale-forest transition-transform md:block duration-200 ${open ? 'rotate-180' : ''}`}
          strokeWidth={2.25}
        />
      </button>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-label="Scenery"
          aria-activedescendant={`${listId}-${SCENERIES[activeIndex].id}`}
          onKeyDown={onListKeyDown}
          className="absolute right-0 top-full z-40 mt-2 w-56 rounded-2xl border border-[#C8DEC0] bg-[#FFFFFF] p-1.5 shadow-lg shadow-black/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E2C86B] dark:border-[#2C3E32] dark:bg-[#18221B] dark:shadow-black/40"
        >
          {SCENERIES.map((scenery, index) => {
            const Icon = ICONS[scenery.id];
            const selected = scenery.id === current.id;
            const active = index === activeIndex;
            return (
              <li
                key={scenery.id}
                id={`${listId}-${scenery.id}`}
                role="option"
                aria-selected={selected}
                onClick={() => choose(index)}
                onPointerMove={() => setActiveIndex(index)}
                className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl px-3 text-base text-litale-ink ${
                  selected ? 'bg-[#EFF7EC] font-bold dark:bg-[#233328]' : 'font-medium'
                } ${active ? 'ring-2 ring-inset ring-[#C8DEC0] dark:ring-[#2C3E32]' : ''}`}
              >
                <Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-litale-forest" strokeWidth={2} />
                <span className="flex-1">
                  {scenery.label}
                  {index === 0 && <span className="ml-1.5 text-sm font-medium text-litale-ink/60">(Default)</span>}
                </span>
                {selected && (
                  <Check aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-litale-forest" strokeWidth={3} />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
