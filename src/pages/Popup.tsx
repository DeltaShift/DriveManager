import { useEffect, useMemo, useState } from "react";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { FileTypePicker } from "../components/FileTypePicker";
import { ImportanceSlider } from "../components/ImportanceSlider";
import { ManagedFileCard } from "../components/ManagedFileCard";
import { Modal } from "../components/Modal";
import { RetentionPreview } from "../components/RetentionPreview";
import { useToast } from "../components/ToastProvider";
import {
  createGoogleDoc,
  createGoogleFolder,
  createGoogleSheet,
  createGoogleSlide
} from "../services/driveApiPlaceholder";
import { createManagedFile, getDefaultRetentionRules } from "../services/retention";
import { loadManagedFiles, loadRetentionRules, saveManagedFiles } from "../services/storage";
import type { FileType, ManagedFile, RetentionRule } from "../types";
import { extensionRuntime } from "../utils/browser";
import { describeRetentionRule, formatDate } from "../utils/dates";

type Step = 1 | 2 | 3;

const defaultForm = {
  name: "",
  type: "doc" as FileType,
  description: "",
  importanceLevel: 5
};

export function Popup() {
  const { pushToast } = useToast();
  const [files, setFiles] = useState<ManagedFile[]>([]);
  const [rules, setRules] = useState<RetentionRule[]>(getDefaultRetentionRules());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [step, setStep] = useState<Step>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState(defaultForm);

  useEffect(() => {
    void Promise.all([loadManagedFiles(), loadRetentionRules()]).then(([loadedFiles, loadedRules]) => {
      setFiles(loadedFiles);
      setRules(loadedRules);
    });
  }, []);

  const selectedRule = useMemo(
    () => rules.find((rule) => rule.level === form.importanceLevel) ?? rules[0],
    [form.importanceLevel, rules]
  );
  const previewFile = useMemo(() => createManagedFile(form, rules), [form, rules]);

  const recentFiles = useMemo(
    () =>
      [...files]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 4),
    [files]
  );

  const openFlow = (type: FileType) => {
    setForm((current) => ({ ...current, type }));
    setStep(1);
    setIsModalOpen(true);
  };

  const closeFlow = () => {
    setIsModalOpen(false);
    setStep(1);
    setIsSubmitting(false);
    setForm(defaultForm);
  };

  const submit = async () => {
    if (!form.name.trim()) {
      pushToast("File name is required.", "error");
      setStep(1);
      return;
    }

    setIsSubmitting(true);

    try {
      if (form.type === "doc") {
        await createGoogleDoc(form.name);
      } else if (form.type === "sheet") {
        await createGoogleSheet(form.name);
      } else if (form.type === "slide") {
        await createGoogleSlide(form.name);
      } else {
        await createGoogleFolder(form.name);
      }

      const nextFile = createManagedFile(form, rules);
      const nextFiles = [nextFile, ...files];
      setFiles(nextFiles);
      await saveManagedFiles(nextFiles);
      pushToast("File saved to Drive Life Manager. Google Drive creation API will be connected later.");
      closeFlow();
    } catch (error) {
      pushToast(error instanceof Error ? error.message : "Unable to create local record.", "error");
      setIsSubmitting(false);
    }
  };

  return (
    <main className="w-[420px] bg-hero-soft p-4 text-surface-900">
      <section className="rounded-[2rem] border border-white/70 bg-white/80 p-5 shadow-glow backdrop-blur">
        <div className="mb-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600">Drive Life Manager</p>
              <h1 className="mt-2 text-2xl font-semibold text-surface-900">Create files with smart retention rules</h1>
            </div>
          </div>
          <p className="mt-3 text-sm text-surface-600">
            Safe mode is on: Drive Life Manager does not delete files from Google Drive yet.
          </p>
        </div>

        <div className="grid gap-3">
          <Button fullWidth onClick={() => openFlow("doc")}>
            Create Google Doc
          </Button>
          <div className="grid grid-cols-3 gap-3">
            <Button variant="secondary" onClick={() => openFlow("sheet")}>
              Create Google Sheet
            </Button>
            <Button variant="secondary" onClick={() => openFlow("slide")}>
              Create Google Slide
            </Button>
            <Button variant="secondary" onClick={() => openFlow("folder")}>
              Create Folder
            </Button>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Card className="bg-surface-900 text-white">
            <p className="text-xs uppercase tracking-[0.18em] text-surface-300">Tracked locally</p>
            <p className="mt-2 text-3xl font-semibold">{files.length}</p>
            <p className="mt-2 text-sm text-surface-300">Deletion is not active yet. This extension currently tracks retention dates only.</p>
          </Card>
          <Card>
            <p className="text-xs uppercase tracking-[0.18em] text-surface-500">Quick actions</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="ghost" onClick={() => extensionRuntime.openOptionsPage()}>
                Quick settings
              </Button>
              <Button variant="ghost" onClick={() => extensionRuntime.openDashboardPage()}>
                Open dashboard
              </Button>
            </div>
          </Card>
        </div>

        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-surface-900">Recent created files</h2>
            <span className="text-xs text-surface-500">Local helper records</span>
          </div>

          {recentFiles.length ? (
            <div className="space-y-3">
              {recentFiles.map((file) => (
                <ManagedFileCard key={file.id} file={file} compact />
              ))}
            </div>
          ) : (
            <Card className="border-dashed text-center">
              <p className="text-sm font-semibold text-surface-700">No files tracked yet</p>
              <p className="mt-2 text-sm text-surface-500">
                Create a file helper record to preview smart retention dates before Google Drive API integration lands.
              </p>
            </Card>
          )}
        </div>
      </section>

      <Modal
        isOpen={isModalOpen}
        title="Create file helper"
        description="Build the file profile now. Actual Google Drive creation will be connected later."
        onClose={closeFlow}
      >
        <div className="mb-6 flex items-center gap-2 text-sm text-surface-500">
          {[1, 2, 3].map((currentStep) => (
            <div key={currentStep} className="flex items-center gap-2">
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold ${
                  step === currentStep ? "bg-surface-900 text-white" : "bg-surface-100 text-surface-500"
                }`}
              >
                {currentStep}
              </span>
              {currentStep < 3 ? <span className="h-px w-6 bg-surface-200" /> : null}
            </div>
          ))}
        </div>

        {step === 1 ? (
          <div className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-surface-700" htmlFor="file-name">
                File name
              </label>
              <input
                id="file-name"
                className="w-full rounded-2xl border border-surface-200 px-4 py-3 text-sm focus:border-surface-400 focus:outline-none"
                placeholder="Quarterly planning"
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              />
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-surface-700">File type</p>
              <FileTypePicker value={form.type} onChange={(type) => setForm((current) => ({ ...current, type }))} />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-surface-700" htmlFor="file-description">
                Optional description
              </label>
              <textarea
                id="file-description"
                className="min-h-28 w-full rounded-2xl border border-surface-200 px-4 py-3 text-sm focus:border-surface-400 focus:outline-none"
                placeholder="Context for future cleanup reviews"
                value={form.description}
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
              />
            </div>

            <div className="flex justify-end">
              <Button onClick={() => setStep(2)}>Continue</Button>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-5">
            <ImportanceSlider
              value={form.importanceLevel}
              onChange={(importanceLevel) => setForm((current) => ({ ...current, importanceLevel }))}
            />
            <RetentionPreview createdAt={new Date().toISOString()} rule={selectedRule} />
            <p className="text-sm text-surface-500">Low-importance files can be cleaned up sooner.</p>
            <div className="flex justify-between">
              <Button variant="ghost" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button onClick={() => setStep(3)}>Review</Button>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-5">
            <Card className="bg-surface-50">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-surface-400">File</p>
                  <p className="mt-1 text-sm font-semibold text-surface-900">{form.name || "Untitled file"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-surface-400">Type</p>
                  <p className="mt-1 text-sm font-semibold text-surface-900">{form.type}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-surface-400">Importance</p>
                  <p className="mt-1 text-sm font-semibold text-surface-900">
                    Level {form.importanceLevel} · {selectedRule.label}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-surface-400">Retention rule</p>
                  <p className="mt-1 text-sm font-semibold text-surface-900">{describeRetentionRule(selectedRule)}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs uppercase tracking-[0.18em] text-surface-400">Expected delete or review date</p>
                  <p className="mt-1 text-sm font-semibold text-surface-900">
                    {previewFile.retentionUntil ? formatDate(previewFile.retentionUntil) : "Keep forever"}
                  </p>
                </div>
              </div>
            </Card>
            <p className="text-sm text-surface-500">Permanent files are never scheduled for deletion.</p>
            <div className="flex justify-between">
              <Button variant="ghost" onClick={() => setStep(2)}>
                Back
              </Button>
              <Button disabled={isSubmitting} onClick={submit}>
                {isSubmitting ? "Saving..." : "Create file"}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </main>
  );
}
