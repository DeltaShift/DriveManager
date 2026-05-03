import "./driveFloatingUi.css";

type FileType = "doc" | "sheet" | "slide" | "folder";
type RetentionUnit = "days" | "weeks" | "months" | "years" | "forever";
type RetentionAction = "delete" | "review" | "archive" | "keep";

interface RetentionRule {
  level: number;
  label: string;
  value: number | null;
  unit: RetentionUnit;
  action: RetentionAction;
}

interface FilenameSettings {
  includeImportanceInName: boolean;
  filenameTemplate: string;
  includeRetentionDateInName: boolean;
}

interface ManagedFile {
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

interface DeletionLog {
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

interface PendingDeleteJob {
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

const MANAGED_FILES_KEY = "drive-life-manager.managed-files";
const RETENTION_RULES_KEY = "drive-life-manager.retention-rules";
const FILENAME_SETTINGS_KEY = "drive-life-manager.filename-settings";
const PENDING_DELETE_JOB_KEY = "drive-life-manager.pending-delete-job";
const DELETION_LOGS_KEY = "drive-life-manager.deletion-logs";

const defaultRules: RetentionRule[] = [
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

const defaultFilenameSettings: FilenameSettings = {
  includeImportanceInName: true,
  filenameTemplate: "[IMP-{level}] {name}",
  includeRetentionDateInName: false
};

const styles = `
:host { all: initial; }
.dl-shell { position: fixed; right: 24px; bottom: 24px; z-index: 2147483647; font-family: Inter, system-ui, sans-serif; color: #111827; }
.dl-fab { display: inline-flex; align-items: center; gap: 10px; border: 0; border-radius: 999px; background: #111827; color: white; padding: 14px 18px; box-shadow: 0 18px 44px rgba(15,23,42,0.28); cursor: pointer; transition: transform 160ms ease, box-shadow 160ms ease; font: 600 14px/1 Inter, system-ui, sans-serif; }
.dl-fab:hover { transform: translateY(-1px); box-shadow: 0 22px 48px rgba(15,23,42,0.34); }
.dl-dot { width: 10px; height: 10px; border-radius: 999px; background: #34d399; box-shadow: 0 0 0 6px rgba(52,211,153,0.16); }
.dl-panel { position: fixed; right: 24px; bottom: 86px; width: 292px; border-radius: 24px; background: linear-gradient(180deg, #ffffff 0%, #f8fbf9 100%); border: 1px solid rgba(255,255,255,0.6); box-shadow: 0 28px 80px rgba(15,23,42,0.24); padding: 18px; }
.dl-panel-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; }
.dl-kicker { font-size: 11px; font-weight: 700; letter-spacing: 0.22em; text-transform: uppercase; color: #059669; }
.dl-title { margin: 8px 0 0; font-size: 18px; line-height: 1.2; font-weight: 700; color: #111827; }
.dl-copy { margin: 8px 0 0; font-size: 13px; line-height: 1.5; color: #4b5563; }
.dl-close { border: 0; background: transparent; color: #6b7280; font: 600 13px/1 Inter, system-ui, sans-serif; cursor: pointer; padding: 8px 10px; border-radius: 12px; }
.dl-close:hover { background: #eef2f7; }
.dl-action-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 16px; }
.dl-action { border: 1px solid #d1d5db; background: white; color: #111827; border-radius: 18px; padding: 14px; text-align: left; cursor: pointer; }
.dl-action strong { display: block; font: 700 14px/1.2 Inter, system-ui, sans-serif; }
.dl-action span { display: block; margin-top: 6px; font: 500 12px/1.4 Inter, system-ui, sans-serif; color: #6b7280; }
.dl-overlay { position: fixed; inset: 0; background: rgba(15,23,42,0.46); backdrop-filter: blur(8px); display: flex; align-items: center; justify-content: center; padding: 20px; }
.dl-modal { width: min(440px, calc(100vw - 24px)); max-height: min(88vh, 760px); overflow: auto; border-radius: 28px; background: linear-gradient(180deg, #ffffff 0%, #f8fbf9 100%); box-shadow: 0 28px 80px rgba(15,23,42,0.28); border: 1px solid rgba(255,255,255,0.6); }
.dl-modal-body { padding: 22px; }
.dl-head { display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; }
.dl-steps { display: flex; gap: 8px; margin-top: 16px; }
.dl-step { flex: 1; height: 6px; border-radius: 999px; background: #e5e7eb; }
.dl-step.is-active { background: #111827; }
.dl-block { margin-top: 18px; }
.dl-label { display: block; margin-bottom: 8px; font-size: 13px; font-weight: 600; color: #374151; }
.dl-chips, .dl-levels { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.dl-levels { grid-template-columns: repeat(5, minmax(0, 1fr)); }
.dl-chip, .dl-level { border: 1px solid #d1d5db; background: white; color: #111827; border-radius: 16px; padding: 12px; text-align: left; font: 600 13px/1.3 Inter, system-ui, sans-serif; cursor: pointer; }
.dl-chip.is-active, .dl-level.is-active { background: #111827; border-color: #111827; color: white; }
.dl-input, .dl-textarea { width: 100%; border: 1px solid #d1d5db; border-radius: 16px; padding: 12px 14px; font: 500 14px/1.4 Inter, system-ui, sans-serif; color: #111827; background: white; }
.dl-textarea { min-height: 96px; resize: vertical; }
.dl-slider-wrap { border: 1px solid #d1d5db; border-radius: 18px; background: #f9fafb; padding: 14px; }
.dl-slider-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
.dl-badge { display: inline-flex; align-items: center; border-radius: 999px; padding: 7px 10px; font-size: 12px; font-weight: 700; background: #dcfce7; color: #166534; }
.dl-preview { border-radius: 18px; padding: 14px; font-size: 13px; line-height: 1.5; }
.dl-preview.file { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
.dl-preview.retention { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
.dl-summary, .dl-list { border-radius: 18px; padding: 14px; background: #f9fafb; border: 1px solid #e5e7eb; }
.dl-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; font-size: 13px; color: #374151; }
.dl-row + .dl-row { margin-top: 10px; }
.dl-row strong { color: #111827; text-align: right; max-width: 210px; }
.dl-warning { border-radius: 18px; padding: 14px; background: #fffbeb; border: 1px solid #fcd34d; color: #92400e; font-size: 13px; line-height: 1.5; }
.dl-warning.danger { background: #fff1f2; border-color: #fecdd3; color: #9f1239; }
.dl-footer { display: flex; justify-content: space-between; gap: 10px; margin-top: 20px; }
.dl-btn { border: 0; border-radius: 16px; padding: 12px 16px; cursor: pointer; font: 700 13px/1 Inter, system-ui, sans-serif; }
.dl-btn.primary { background: #111827; color: white; }
.dl-btn.secondary { background: white; color: #111827; border: 1px solid #d1d5db; }
.dl-btn.ghost { background: transparent; color: #374151; }
.dl-btn.danger { background: #be123c; color: white; }
.dl-btn:disabled { opacity: 0.6; cursor: not-allowed; }
.dl-toggle { display: flex; align-items: center; justify-content: space-between; width: 100%; border: 1px solid #e5e7eb; border-radius: 16px; background: white; padding: 12px 14px; font: 600 13px/1.2 Inter, system-ui, sans-serif; color: #374151; cursor: pointer; }
.dl-toast-stack { position: fixed; right: 24px; bottom: 86px; display: flex; flex-direction: column; gap: 10px; z-index: 2147483647; }
.dl-toast { max-width: 320px; border-radius: 16px; padding: 12px 14px; box-shadow: 0 12px 28px rgba(15,23,42,0.18); font: 600 13px/1.45 Inter, system-ui, sans-serif; }
.dl-toast.info { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
.dl-toast.error { background: #fff1f2; color: #be123c; border: 1px solid #fecdd3; }
.dl-list-item { display: grid; grid-template-columns: 22px 1fr; gap: 10px; align-items: start; padding: 12px 0; border-bottom: 1px solid #e5e7eb; }
.dl-list-item:last-child { border-bottom: 0; padding-bottom: 0; }
.dl-list-item:first-child { padding-top: 0; }
.dl-meta { margin-top: 4px; font-size: 12px; line-height: 1.45; color: #6b7280; }
.dl-stats { display: grid; gap: 10px; margin-top: 14px; }
.dl-check { display: flex; align-items: center; gap: 10px; font-size: 13px; color: #374151; }
.dl-report-item { padding: 10px 0; border-bottom: 1px solid #e5e7eb; }
.dl-report-item:last-child { border-bottom: 0; padding-bottom: 0; }
`;

type CreateStep = 1 | 2 | 3;
type DeleteStep = "pick_level" | "pick_files" | "confirm" | "running" | "report";

const state = {
  panelOpen: false,
  activeModal: null as null | "create" | "delete",
  createStep: 1 as CreateStep,
  deleteStep: "pick_level" as DeleteStep,
  noteOpen: false,
  isSubmitting: false,
  form: {
    type: "doc" as FileType,
    name: "",
    description: "",
    importanceLevel: 5
  },
  rules: defaultRules,
  filenameSettings: defaultFilenameSettings,
  toasts: [] as Array<{ id: string; tone: "info" | "error"; message: string }>,
  deleteLevel: null as number | null,
  deleteCandidates: [] as ManagedFile[],
  deleteSelectedIds: [] as string[],
  deleteConfirmChecked: false,
  deleteConfirmText: "",
  deleteJobId: null as string | null,
  deleteReport: null as DeletionLog | null,
  deleteQueue: null as PendingDeleteJob | null
};

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

const sendRuntimeMessage = <T,>(message: unknown) =>
  new Promise<T>((resolve, reject) => {
    try {
      chrome.runtime.sendMessage(message, (response) => {
        const runtimeError = chrome.runtime.lastError;
        if (runtimeError) {
          reject(new Error(runtimeError.message));
          return;
        }
        resolve(response as T);
      });
    } catch (error) {
      reject(error);
    }
  });

const formatDate = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value))
    : "Forever";

const describeRetentionRule = (rule: RetentionRule) => {
  if (rule.unit === "forever" || rule.value === null) {
    return rule.action === "keep" ? "Keep forever" : `${rule.action} forever`;
  }
  const unit = rule.value === 1 ? rule.unit.slice(0, -1) : rule.unit;
  return `${rule.action} after ${rule.value} ${unit}`;
};

const calculateRetentionDate = (createdAt: string, rule: RetentionRule) => {
  if (rule.unit === "forever" || rule.value === null) {
    return null;
  }

  const date = new Date(createdAt);
  const amount = rule.value;
  if (rule.unit === "days") {
    date.setDate(date.getDate() + amount);
  } else if (rule.unit === "weeks") {
    date.setDate(date.getDate() + amount * 7);
  } else if (rule.unit === "months") {
    date.setMonth(date.getMonth() + amount);
  } else if (rule.unit === "years") {
    date.setFullYear(date.getFullYear() + amount);
  }
  return date.toISOString();
};

const loadStorageValue = <T,>(key: string, fallback: T) =>
  new Promise<T>((resolve) => {
    chrome.storage.local.get(key, (result) => {
      resolve((result[key] as T | undefined) ?? fallback);
    });
  });

const saveStorageValue = <T,>(key: string, value: T) =>
  new Promise<void>((resolve) => {
    chrome.storage.local.set({ [key]: value }, () => resolve());
  });

const buildFinalFileName = (baseName: string, level: number, retentionDate: string | null, settings: FilenameSettings) => {
  const name = baseName.trim();
  const tokens = {
    "{name}": name,
    "{level}": String(level),
    "{retentionDate}": retentionDate ? formatDate(retentionDate) : "Forever"
  };

  let template = settings.filenameTemplate || "{name}";
  if (!settings.includeImportanceInName) {
    template = template
      .replace(/\[?IMP-\{level\}\]?\s*/gi, "")
      .replace(/\s*-\s*Importance\s*\{level\}/gi, "")
      .replace(/\s*\[?Importance\s*\{level\}\]?/gi, "");
  }
  if (!settings.includeRetentionDateInName) {
    template = template
      .replace(/\[?Review\s*\{retentionDate\}\]?\s*/gi, "")
      .replace(/\s*\{retentionDate\}\s*/gi, "");
  }

  let output = template;
  for (const [token, value] of Object.entries(tokens)) {
    output = output.split(token).join(value);
  }
  return output.replace(/\s{2,}/g, " ").trim() || name;
};

const selectedRule = () => state.rules.find((rule) => rule.level === state.form.importanceLevel) ?? state.rules[0];
const createRetentionDate = () => calculateRetentionDate(new Date().toISOString(), selectedRule());
const finalName = () => buildFinalFileName(state.form.name, state.form.importanceLevel, createRetentionDate(), state.filenameSettings);

const pushToast = (message: string, tone: "info" | "error" = "info") => {
  const id = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
  state.toasts.push({ id, tone, message });
  render();
  window.setTimeout(() => {
    state.toasts = state.toasts.filter((toast) => toast.id !== id);
    render();
  }, 4200);
};

const loadManagedFiles = () => loadStorageValue<ManagedFile[]>(MANAGED_FILES_KEY, []);
const saveManagedFiles = (files: ManagedFile[]) => saveStorageValue(MANAGED_FILES_KEY, files);

const syncDeleteStateFromStorage = async () => {
  const queue = await loadStorageValue<PendingDeleteJob | null>(PENDING_DELETE_JOB_KEY, null);
  state.deleteQueue = queue;
  if (queue && (queue.status === "done" || queue.status === "failed")) {
    const logs = await loadStorageValue<DeletionLog[]>(DELETION_LOGS_KEY, []);
    state.deleteReport = logs.find((log) => log.id === queue.id) ?? null;
    if (state.activeModal === "delete" && state.deleteJobId === queue.id) {
      state.deleteStep = "report";
      state.isSubmitting = false;
    }
  }
};

const createManagedFileRecord = (
  status: ManagedFile["status"],
  automationStatus: ManagedFile["automationStatus"]
): ManagedFile => {
  const rule = selectedRule();
  return {
    id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
    name: state.form.name.trim(),
    baseName: state.form.name.trim(),
    finalName: finalName(),
    type: state.form.type,
    description: state.form.description.trim() || undefined,
    importanceLevel: state.form.importanceLevel,
    createdAt: new Date().toISOString(),
    retentionUntil: createRetentionDate(),
    retentionRule: rule,
    status,
    driveFileId: null,
    webViewLink: null,
    creationMethod: "drive_floating_ui",
    automationStatus
  };
};

const simulateClick = (element: HTMLElement | HTMLInputElement) => {
  element.scrollIntoView({ block: "center", inline: "center" });
  element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  element.click();
};

const isVisible = (element: Element | null) => {
  if (!(element instanceof HTMLElement)) {
    return false;
  }
  const style = window.getComputedStyle(element);
  return style.display !== "none" && style.visibility !== "hidden" && element.offsetParent !== null;
};

const findWithRetry = async (selectors: string[], timeout = 12000): Promise<HTMLElement | HTMLInputElement | null> => {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeout) {
    for (const selector of selectors) {
      const match = document.querySelector(selector);
      if (match && isVisible(match)) {
        return match as HTMLElement | HTMLInputElement;
      }
    }
    await wait(250);
  }
  return null;
};

const setInputValue = (input: HTMLInputElement, value: string) => {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
};

const createDriveFolder = async (folderName: string) => {
  const newButton = await findWithRetry([
    "[aria-label*='New' i]",
    "button[aria-label*='New' i]",
    "[role='button'][aria-label*='New' i]"
  ]);

  if (!newButton) {
    return { success: false, error: `Please click New -> Folder and use this name: ${folderName}` };
  }

  simulateClick(newButton);
  await wait(400);

  const folderItem = await findWithRetry([
    "[role='menuitem'][aria-label*='Folder' i]",
    "[role='menuitem'][data-tooltip*='Folder' i]"
  ], 5000);

  if (!folderItem) {
    return { success: false, error: `Please click New -> Folder and use this name: ${folderName}` };
  }

  simulateClick(folderItem);
  await wait(400);

  const input = await findWithRetry([
    "input[aria-label*='Folder name' i]",
    "input[placeholder*='Folder name' i]",
    "[role='dialog'] input[type='text']"
  ], 6000);

  if (!(input instanceof HTMLInputElement)) {
    return { success: false, error: `Please click New -> Folder and use this name: ${folderName}` };
  }

  setInputValue(input, folderName);
  await wait(250);

  const createButton = await findWithRetry([
    "[role='dialog'] button[jsname]",
    "button[aria-label*='Create' i]"
  ], 5000);

  if (!createButton) {
    return { success: false, error: `Please click New -> Folder and use this name: ${folderName}` };
  }

  simulateClick(createButton);
  await wait(800);
  return { success: true };
};

const startFolderFlow = async () => {
  const result = await createDriveFolder(finalName());
  const files = await loadManagedFiles();
  const file = createManagedFileRecord(result.success ? "active" : "needs_manual_rename", result.success ? "done" : "manual_required");
  await saveManagedFiles([file, ...files]);

  if (!result.success && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(finalName());
    } catch {
      // Ignore clipboard errors.
    }
  }

