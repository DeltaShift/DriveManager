import type { FileType } from "../types";
import { fileTypeMeta } from "../utils/presentation";

interface FileTypePickerProps {
  value: FileType;
  onChange: (value: FileType) => void;
}

export function FileTypePicker({ value, onChange }: FileTypePickerProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {Object.entries(fileTypeMeta).map(([type, meta]) => {
        const active = value === type;
        return (
          <button
            key={type}
            type="button"
            className={`flex items-center gap-4 rounded-3xl border px-4 py-4 text-left transition ${
              active
                ? "border-surface-900 bg-surface-900 text-white shadow-card"
                : "border-surface-200 bg-white text-surface-800 hover:border-surface-300 hover:bg-surface-50"
            }`}
            onClick={() => onChange(type as FileType)}
          >
            <span
              className={`flex h-11 w-11 items-center justify-center rounded-2xl text-base font-bold ${
                active ? "bg-white/15 text-white" : `${meta.backgroundClass} ${meta.accentClass}`
              }`}
            >
              {meta.icon}
            </span>
            <span>
              <span className="block text-sm font-semibold">{meta.label}</span>
              <span className={`block text-xs ${active ? "text-surface-200" : "text-surface-500"}`}>
                Smart retention tracking starts at creation time
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
