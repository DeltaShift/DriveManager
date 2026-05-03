import type { CreateManagedFileInput, FilenameSettings, ManagedFile, RetentionRule } from "../types";

export const RETENTION_RULES_KEY = "drive-life-manager.retention-rules";
export const MANAGED_FILES_KEY = "drive-life-manager.managed-files";
export const FILENAME_SETTINGS_KEY = "drive-life-manager.filename-settings";
export const PENDING_AUTOMATION_JOB_KEY = "drive-life-manager.pending-automation-job";
export const PENDING_DELETE_JOB_KEY = "drive-life-manager.pending-delete-job";
export const DELETION_LOGS_KEY = "drive-life-manager.deletion-logs";

export const getImportanceLabel = (level: number): string => {
  if (level <= 2) {
    return "Temporary";
  }
  if (level <= 4) {
    return "Low importance";
  }
  if (level <= 6) {
    return "Useful";
  }
  if (level <= 8) {
    return "Important";
  }
  if (level === 9) {
    return "Critical";
  }
  return "Permanent";
};

export const getDefaultRetentionRules = (): RetentionRule[] => [
  { level: 1, label: "Temporary", value: 1, unit: "months", action: "delete" },
  { level: 2, label: "Temporary", value: 2, unit: "months", action: "delete" },
  { level: 3, label: "Low importance", value: 3, unit: "months", action: "delete" },
  { level: 4, label: "Low importance", value: 6, unit: "months", action: "delete" },
  { level: 5, label: "Useful", value: 1, unit: "years", action: "delete" },
  { level: 6, label: "Useful", value: 2, unit: "years", action: "delete" },
  { level: 7, label: "Important", value: 3, unit: "years", action: "archive" },
  { level: 8, label: "Important", value: 5, unit: "years", action: "archive" },
  { level: 9, label: "Critical", value: 10, unit: "years", action: "review" },
  { level: 10, label: "Permanent", value: null, unit: "forever", action: "keep" }
];

export const getDefaultFilenameSettings = (): FilenameSettings => ({
  includeImportanceInName: true,
  filenameTemplate: "[IMP-{level}] {name}",
  includeRetentionDateInName: false
});

export const calculateRetentionDate = (createdAt: string, rule: RetentionRule): string | null => {
  if (rule.unit === "forever" || rule.value === null) {
    return null;
  }

  const date = new Date(createdAt);
  const amount = rule.value;

  switch (rule.unit) {
    case "days":
      date.setDate(date.getDate() + amount);
      break;
    case "weeks":
      date.setDate(date.getDate() + amount * 7);
      break;
    case "months":
      date.setMonth(date.getMonth() + amount);
      break;
    case "years":
      date.setFullYear(date.getFullYear() + amount);
      break;
    default:
      return null;
  }

  return date.toISOString();
};

const defaultRuleForLevel = (importanceLevel: number) => {
  return getDefaultRetentionRules().find((rule) => rule.level === importanceLevel) ?? getDefaultRetentionRules()[0];
};

export const createManagedFile = (
  input: CreateManagedFileInput,
  rules: RetentionRule[] = getDefaultRetentionRules()
): ManagedFile => {
  const createdAt = input.createdAt ?? new Date().toISOString();
  const retentionRule =
    rules.find((rule) => rule.level === input.importanceLevel) ?? defaultRuleForLevel(input.importanceLevel);

  return {
    id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name: input.name.trim(),
    baseName: input.baseName?.trim() || input.name.trim(),
    finalName: input.finalName?.trim() || input.name.trim(),
    type: input.type,
    description: input.description?.trim() || undefined,
    importanceLevel: input.importanceLevel,
    createdAt,
    retentionUntil: calculateRetentionDate(createdAt, retentionRule),
    retentionRule,
    status: "active",
    driveFileId: null,
    webViewLink: null,
    creationMethod: input.creationMethod ?? "google_editor_frontend",
    automationStatus: input.automationStatus ?? "pending"
  };
};

export const updateFileImportance = (
  fileId: string,
  newImportanceLevel: number,
  files: ManagedFile[],
  rules: RetentionRule[]
): ManagedFile[] => {
  return files.map((file) => {
    if (file.id !== fileId) {
      return file;
    }

    const retentionRule = rules.find((rule) => rule.level === newImportanceLevel) ?? defaultRuleForLevel(newImportanceLevel);
    return {
      ...file,
      importanceLevel: newImportanceLevel,
      retentionRule,
      retentionUntil: calculateRetentionDate(file.createdAt, retentionRule)
    };
  });
};

export const getExpiringSoonFiles = (files: ManagedFile[], days = 30): ManagedFile[] => {
  const now = new Date();
  const threshold = new Date();
  threshold.setDate(now.getDate() + days);

  return files.filter((file) => {
    if (!file.retentionUntil) {
      return false;
    }

    const retentionDate = new Date(file.retentionUntil);
    return retentionDate >= now && retentionDate <= threshold;
  });
};

export const validateRetentionRules = (rules: RetentionRule[]) => {
  if (rules.length !== 10) {
    return "Exactly 10 retention rules are required.";
  }

  for (const rule of rules) {
    if (rule.level < 1 || rule.level > 10) {
      return "Importance levels must stay between 1 and 10.";
    }

    if (rule.unit === "forever") {
      continue;
    }

    if (rule.value === null || rule.value <= 0) {
      return `Retention value for level ${rule.level} must be positive.`;
    }
  }

  return null;
};
