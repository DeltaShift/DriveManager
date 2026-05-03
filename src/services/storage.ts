import type {
  DeletionLog,
  FilenameSettings,
  ManagedFile,
  PendingAutomationJob,
  PendingDeleteJob,
  RetentionRule
} from "../types";
import { extensionStorage } from "../utils/browser";
import {
  DELETION_LOGS_KEY,
  FILENAME_SETTINGS_KEY,
  MANAGED_FILES_KEY,
  PENDING_AUTOMATION_JOB_KEY,
  PENDING_DELETE_JOB_KEY,
  RETENTION_RULES_KEY,
  getDefaultFilenameSettings,
  getDefaultRetentionRules,
  validateRetentionRules
} from "./retention";

export const resetRetentionRules = async (): Promise<RetentionRule[]> => {
  const rules = getDefaultRetentionRules();
  await extensionStorage.set(RETENTION_RULES_KEY, rules);
  return rules;
};

export const saveRetentionRules = async (rules: RetentionRule[]): Promise<void> => {
  const error = validateRetentionRules(rules);
  if (error) {
    throw new Error(error);
  }

  await extensionStorage.set(RETENTION_RULES_KEY, rules);
};

export const loadRetentionRules = async (): Promise<RetentionRule[]> => {
  const stored = await extensionStorage.get<RetentionRule[]>(RETENTION_RULES_KEY, []);
  if (stored.length === 10 && !validateRetentionRules(stored)) {
    return stored;
  }

  return resetRetentionRules();
};

export const saveManagedFiles = async (files: ManagedFile[]): Promise<void> => {
  await extensionStorage.set(MANAGED_FILES_KEY, files);
};

export const loadManagedFiles = async (): Promise<ManagedFile[]> => {
  const stored = await extensionStorage.get<ManagedFile[]>(MANAGED_FILES_KEY, []);
  return stored.map((file) => ({
    ...file,
    baseName: file.baseName ?? file.name,
    finalName: file.finalName ?? file.name,
    driveFileId: file.driveFileId ?? null,
    webViewLink: file.webViewLink ?? null,
    creationMethod: file.creationMethod ?? "google_editor_frontend",
    automationStatus: file.automationStatus ?? "pending",
    lastDeletionAttempt: file.lastDeletionAttempt ?? undefined
  }));
};

export const saveFilenameSettings = async (settings: FilenameSettings): Promise<void> => {
  await extensionStorage.set(FILENAME_SETTINGS_KEY, settings);
};

export const loadFilenameSettings = async (): Promise<FilenameSettings> => {
  const stored = await extensionStorage.get<FilenameSettings>(FILENAME_SETTINGS_KEY, getDefaultFilenameSettings());
  return {
    ...getDefaultFilenameSettings(),
    ...stored
  };
};

export const savePendingAutomationJob = async (job: PendingAutomationJob): Promise<void> => {
  await extensionStorage.set(PENDING_AUTOMATION_JOB_KEY, job);
};

export const loadPendingAutomationJob = async (): Promise<PendingAutomationJob | null> => {
  return extensionStorage.get<PendingAutomationJob | null>(PENDING_AUTOMATION_JOB_KEY, null);
};

export const clearPendingAutomationJob = async (jobId?: string): Promise<void> => {
  const current = await loadPendingAutomationJob();
  if (!current || (jobId && current.id !== jobId)) {
    return;
  }
  await extensionStorage.remove(PENDING_AUTOMATION_JOB_KEY);
};

export const savePendingDeleteJob = async (job: PendingDeleteJob): Promise<void> => {
  await extensionStorage.set(PENDING_DELETE_JOB_KEY, job);
};

export const loadPendingDeleteJob = async (): Promise<PendingDeleteJob | null> => {
  return extensionStorage.get<PendingDeleteJob | null>(PENDING_DELETE_JOB_KEY, null);
};

export const clearPendingDeleteJob = async (jobId?: string): Promise<void> => {
  const current = await loadPendingDeleteJob();
  if (!current || (jobId && current.id !== jobId)) {
    return;
  }
  await extensionStorage.remove(PENDING_DELETE_JOB_KEY);
};

export const loadDeletionLogs = async (): Promise<DeletionLog[]> => {
  return extensionStorage.get<DeletionLog[]>(DELETION_LOGS_KEY, []);
};

export const saveDeletionLogs = async (logs: DeletionLog[]): Promise<void> => {
  await extensionStorage.set(DELETION_LOGS_KEY, logs);
};
