export type FileType = "doc" | "sheet" | "slide" | "folder";

export type RetentionUnit = "days" | "weeks" | "months" | "years" | "forever";

export type RetentionAction = "delete" | "review" | "archive" | "keep";

export interface RetentionRule {
  level: number;
  label: string;
  value: number | null;
  unit: RetentionUnit;
  action: RetentionAction;
}

export interface ManagedFile {
  id: string;
  name: string;
  baseName: string;
  finalName: string;
  type: FileType;
  description?: string;
  importanceLevel: number;
  createdAt: string;
  retentionUntil: string | null;
  retentionRule: RetentionRule;
  status: "active" | "reviewed" | "expired" | "archived" | "needs_manual_rename" | "trashed";
  driveFileId: string | null;
  webViewLink: string | null;
  creationMethod: "drive_floating_ui" | "google_editor_frontend";
  automationStatus: "pending" | "done" | "failed" | "manual_required";
  lastDeletionAttempt?: string;
}

export interface CreateManagedFileInput {
  name: string;
  baseName?: string;
  finalName?: string;
  type: FileType;
  description?: string;
  importanceLevel: number;
  createdAt?: string;
  creationMethod?: ManagedFile["creationMethod"];
  automationStatus?: ManagedFile["automationStatus"];
}

export interface FilenameSettings {
  includeImportanceInName: boolean;
  filenameTemplate: string;
  includeRetentionDateInName: boolean;
}

export interface PendingAutomationJob {
  id: string;
  type: "doc" | "sheet" | "slide" | "folder";
  finalName: string;
  baseName: string;
  importanceLevel: number;
  createdAt: string;
  retentionUntil: string | null;
  status: "pending" | "running" | "done" | "failed";
  description?: string;
  retentionRule: RetentionRule;
  tabId?: number;
  creationMethod?: ManagedFile["creationMethod"];
}

export interface PendingDeleteJob {
  id: string;
  requestedAt: string;
  confirmedAt: string;
  importanceLevel: number;
  status: "pending" | "running" | "done" | "failed";
  currentIndex: number;
  tabId?: number;
  runningTabId?: number;
  currentPhase?: "searching" | "moving_to_trash" | "done" | "failed";
  files: Array<{
    managedFileId: string;
    finalName: string;
    result?: "moved_to_trash" | "not_found" | "multiple_matches" | "failed" | "skipped";
    error?: string;
  }>;
}

export interface DeletionLog {
  id: string;
  requestedAt: string;
  confirmedAt: string;
  importanceLevel: number;
  files: Array<{
    managedFileId: string;
    finalName: string;
    result: "moved_to_trash" | "not_found" | "multiple_matches" | "failed" | "skipped";
    error?: string;
  }>;
}

export interface StorageShape {
  retentionRules: RetentionRule[];
  managedFiles: ManagedFile[];
  filenameSettings: FilenameSettings;
}

export type FilterKey = "all" | "temporary" | "important" | "permanent" | "expiring";

export type SortKey = "createdAt" | "importanceLevel" | "retentionUntil";
