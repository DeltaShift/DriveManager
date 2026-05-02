import { getImportanceLabel } from "../services/retention";
import { getImportanceTone } from "../utils/presentation";

interface ImportanceSliderProps {
  value: number;
  onChange: (value: number) => void;
}

export function ImportanceSlider({ value, onChange }: ImportanceSliderProps) {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-surface-500">How important is this file?</p>
          <p className="mt-1 text-2xl font-semibold text-surface-900">{getImportanceLabel(value)}</p>
        </div>
        <span className={`rounded-full px-4 py-2 text-sm font-semibold ring-1 ${getImportanceTone(value)}`}>
          Level {value}
        </span>
      </div>

      <div className="rounded-3xl border border-surface-200 bg-surface-50 p-4">
        <input
          aria-label="Importance level"
          className="w-full"
          min={1}
          max={10}
          step={1}
          type="range"
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
        />

        <div className="mt-4 grid grid-cols-10 gap-2">
          {Array.from({ length: 10 }, (_, index) => {
            const level = index + 1;
            const active = level === value;
            return (
              <button
                key={level}
                type="button"
                aria-label={`Set importance level ${level}`}
                className={`rounded-2xl px-0 py-2 text-sm font-semibold transition ${active ? `ring-1 ${getImportanceTone(level)}` : "bg-white text-surface-600 ring-1 ring-surface-200 hover:bg-surface-100"}`}
                onClick={() => onChange(level)}
              >
                {level}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs text-surface-500 sm:grid-cols-3">
        <span>1-2 Temporary</span>
        <span>3-4 Low importance</span>
        <span>5-6 Useful</span>
        <span>7-8 Important</span>
        <span>9 Critical</span>
        <span>10 Permanent</span>
      </div>
    </div>
  );
}
