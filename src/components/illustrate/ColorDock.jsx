import { CheckIcon, PlusIcon } from '../icons';
import { SWATCHES, inkOn } from '../../constants/illustrate';

/**
 * Quick-tap crayon box beside the whiteboard: 18 storybook colours in two
 * columns (a wrapped row on small screens) plus a custom colour wheel.
 */
export default function ColorDock({ color, onSelectColor }) {
  const isCustom = !SWATCHES.some((swatch) => swatch.hex.toLowerCase() === color.toLowerCase());

  return (
    <div
      role="group"
      aria-label="Colors"
      className="rounded-[2rem] border border-litale-line bg-litale-card p-3 shadow-sm lg:rounded-3xl"
    >
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] justify-items-center gap-2 lg:grid-cols-2 lg:gap-x-3">
        {SWATCHES.map((swatch) => {
          const isSelected = swatch.hex.toLowerCase() === color.toLowerCase();
          return (
            <li key={swatch.hex}>
              <button
                type="button"
                onClick={() => onSelectColor(swatch.hex)}
                aria-pressed={isSelected}
                aria-label={swatch.name}
                title={swatch.name}
                style={{ backgroundColor: swatch.hex }}
                className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform duration-150 hover:scale-110 ${
                  swatch.hex === '#FFFFFF' ? 'border-litale-line' : 'border-[#1E2923]/20'
                } ${isSelected ? 'scale-110 ring-[3px] ring-litale-forest ring-offset-2 ring-offset-litale-card' : ''}`}
              >
                {isSelected && (
                  <CheckIcon aria-hidden="true" className="h-5 w-5" style={{ color: inkOn(swatch.hex) }} strokeWidth={3.25} />
                )}
              </button>
            </li>
          );
        })}

        {/* Custom colour: the label opens the browser's colour picker. */}
        <li className="lg:col-span-2">
          <label
            title="Pick any color"
            className={`relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-[#1E2923]/25 bg-[conic-gradient(#F28C38,#F4C430,#7AC77E,#3D9991,#5FA8D3,#9B89B3,#D96B8A,#F28C38)] transition-transform duration-150 hover:scale-110 focus-within:ring-[3px] focus-within:ring-litale-forest focus-within:ring-offset-2 lg:h-10 lg:w-10 ${
              isCustom ? 'scale-110 ring-[3px] ring-litale-forest ring-offset-2 ring-offset-litale-card' : ''
            }`}
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#1E2923]">
              <PlusIcon aria-hidden="true" className="h-4 w-4" strokeWidth={3} />
            </span>
            <input
              type="color"
              value={color}
              onChange={(e) => onSelectColor(e.target.value)}
              aria-label="Pick any color"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
        </li>
      </ul>
    </div>
  );
}