  pushToast(
    result.success
      ? "Folder creation attempted in Google Drive."
      : result.error ?? `Please click New -> Folder and use this name: ${finalName()}`,
    result.success ? "info" : "error"
  );
};

const closeAll = () => {
  if (state.isSubmitting) {
    return;
  }
  state.activeModal = null;
  state.panelOpen = false;
  state.createStep = 1;
  state.deleteStep = "pick_level";
  state.noteOpen = false;
  render();
};

const startCreateFlow = () => {
  state.activeModal = "create";
  state.createStep = 1;
  state.noteOpen = false;
  render();
};

const startDeleteFlow = async () => {
  state.activeModal = "delete";
  state.deleteStep = "pick_level";
  state.deleteLevel = null;
  state.deleteCandidates = [];
  state.deleteSelectedIds = [];
  state.deleteConfirmChecked = false;
  state.deleteConfirmText = "";
  state.deleteReport = null;
  state.deleteJobId = null;
  render();
};

const continueCreate = () => {
  if (!state.form.name.trim()) {
    pushToast("File name is required.", "error");
    return;
  }
  state.createStep = Math.min(3, state.createStep + 1) as CreateStep;
  render();
};

const confirmAndCreate = async () => {
  if (!state.form.name.trim()) {
    pushToast("File name is required.", "error");
    return;
  }

  state.isSubmitting = true;
  render();

  try {
    if (state.form.type === "folder") {
      await startFolderFlow();
    } else {
      const response = await chrome.runtime.sendMessage({
        type: "drive-life:start-create-flow",
        payload: {
          type: state.form.type,
          baseName: state.form.name,
          description: state.form.description,
          importanceLevel: state.form.importanceLevel,
          retentionRule: selectedRule(),
          retentionUntil: createRetentionDate(),
          filenameSettings: state.filenameSettings
        }
      }) as { ok: boolean; error?: string };

      if (!response?.ok) {
        throw new Error(response?.error || "Unable to start Google create flow.");
      }
    }

    state.activeModal = null;
    state.panelOpen = false;
    state.createStep = 1;
    state.noteOpen = false;
    pushToast("Opening Google editor. Rename automation will run after load.");
  } catch (error) {
    pushToast(error instanceof Error ? error.message : "Unable to start Google create flow.", "error");
  } finally {
    state.isSubmitting = false;
    render();
  }
};

