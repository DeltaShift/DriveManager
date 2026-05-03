import { useEffect, useMemo, useState } from "react";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { RetentionRulesTable } from "../components/RetentionRulesTable";
import { useToast } from "../components/ToastProvider";
import { calculateRetentionDate, getDefaultFilenameSettings, getDefaultRetentionRules, validateRetentionRules } from "../services/retention";
import { buildFinalFileName } from "../services/filename";
import { loadFilenameSettings, loadRetentionRules, resetRetentionRules, saveFilenameSettings, saveRetentionRules } from "../services/storage";
import type { FilenameSettings, RetentionRule } from "../types";
import { formatDate } from "../utils/dates";

export function Options() {
  const { pushToast } = useToast();
  const [rules, setRules] = useState<RetentionRule[]>(getDefaultRetentionRules());
  const [filenameSettings, setFilenameSettings] = useState<FilenameSettings>(getDefaultFilenameSettings());
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    void Promise.all([loadRetentionRules(), loadFilenameSettings()]).then(([loadedRules, loadedFilenameSettings]) => {
      setRules(loadedRules);
      setFilenameSettings(loadedFilenameSettings);
      setIsLoading(false);
    });
  }, []);

  const validationError = useMemo(() => validateRetentionRules(rules), [rules]);

  const previews = useMemo(
    () =>
      rules.slice(0, 3).map((rule) => ({
        level: rule.level,
        retentionUntil: calculateRetentionDate(new Date().toISOString(), rule)
      })),
    [rules]
  );

  const filenamePreview = useMemo(() => {
    const retentionDate = previews[0]?.retentionUntil ?? null;
    return buildFinalFileName("Quarterly Plan", 8, retentionDate, filenameSettings);
  }, [filenameSettings, previews]);

  const save = async () => {
    setIsSaving(true);
    try {
      await Promise.all([saveRetentionRules(rules), saveFilenameSettings(filenameSettings)]);
      pushToast("Settings saved.");
    } catch (error) {
      pushToast(error instanceof Error ? error.message : "Unable to save settings.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const reset = async () => {
    const nextRules = await resetRetentionRules();
    setRules(nextRules);
    pushToast("Rule reset.", "info");
  };

  return (
    <main className="min-h-screen bg-hero-soft px-4 py-8 text-surface-900 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col gap-4 rounded-[2rem] border border-white/70 bg-white/85 p-6 shadow-glow backdrop-blur sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600">Settings</p>
            <h1 className="mt-2 text-3xl font-semibold">Retention timelines</h1>
            <p className="mt-3 max-w-2xl text-sm text-surface-600">
              Edit the retention timeline for each importance level. Importance 10 defaults to forever, but you can still customize it.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={reset}>
              Reset to defaults
            </Button>
            <Button disabled={Boolean(validationError) || isSaving || isLoading} onClick={save}>
              {isSaving ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </header>

        <Card className="border-amber-200 bg-amber-50">
          <p className="text-sm font-semibold text-amber-900">
            Deletion is disabled. Files are created in Drive, but cleanup is only tracked.
          </p>
          <p className="mt-2 text-sm text-amber-800">Retention rules affect local tracking only. The extension does not delete Drive files.</p>
        </Card>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <section className="space-y-4">
            {validationError ? (
              <Card className="border-rose-200 bg-rose-50 text-rose-700">
                <p className="text-sm font-semibold">{validationError}</p>
              </Card>
            ) : null}

            <Card>
              <h2 className="text-lg font-semibold text-surface-900">Filename template</h2>
              <p className="mt-2 text-sm text-surface-600">
                Configure how generated filenames are built before the extension opens Google&apos;s frontend pages.
              </p>

              <div className="mt-4 grid gap-4">
                <label className="text-sm text-surface-700" htmlFor="filename-template">
                  <span className="mb-2 block font-medium">Prefix template</span>
                  <input
                    id="filename-template"
                    className="w-full rounded-2xl border border-surface-200 px-4 py-3 text-sm focus:border-surface-400 focus:outline-none"
                    value={filenameSettings.filenameTemplate}
                    onChange={(event) =>
                      setFilenameSettings((current) => ({
                        ...current,
                        filenameTemplate: event.target.value
                      }))
                    }
                  />
                </label>

                <label className="flex items-center gap-3 rounded-2xl border border-surface-200 bg-surface-50 px-4 py-3 text-sm text-surface-700">
                  <input
                    checked={filenameSettings.includeImportanceInName}
                    type="checkbox"
                    onChange={(event) =>
                      setFilenameSettings((current) => ({
                        ...current,
                        includeImportanceInName: event.target.checked
                      }))
                    }
                  />
                  <span>Include importance in filename</span>
                </label>

                <label className="flex items-center gap-3 rounded-2xl border border-surface-200 bg-surface-50 px-4 py-3 text-sm text-surface-700">
                  <input
                    checked={filenameSettings.includeRetentionDateInName}
                    type="checkbox"
                    onChange={(event) =>
                      setFilenameSettings((current) => ({
                        ...current,
                        includeRetentionDateInName: event.target.checked
                      }))
                    }
                  />
                  <span>Include retention date in filename</span>
                </label>
              </div>

              <div className="mt-4 rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
                <p className="text-sm font-semibold text-emerald-900">Preview</p>
                <p className="mt-2 text-sm text-emerald-800">{filenamePreview}</p>
              </div>
            </Card>

            <RetentionRulesTable rules={rules} onChange={setRules} />
          </section>

          <aside className="space-y-4">
            <Card>
              <h2 className="text-lg font-semibold text-surface-900">Live preview</h2>
              <div className="mt-4 space-y-3">
                {previews.map((preview) => (
                  <div key={preview.level} className="rounded-2xl bg-surface-50 p-4">
                    <p className="text-sm font-semibold text-surface-900">Level {preview.level}</p>
                    <p className="mt-2 text-sm text-surface-600">
                      A file created today with level {preview.level} will be kept until{" "}
                      {preview.retentionUntil ? formatDate(preview.retentionUntil) : "forever"}.
                    </p>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <h2 className="text-lg font-semibold text-surface-900">Editing guidance</h2>
              <ul className="mt-4 space-y-3 text-sm text-surface-600">
                <li>Retention value must be positive unless the unit is forever.</li>
                <li>Use review or archive when a file should remain visible but need manual follow-up later.</li>
                <li>Permanent files are never scheduled for deletion.</li>
              </ul>
            </Card>
          </aside>
        </div>
      </div>
    </main>
  );
}
