import { runDeleteAutomation } from "./automation/deleteDriveFiles";
import {
  completeAutomationJob,
  completeDeleteJob,
  markAutomationJobFinished,
  markAutomationJobRunning,
  startFrontendCreateFlow
} from "./services/frontendFlows";
import { createPendingDeleteJob, loadPendingAutomationJob, loadPendingDeleteJob } from "./services/automationJobs";
import { clearPendingDeleteJob, loadManagedFiles, saveManagedFiles, savePendingDeleteJob } from "./services/storage";
import type { FilenameSettings, PendingAutomationJob, PendingDeleteJob, RetentionRule } from "./types";

const RENAME_AUTOMATION_FILE = "assets/renameGoogleEditor.js";
const DELETE_LOG_TAG = "[DriveLife Delete]";

const matchesCreateTab = (job: PendingAutomationJob, url: string, tabId: number) => {
  if (job.tabId && job.tabId !== tabId) {
    return false;
  }

  if (job.type === "doc") {
    return url.includes("docs.google.com/document/d/");
  }
  if (job.type === "sheet") {
    return url.includes("docs.google.com/spreadsheets/d/");
  }
  if (job.type === "slide") {
    return url.includes("docs.google.com/presentation/d/");
  }
  return false;
};

const injectRenameAutomationFile = async (tabId: number) => {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: [RENAME_AUTOMATION_FILE]
  });
};

const createTab = async (url: string) => {
  const tab = await chrome.tabs.create({ url });
  return tab.id ?? null;
};

const updateTab = async (tabId: number, url: string) => {
  console.info(DELETE_LOG_TAG, "search URL opened", { tabId, url });
  await chrome.tabs.update(tabId, { url });
};

const waitForTabComplete = async (tabId: number, timeoutMs = 20000) =>
  new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error("Timed out waiting for Drive search to load."));
    }, timeoutMs);

    const listener = (updatedTabId: number, changeInfo: chrome.tabs.TabChangeInfo) => {
      if (updatedTabId === tabId && changeInfo.status === "complete") {
        clearTimeout(timeout);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    };

    chrome.tabs.onUpdated.addListener(listener);
  });

const showEditorToast = async (tabId: number, message: string) => {
  await chrome.scripting.executeScript({
    target: { tabId },
    func: (toastMessage: string) => {
      const existing = document.getElementById("drive-life-rename-toast");
      existing?.remove();

      const toast = document.createElement("div");
      toast.id = "drive-life-rename-toast";
      toast.textContent = toastMessage;
      toast.style.position = "fixed";
      toast.style.right = "24px";
      toast.style.bottom = "24px";
      toast.style.zIndex = "2147483647";
      toast.style.maxWidth = "320px";
      toast.style.padding = "12px 14px";
      toast.style.borderRadius = "16px";
      toast.style.background = "#111827";
      toast.style.color = "#ffffff";
      toast.style.font = "600 13px/1.4 system-ui, sans-serif";
      toast.style.boxShadow = "0 12px 32px rgba(15, 23, 42, 0.28)";
      document.body.appendChild(toast);
      window.setTimeout(() => toast.remove(), 5000);
    },
    args: [message]
  });
};

const runCreateAutomation = async (tabId: number, job: PendingAutomationJob) => {
  try {
    await markAutomationJobRunning(job);
    await injectRenameAutomationFile(tabId);
    const [result] = await chrome.scripting.executeScript({
      target: { tabId },
      func: async (finalName: string) => {
        const renameFn = (globalThis as typeof globalThis & {
          driveLifeRenameGoogleEditorTitle?: (name: string) => Promise<{ success: boolean; error?: string }>;
        }).driveLifeRenameGoogleEditorTitle;

        if (!renameFn) {
          return {
            success: false,
            error: `File opened, but automatic rename failed. Please rename it manually to: ${finalName}`
          };
        }

        return renameFn(finalName);
      },
      args: [job.finalName]
    });

    const payload = (result.result ?? {}) as { success?: boolean; error?: string };
    const succeeded = Boolean(payload.success);
    await markAutomationJobFinished(job, succeeded);
    await completeAutomationJob(job, succeeded);

    if (!succeeded && payload.error) {
      await showEditorToast(tabId, payload.error);
    }
  } catch {
    await markAutomationJobFinished(job, false);
    await completeAutomationJob(job, false);
    await showEditorToast(tabId, `File opened, but automatic rename failed. Please rename it manually to: ${job.finalName}`);
  }
};