const loadDeleteCandidatesForLevel = async (level: number) => {
  const files = await loadManagedFiles();
  const candidates = files.filter((file) => file.importanceLevel === level && file.status !== "trashed");
  const now = Date.now();
  state.deleteLevel = level;
  state.deleteCandidates = candidates;
  state.deleteSelectedIds = candidates
    .filter((file) => file.retentionUntil && new Date(file.retentionUntil).getTime() <= now)
    .map((file) => file.id);
  state.deleteStep = "pick_files";
  render();
};

const selectedDeleteFiles = () => state.deleteCandidates.filter((file) => state.deleteSelectedIds.includes(file.id));

const toggleDeleteSelection = (fileId: string) => {
  state.deleteSelectedIds = state.deleteSelectedIds.includes(fileId)
    ? state.deleteSelectedIds.filter((id) => id !== fileId)
    : [...state.deleteSelectedIds, fileId];
  render();
};

const continueDelete = () => {
  if (!state.deleteLevel) {
    pushToast("Select an importance level first.", "error");
    return;
  }

  if (!state.deleteSelectedIds.length) {
    pushToast("Select at least one tracked file for deletion.", "error");
    return;
  }

  state.deleteStep = "confirm";
  render();
};

const confirmDelete = async () => {
  if (!state.deleteLevel) {
    pushToast("Select an importance level first.", "error");
    return;
  }

  if (!state.deleteConfirmChecked || state.deleteConfirmText !== "DELETE") {
    pushToast("Confirm the warning and type DELETE to continue.", "error");
    return;
  }

  state.isSubmitting = true;
  state.deleteStep = "running";
  render();

  try {
    const response = await chrome.runtime.sendMessage({
      type: "START_DELETE_IN_CURRENT_TAB",
      importanceLevel: state.deleteLevel,
      files: state.deleteSelectedIds
    }) as { ok: boolean; error?: string; result?: { jobId?: string } };

    if (!response?.ok || !response.result?.jobId) {
      throw new Error(response?.error || "Unable to start delete flow.");
    }

    state.deleteJobId = response.result.jobId;
    state.panelOpen = false;
    pushToast("Deletion is running in this Drive tab. Keep this tab open while Drive search pages load.", "info");
  } catch (error) {
    state.isSubmitting = false;
    state.deleteStep = "confirm";
    render();
    pushToast(error instanceof Error ? error.message : "Unable to start delete flow.", "error");
  }
};

