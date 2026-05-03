import type { FilenameSettings, FileType, ManagedFile, PendingAutomationJob, PendingDeleteJob, RetentionRule } from "../types";
import { buildFinalFileName } from "./fileNameTemplate";
import { calculateRetentionDate, createManagedFile } from "./retention";
import {
  loadManagedFiles,
  saveManagedFiles
} from "./storage";
import { extensionRuntime } from "../utils/browser";
import {
  clearPendingAutomationJob,
  createPendingAutomationJob,
  createPendingDeleteJob,
  savePendingAutomationJob,
  savePendingDeleteJob
} from "./automationJobs";
import { appendDeletionLog, createDeletionLogFromJob } from "./deletionLogs";

export const createUrlByType: Record<FileType, string> = {
  doc: "https://docs.google.com/document/create",
  sheet: "https://docs.google.com/spreadsheets/create",
  slide: "https://docs.google.com/presentation/create",
  folder: "https://drive.google.com/drive/my-drive"
};

export const createManagedFileFromAutomationJob = (
  job: PendingAutomationJob,
  status: ManagedFile["status"],
  automationStatus: ManagedFile["automationStatus"]
): ManagedFile => {
  const file = createManagedFile({
    name: job.baseName,
    baseName: job.baseName,
    finalName: job.finalName,
    type: job.type,
    description: job.description,
    importanceLevel: job.importanceLevel,
    createdAt: job.createdAt,
    creationMethod: job.creationMethod ?? "google_editor_frontend",
    automationStatus: automationStatus === "failed" ? "manual_required" : automationStatus
  }, [job.retentionRule]);

  return {
    ...file,
    id: job.id,
    retentionRule: job.retentionRule,
    retentionUntil: job.retentionUntil ?? calculateRetentionDate(job.createdAt, job.retentionRule),
    status,
    automationStatus: automationStatus === "failed" ? "manual_required" : automationStatus
  };
};

export const startFrontendCreateFlow = async (input: {
  type: FileType;
  baseName: string;
  description?: string;
  importanceLevel: number;
  retentionRule: RetentionRule;
  retentionUntil: string | null;
  filenameSettings: FilenameSettings;
  creationMethod?: ManagedFile["creationMethod"];
}) => {
  const finalName = buildFinalFileName(
    input.baseName,
    input.importanceLevel,
    input.retentionUntil,
    input.filenameSettings
  );

  const tabId = await extensionRuntime.createTab(createUrlByType[input.type]);
  const job = createPendingAutomationJob({
    type: input.type,
    baseName: input.baseName,
    finalName,
    importanceLevel: input.importanceLevel,
    description: input.description,
    retentionRule: input.retentionRule,
    retentionUntil: input.retentionUntil,
    tabId: tabId ?? undefined,
    creationMethod: input.creationMethod ?? "google_editor_frontend"
  });

  await savePendingAutomationJob(job);
  return job;
};

export const startFrontendDeleteFlow = async (file: ManagedFile) => {
  const job = createPendingDeleteJob({
    importanceLevel: file.importanceLevel,
    files: [
      {
        managedFileId: file.id,
        finalName: file.finalName
      }
    ]
  });
  const tabId = await extensionRuntime.createTab(`https://drive.google.com/drive/search?q=${encodeURIComponent(file.finalName)}`);
  const nextJob: PendingDeleteJob = {
    ...job,
    tabId: tabId ?? undefined
  };
  await savePendingDeleteJob(nextJob);
  return nextJob;
};

export const completeAutomationJob = async (job: PendingAutomationJob, succeeded: boolean) => {
  const files = await loadManagedFiles();
  const nextFile = createManagedFileFromAutomationJob(
    job,
    succeeded ? "active" : "needs_manual_rename",
    succeeded ? "done" : "failed"
  );
  const existingIndex = files.findIndex((file) => file.id === job.id);
  const nextFiles = existingIndex >= 0 ? files.map((file) => (file.id === job.id ? nextFile : file)) : [nextFile, ...files];
  await saveManagedFiles(nextFiles);
  await clearPendingAutomationJob(job.id);
  return nextFile;
};

export const markAutomationJobRunning = async (job: PendingAutomationJob) => {
  await savePendingAutomationJob({
    ...job,
    status: "running"
  });
};

export const markAutomationJobFinished = async (job: PendingAutomationJob, succeeded: boolean) => {
  await savePendingAutomationJob({
    ...job,
    status: succeeded ? "done" : "failed"
  });
};

export const markDeleteJobRunning = async (job: PendingDeleteJob) => {
  await savePendingDeleteJob({
    ...job,
    status: "running"
  });
};

export const completeDeleteJob = async (job: PendingDeleteJob) => {
  await appendDeletionLog(createDeletionLogFromJob(job));
};
