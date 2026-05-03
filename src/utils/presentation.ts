import type { FileType } from "../types";

export const fileTypeMeta: Record<
  FileType,
  { label: string; icon: string; accentClass: string; backgroundClass: string }
> = {
  doc: {
    label: "Google Doc",
    icon: "D",
    accentClass: "text-blue-700",
    backgroundClass: "bg-blue-100"
  },
  sheet: {
    label: "Google Sheet",
    icon: "S",
    accentClass: "text-emerald-700",
    backgroundClass: "bg-emerald-100"
  },
  slide: {
    label: "Google Slide",
    icon: "P",
    accentClass: "text-amber-700",
    backgroundClass: "bg-amber-100"
  },
  folder: {
    label: "Folder",
    icon: "F",
    accentClass: "text-surface-700",
    backgroundClass: "bg-surface-200"
  }
};

export const getImportanceTone = (level: number) => {
  if (level <= 2) {
    return "bg-slate-100 text-slate-700 ring-slate-200";
  }
  if (level <= 4) {
    return "bg-sky-100 text-sky-700 ring-sky-200";
  }
  if (level <= 6) {
    return "bg-emerald-100 text-emerald-700 ring-emerald-200";
  }
  if (level <= 8) {
    return "bg-amber-100 text-amber-800 ring-amber-200";
  }
  if (level === 9) {
    return "bg-rose-100 text-rose-700 ring-rose-200";
  }
  return "bg-violet-100 text-violet-700 ring-violet-200";
};

export const getStatusTone = (status: string) => {
  switch (status) {
    case "trashed":
      return "bg-slate-200 text-slate-700 ring-slate-300";
    case "reviewed":
      return "bg-cyan-100 text-cyan-700 ring-cyan-200";
    case "expired":
      return "bg-rose-100 text-rose-700 ring-rose-200";
    case "archived":
      return "bg-amber-100 text-amber-700 ring-amber-200";
    case "needs_manual_rename":
      return "bg-rose-100 text-rose-700 ring-rose-200";
    default:
      return "bg-emerald-100 text-emerald-700 ring-emerald-200";
  }
};