const openDashboard = () => {
  void sendRuntimeMessage<{ ok?: boolean; error?: string }>({
    type: "OPEN_TAB",
    url: chrome.runtime.getURL("dashboard.html")
  }).catch((error) => {
    pushToast(error instanceof Error ? error.message : "Unable to open dashboard.", "error");
  });
};

const openSettings = () => {
  chrome.runtime.openOptionsPage();
};

const openDeleteReport = async () => {
  await syncDeleteStateFromStorage();
  if (!state.deleteQueue || !(state.deleteQueue.status === "done" || state.deleteQueue.status === "failed")) {
    pushToast("Deletion report is not ready yet.", "error");
    return;
  }
  state.activeModal = "delete";
  state.panelOpen = false;
  state.deleteJobId = state.deleteQueue.id;
  state.deleteLevel = state.deleteQueue.importanceLevel;
  state.deleteStep = "report";
  render();
};

const renderActionPanel = () => {
  if (!state.panelOpen) {
    return "";
  }

  return `
    <div class="dl-panel">
      <div class="dl-panel-head">
        <div>
          <div class="dl-kicker">Drive Life Manager</div>
          <h2 class="dl-title">Actions</h2>
          <p class="dl-copy">Choose a safe Drive action. Nothing starts until you click an option.</p>
        </div>
        <button class="dl-close" data-action="close-panel">Close</button>
      </div>
      <div class="dl-action-grid">
        <button class="dl-action" data-action="create"><strong>Create</strong><span>Create and rename a tracked file</span></button>
        <button class="dl-action" data-action="delete-importance"><strong>Delete by importance</strong><span>Move selected tracked files to Trash</span></button>
        <button class="dl-action" data-action="dashboard"><strong>Dashboard</strong><span>Review tracked files and statuses</span></button>
        <button class="dl-action" data-action="settings"><strong>Settings</strong><span>Update filename template and retention rules</span></button>
      </div>
    </div>
  `;
};