const persistDeleteResult = async (
  job: PendingDeleteJob,
  index: number,
  result: "moved_to_trash" | "not_found" | "multiple_matches" | "failed",
  error?: string
) => {
  const now = new Date().toISOString();
  const target = job.files[index];
  const files = await loadManagedFiles();
  await saveManagedFiles(
    files.map((file) =>
      file.id === target.managedFileId
        ? {
            ...file,
            status: result === "moved_to_trash" ? "trashed" : file.status,
            lastDeletionAttempt: now
          }
        : file
    )
  );

  const nextJob: PendingDeleteJob = {
    ...job,
    currentIndex: index,
    currentPhase: result === "moved_to_trash" ? "done" : "failed",
    files: job.files.map((file, fileIndex) =>
      fileIndex === index
        ? {
            ...file,
            result,
            error
          }
        : file
    )
  };

  await savePendingDeleteJob(nextJob);
  console.info(DELETE_LOG_TAG, "delete result", {
    jobId: job.id,
    file: target.finalName,
    result,
    error
  });
  return nextJob;
};

const finalizeDeleteQueue = async (job: PendingDeleteJob, status: PendingDeleteJob["status"]) => {
  const completedJob: PendingDeleteJob = {
    ...job,
    status,
    currentPhase: status === "done" ? "done" : "failed",
    runningTabId: undefined
  };
  await savePendingDeleteJob(completedJob);
  await completeDeleteJob(completedJob);
};

const createDeleteQueueInTab = async (tabId: number, selectedIds: string[], importanceLevel: number) => {
  const allFiles = await loadManagedFiles();
  const selectedFiles = allFiles.filter((file) => selectedIds.includes(file.id));

  const job = createPendingDeleteJob({
    tabId,
    importanceLevel,
    files: selectedFiles.map((file) => ({
      managedFileId: file.id,
      finalName: file.finalName
    }))
  });

  if (!job.files.length) {
    throw new Error("No tracked files were selected for deletion.");
  }

  await savePendingDeleteJob(job);
  console.info(DELETE_LOG_TAG, "delete job started", {
    jobId: job.id,
    tabId,
    count: job.files.length
  });

  return job;
};

const processDeleteQueueInTab = async (job: PendingDeleteJob) => {
  let activeJob = job;
  const tabId = job.tabId;
  if (!tabId) {
    throw new Error("No active Drive tab found.");
  }

  for (let index = 0; index < activeJob.files.length; index += 1) {
    const currentFile = activeJob.files[index];
    if (!currentFile) {
      continue;
    }

    const runningJob: PendingDeleteJob = {
      ...activeJob,
      status: "running",
      currentIndex: index,
      runningTabId: tabId,
      currentPhase: "searching"
    };
    await savePendingDeleteJob(runningJob);

    try {
      const searchUrl = `https://drive.google.com/drive/search?q=${encodeURIComponent(currentFile.finalName)}`;
      await updateTab(tabId, searchUrl);
      await waitForTabComplete(tabId);
      console.info(DELETE_LOG_TAG, "tab loaded", {
        jobId: runningJob.id,
        tabId,
        file: currentFile.finalName
      });

      await savePendingDeleteJob({
        ...runningJob,
        currentPhase: "moving_to_trash"
      });

      console.info(DELETE_LOG_TAG, "script injected", {
        jobId: runningJob.id,
        tabId,
        file: currentFile.finalName
      });

      const [result] = await chrome.scripting.executeScript({
        target: { tabId },
        func: runDeleteAutomation,
        args: [currentFile.finalName]
      });

      const payload = (result.result ?? {}) as {
        result?: "moved_to_trash" | "not_found" | "multiple_matches" | "failed";
        error?: string;
      };

      activeJob = await persistDeleteResult(runningJob, index, payload.result ?? "failed", payload.error);
    } catch (error) {
      console.error(DELETE_LOG_TAG, "delete automation failed", {
        jobId: runningJob.id,
        tabId,
        file: currentFile.finalName,
        error
      });
      activeJob = await persistDeleteResult(
        runningJob,
        index,
        "failed",
        error instanceof Error ? error.message : "Could not safely identify the file. Please delete manually."
      );
    }
  }

  await finalizeDeleteQueue(activeJob, "done");
};