const renderCreateModal = () => {
  if (state.activeModal !== "create") {
    return "";
  }

  return `
    <div class="dl-overlay" role="dialog" aria-modal="true">
      <div class="dl-modal">
        <div class="dl-modal-body">
          <div class="dl-head">
            <div>
              <div class="dl-kicker">Drive Life Manager</div>
              <h2 class="dl-title">${state.createStep === 1 ? "Create details" : state.createStep === 2 ? "Importance" : "Confirm"}</h2>
              <p class="dl-copy">${state.createStep === 3 ? "This will open Google’s official creation page and try to rename the file automatically." : "Configure the file details before creating anything in Google Drive."}</p>
            </div>
            <button class="dl-close" data-action="close-modal">Close</button>
          </div>
          <div class="dl-steps">
            <div class="dl-step ${state.createStep >= 1 ? "is-active" : ""}"></div>
            <div class="dl-step ${state.createStep >= 2 ? "is-active" : ""}"></div>
            <div class="dl-step ${state.createStep >= 3 ? "is-active" : ""}"></div>
          </div>
          ${state.createStep === 1 ? `
            <div class="dl-block">
              <div class="dl-label">File type</div>
              <div class="dl-chips">
                ${(["doc", "sheet", "slide", "folder"] as FileType[]).map((type) => `
                  <button class="dl-chip ${state.form.type === type ? "is-active" : ""}" data-type="${type}">
                    ${type === "doc" ? "Doc" : type === "sheet" ? "Sheet" : type === "slide" ? "Slide" : "Folder"}
                  </button>
                `).join("")}
              </div>
            </div>
            <div class="dl-block">
              <label class="dl-label" for="dl-base-name">File name</label>
              <input id="dl-base-name" class="dl-input" value="${state.form.name.replace(/"/g, "&quot;")}" placeholder="Quarterly Plan" />
            </div>
            <div class="dl-block">
              <button class="dl-toggle" data-action="toggle-note">
                <span>Optional description</span>
                <span>${state.noteOpen ? "-" : "+"}</span>
              </button>
              ${state.noteOpen ? `<div style="margin-top:10px"><textarea id="dl-description" class="dl-textarea" placeholder="Add context for retention tracking">${state.form.description}</textarea></div>` : ""}
            </div>
          ` : ""}
          ${state.createStep === 2 ? `
            <div class="dl-block">
              <label class="dl-label" for="dl-importance">Importance level</label>
              <div class="dl-slider-wrap">
                <div class="dl-slider-head">
                  <strong>Level ${state.form.importanceLevel}</strong>
                  <span class="dl-badge">${selectedRule().label}</span>
                </div>
                <input id="dl-importance" min="1" max="10" step="1" type="range" value="${state.form.importanceLevel}" style="width:100%" />
              </div>
            </div>
            <div class="dl-block">
              <div class="dl-preview file">
                <strong>Generated file name preview</strong>
                <div style="margin-top:8px;word-break:break-word">${finalName() || "Enter a file name first."}</div>
              </div>
            </div>
            <div class="dl-block">
              <div class="dl-preview retention">
                <strong>Retention date preview</strong>
                <div style="margin-top:8px">${formatDate(createRetentionDate())}</div>
              </div>
            </div>
          ` : ""}
          ${state.createStep === 3 ? `
            <div class="dl-block">
              <div class="dl-summary">
                <div class="dl-row"><span>Final file name</span><strong>${finalName()}</strong></div>
                <div class="dl-row"><span>File type</span><strong>${state.form.type}</strong></div>
                <div class="dl-row"><span>Importance</span><strong>Level ${state.form.importanceLevel}</strong></div>
                <div class="dl-row"><span>Retention date</span><strong>${formatDate(createRetentionDate())}</strong></div>
                <div class="dl-row"><span>Retention rule</span><strong>${describeRetentionRule(selectedRule())}</strong></div>
              </div>
            </div>
            <div class="dl-block">
              <div class="dl-warning">This will open Google’s official creation page and try to rename the file automatically.</div>
            </div>
          ` : ""}
          <div class="dl-footer">
            <button class="dl-btn ghost" data-action="close-modal">Cancel</button>
            <div style="display:flex;gap:10px">
              ${state.createStep > 1 ? `<button class="dl-btn secondary" data-action="create-back">Back</button>` : ""}
              ${state.createStep < 3 ? `<button class="dl-btn primary" data-action="create-next">Next</button>` : `<button class="dl-btn primary" data-action="create-confirm" ${state.isSubmitting ? "disabled" : ""}>${state.isSubmitting ? "Working..." : "Confirm and create"}</button>`}
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
};

const renderDeleteModal = () => {
  if (state.activeModal !== "delete") {
    return "";
  }

  const selectedFiles = selectedDeleteFiles();
  const report = state.deleteReport;

  return `
    <div class="dl-overlay" role="dialog" aria-modal="true">
      <div class="dl-modal">
        <div class="dl-modal-body">
          <div class="dl-head">
            <div>
              <div class="dl-kicker">Drive Life Manager</div>
              <h2 class="dl-title">Delete by importance</h2>
              <p class="dl-copy">Only tracked files can be selected. Files are moved to Trash only after explicit confirmation.</p>
            </div>
            <button class="dl-close" data-action="close-modal">Close</button>
          </div>

          ${state.deleteStep === "pick_level" ? `
            <div class="dl-block">
              <label class="dl-label">Which importance level do you want to delete?</label>
              <div class="dl-levels">
                ${Array.from({ length: 10 }, (_, index) => {
                  const level = index + 1;
                  return `<button class="dl-level ${state.deleteLevel === level ? "is-active" : ""}" data-level="${level}">${level}</button>`;
                }).join("")}
              </div>
            </div>
          ` : ""}

          ${state.deleteStep === "pick_files" ? `
            <div class="dl-block">
              <div class="dl-summary">
                <div class="dl-row"><span>Importance level</span><strong>${state.deleteLevel}</strong></div>
                <div class="dl-row"><span>Matching tracked files</span><strong>${state.deleteCandidates.length}</strong></div>
                <div class="dl-row"><span>Selected for deletion</span><strong>${selectedFiles.length}</strong></div>
              </div>
            </div>
            <div class="dl-block">
              <div class="dl-list">
                ${state.deleteCandidates.length ? state.deleteCandidates.map((file) => `
                  <label class="dl-list-item">
                    <input type="checkbox" data-delete-file="${file.id}" ${state.deleteSelectedIds.includes(file.id) ? "checked" : ""} />
                    <span>
                      <strong>${file.finalName}</strong>
                      <span class="dl-meta">${file.type} · Created ${formatDate(file.createdAt)} · Retention ${formatDate(file.retentionUntil)} · Status ${file.status}</span>
                    </span>
                  </label>
                `).join("") : `<div class="dl-meta">No tracked files match this importance level.</div>`}
              </div>
            </div>
            <div class="dl-block">
              <div class="dl-warning danger">This will search Google Drive and move selected matching files to Trash. Files are not permanently deleted.</div>
            </div>
          ` : ""}

          ${state.deleteStep === "confirm" ? `
            <div class="dl-block">
              <div class="dl-summary">
                <div class="dl-row"><span>Selected importance level</span><strong>${state.deleteLevel}</strong></div>
                <div class="dl-row"><span>Matching local files</span><strong>${state.deleteCandidates.length}</strong></div>
                <div class="dl-row"><span>Selected for deletion</span><strong>${selectedFiles.length}</strong></div>
              </div>
            </div>
            <div class="dl-block">
              <div class="dl-list">
                ${selectedFiles.map((file) => `<div class="dl-report-item"><strong>${file.finalName}</strong><div class="dl-meta">${file.type} · ${file.status}</div></div>`).join("")}
              </div>
            </div>
            <div class="dl-block">
              <div class="dl-warning danger">Only exact unique matches will be moved to Trash. If Google Drive search is ambiguous, the extension will stop and ask you to delete manually.</div>
            </div>
            <div class="dl-block">
              <div class="dl-warning">Deletion will run in this current Google Drive tab. The page may navigate through search results while files are moved to Trash. Keep this Drive tab open while deletion runs.</div>
            </div>
            <div class="dl-block dl-stats">
              <label class="dl-check">
                <input type="checkbox" id="dl-delete-check" ${state.deleteConfirmChecked ? "checked" : ""} />
                <span>I understand this will move files to Trash</span>
              </label>
              <div>
                <label class="dl-label" for="dl-delete-text">Type DELETE to confirm</label>
                <input id="dl-delete-text" class="dl-input" value="${state.deleteConfirmText.replace(/"/g, "&quot;")}" />
              </div>
            </div>
          ` : ""}

          ${state.deleteStep === "running" ? `
            <div class="dl-block">
              <div class="dl-warning">Deletion queue is running in this current Drive tab. The page may navigate through search results while each selected tracked file is checked and moved to Trash only when an exact unique match is found.</div>
            </div>
          ` : ""}

          ${state.deleteStep === "report" && report ? `
            <div class="dl-block">
              <div class="dl-summary">
                <div class="dl-row"><span>Importance level</span><strong>${report.importanceLevel}</strong></div>
                <div class="dl-row"><span>Files processed</span><strong>${report.files.length}</strong></div>
              </div>
            </div>
            <div class="dl-block">
              <div class="dl-list">
                ${report.files.map((file) => `<div class="dl-report-item"><strong>${file.finalName}</strong><div class="dl-meta">${file.result}${file.error ? ` · ${file.error}` : ""}</div></div>`).join("")}
              </div>
            </div>
          ` : ""}

          <div class="dl-footer">
            <button class="dl-btn ghost" data-action="close-modal">Close</button>
            <div style="display:flex;gap:10px">
              ${state.deleteStep === "pick_files" || state.deleteStep === "confirm" ? `<button class="dl-btn secondary" data-action="delete-back">Back</button>` : ""}
              ${state.deleteStep === "pick_level" ? `<button class="dl-btn primary" data-action="delete-level-next">Next</button>` : ""}
              ${state.deleteStep === "pick_files" ? `<button class="dl-btn primary" data-action="delete-files-next">Review deletion</button>` : ""}
              ${state.deleteStep === "confirm" ? `<button class="dl-btn danger" data-action="delete-confirm" ${state.isSubmitting ? "disabled" : ""}>${state.isSubmitting ? "Starting..." : "Start deletion in this tab"}</button>` : ""}
              ${state.deleteStep === "report" ? `<button class="dl-btn primary" data-action="delete-done">Done</button>` : ""}
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
};

const renderDeleteQueuePill = () => {
  if (!state.deleteQueue) {
    return "";
  }

  if (state.deleteQueue.status === "running" || state.deleteQueue.status === "pending") {
    const current = Math.min(state.deleteQueue.currentIndex + 1, state.deleteQueue.files.length);
    const phase = state.deleteQueue.currentPhase === "moving_to_trash" ? "moving to trash" : "searching";
    return `<button class="dl-toast info" data-action="open-delete-progress">Drive Life: deleting ${current} of ${state.deleteQueue.files.length} (${phase})</button>`;
  }

  if (state.deleteQueue.status === "done" || state.deleteQueue.status === "failed") {
    return `<button class="dl-toast info" data-action="open-delete-report">Deletion report ready</button>`;
  }

  return "";
};

const renderHtml = () => `
  <div class="dl-shell">
    <div class="dl-toast-stack" aria-live="polite">
      ${renderDeleteQueuePill()}
      ${state.toasts.map((toast) => `<div class="dl-toast ${toast.tone}">${toast.message}</div>`).join("")}
    </div>
    ${renderActionPanel()}
    <button aria-label="Open Drive Life action panel" class="dl-fab" data-action="toggle-panel">
      <span class="dl-dot"></span>
      <span>Drive Life</span>
    </button>
  </div>
  ${renderCreateModal()}
  ${renderDeleteModal()}
`;