chrome.runtime.onInstalled.addListener(() => {
  console.info("Drive Life Manager installed. Drive floating helper mode is enabled.");
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "OPEN_TAB") {
    void (async () => {
      try {
        const tabId = await createTab(message.url as string);
        sendResponse({ ok: true, tabId });
      } catch (error) {
        sendResponse({
          ok: false,
          error: error instanceof Error ? error.message : "Unable to open tab."
        });
      }
    })();
    return true;
  }

  if (message?.type === "drive-life:start-create-flow") {
    void (async () => {
      const job = await startFrontendCreateFlow({
        type: message.payload.type as PendingAutomationJob["type"],
        baseName: message.payload.baseName as string,
        description: message.payload.description as string | undefined,
        importanceLevel: message.payload.importanceLevel as number,
        retentionRule: message.payload.retentionRule as RetentionRule,
        retentionUntil: message.payload.retentionUntil as string | null,
        filenameSettings: message.payload.filenameSettings as FilenameSettings,
        creationMethod: "drive_floating_ui"
      });
      sendResponse({ ok: true, job });
    })().catch((error) => {
      sendResponse({
        ok: false,
        error: error instanceof Error ? error.message : "Unable to start Google create flow."
      });
    });
    return true;
  }

  if (message?.type === "START_DELETE_IN_CURRENT_TAB") {
    void (async () => {
      const tabId = sender.tab?.id;
      if (!tabId) {
        sendResponse({ ok: false, error: "No active Drive tab found." });
        return;
      }

      const running = await loadPendingDeleteJob();
      if (running && running.status === "running" && running.tabId === tabId) {
        sendResponse({ ok: false, error: "Deletion is already running in this Drive tab." });
        return;
      }

      const job = await createDeleteQueueInTab(
        tabId,
        message.files as string[],
        message.importanceLevel as number
      );
      void processDeleteQueueInTab(job).catch(async (error) => {
        console.error(DELETE_LOG_TAG, "delete queue failed", error);
        const latestJob = (await loadPendingDeleteJob()) ?? job;
        await finalizeDeleteQueue({
          ...latestJob,
          status: "failed",
          currentPhase: "failed",
          runningTabId: undefined
        }, "failed");
      });
      sendResponse({ ok: true, result: { jobId: job.id } });
    })().catch((error) => {
      console.error(DELETE_LOG_TAG, "unable to start delete flow", error);
      sendResponse({
        ok: false,
        error: error instanceof Error ? error.message : "Unable to start delete flow."
      });
    });
    return true;
  }

  if (message?.type === "CLEAR_DELETE_QUEUE") {
    void clearPendingDeleteJob().then(() => sendResponse({ ok: true })).catch((error) =>
      sendResponse({
        ok: false,
        error: error instanceof Error ? error.message : "Unable to clear delete queue."
      })
    );
    return true;
  }

  return false;
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status !== "complete" || !tab.url) {
    return;
  }

  const url = tab.url;
  void (async () => {
    const pendingCreateJob = await loadPendingAutomationJob();
    if (pendingCreateJob && pendingCreateJob.status === "pending" && matchesCreateTab(pendingCreateJob, url, tabId)) {
      await runCreateAutomation(tabId, pendingCreateJob);
    }
  })().catch((error) => {
    console.error("Drive Life Manager automation failed.", error);
  });
});