let container: HTMLElement | null = null;

const bindEvents = () => {
  if (!container) {
    return;
  }

  container.querySelector("[data-action='toggle-panel']")?.addEventListener("click", () => {
    state.panelOpen = !state.panelOpen;
    if (state.panelOpen) {
      state.activeModal = null;
    }
    render();
  });

  container.querySelector("[data-action='close-panel']")?.addEventListener("click", () => {
    state.panelOpen = false;
    render();
  });

  container.querySelector("[data-action='create']")?.addEventListener("click", startCreateFlow);
  container.querySelector("[data-action='delete-importance']")?.addEventListener("click", () => {
    void startDeleteFlow();
  });
  container.querySelector("[data-action='dashboard']")?.addEventListener("click", openDashboard);
  container.querySelector("[data-action='settings']")?.addEventListener("click", openSettings);
  container.querySelector("[data-action='open-delete-progress']")?.addEventListener("click", () => {
    state.activeModal = "delete";
    state.deleteStep = "running";
    state.panelOpen = false;
    render();
  });
  container.querySelector("[data-action='open-delete-report']")?.addEventListener("click", () => {
    void openDeleteReport();
  });

  container.querySelectorAll("[data-action='close-modal']").forEach((element) => {
    element.addEventListener("click", closeAll);
  });

  container.querySelectorAll("[data-type]").forEach((element) => {
    element.addEventListener("click", () => {
      state.form.type = (element.getAttribute("data-type") as FileType) ?? "doc";
      render();
    });
  });

  container.querySelector("[data-action='toggle-note']")?.addEventListener("click", () => {
    state.noteOpen = !state.noteOpen;
    render();
  });

  container.querySelector("#dl-base-name")?.addEventListener("input", (event) => {
    state.form.name = (event.target as HTMLInputElement).value;
  });

  container.querySelector("#dl-description")?.addEventListener("input", (event) => {
    state.form.description = (event.target as HTMLTextAreaElement).value;
  });

  container.querySelector("#dl-importance")?.addEventListener("input", (event) => {
    state.form.importanceLevel = Number((event.target as HTMLInputElement).value);
    render();
  });

  container.querySelector("[data-action='create-next']")?.addEventListener("click", continueCreate);
  container.querySelector("[data-action='create-back']")?.addEventListener("click", () => {
    state.createStep = Math.max(1, state.createStep - 1) as CreateStep;
    render();
  });
  container.querySelector("[data-action='create-confirm']")?.addEventListener("click", () => {
    void confirmAndCreate();
  });

  container.querySelectorAll("[data-level]").forEach((element) => {
    element.addEventListener("click", () => {
      state.deleteLevel = Number(element.getAttribute("data-level"));
      render();
    });
  });

  container.querySelector("[data-action='delete-level-next']")?.addEventListener("click", () => {
    if (!state.deleteLevel) {
      pushToast("Select an importance level first.", "error");
      return;
    }
    void loadDeleteCandidatesForLevel(state.deleteLevel);
  });

  container.querySelectorAll("[data-delete-file]").forEach((element) => {
    element.addEventListener("change", () => {
      toggleDeleteSelection(element.getAttribute("data-delete-file") ?? "");
    });
  });

  container.querySelector("[data-action='delete-files-next']")?.addEventListener("click", continueDelete);
  container.querySelector("[data-action='delete-back']")?.addEventListener("click", () => {
    state.deleteStep = state.deleteStep === "confirm" ? "pick_files" : "pick_level";
    render();
  });
  container.querySelector("#dl-delete-check")?.addEventListener("change", (event) => {
    state.deleteConfirmChecked = (event.target as HTMLInputElement).checked;
  });
  container.querySelector("#dl-delete-text")?.addEventListener("input", (event) => {
    state.deleteConfirmText = (event.target as HTMLInputElement).value;
  });
  container.querySelector("[data-action='delete-confirm']")?.addEventListener("click", () => {
    void confirmDelete();
  });
  container.querySelector("[data-action='delete-done']")?.addEventListener("click", () => {
    void sendRuntimeMessage<{ ok?: boolean }>({ type: "CLEAR_DELETE_QUEUE" }).finally(() => {
      state.deleteQueue = null;
      state.deleteReport = null;
      closeAll();
    });
  });
};

const render = () => {
  if (!container) {
    return;
  }
  container.innerHTML = renderHtml();
  bindEvents();
};

const mount = async () => {
  if (document.getElementById("drive-life-floating-root")) {
    return;
  }

  state.rules = await loadStorageValue(RETENTION_RULES_KEY, defaultRules);
  state.filenameSettings = {
    ...defaultFilenameSettings,
    ...(await loadStorageValue(FILENAME_SETTINGS_KEY, defaultFilenameSettings))
  };
  await syncDeleteStateFromStorage();

  const host = document.createElement("div");
  host.id = "drive-life-floating-root";
  host.className = "drive-life-host";
  const shadowRoot = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = styles;
  shadowRoot.appendChild(style);

  container = document.createElement("div");
  shadowRoot.appendChild(container);
  document.documentElement.appendChild(host);
  render();

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") {
      return;
    }
    if (changes[PENDING_DELETE_JOB_KEY] || changes[DELETION_LOGS_KEY]) {
      void syncDeleteStateFromStorage().then(render);
    }
  });
};

void mount();
