import type { RetentionAction, RetentionRule, RetentionUnit } from "../types";
import { formatDate } from "../utils/dates";
import { Card } from "./Card";

const units: RetentionUnit[] = ["days", "weeks", "months", "years", "forever"];
const actions: RetentionAction[] = ["delete", "review", "archive", "keep"];

interface RetentionRulesTableProps {
  rules: RetentionRule[];
  onChange: (rules: RetentionRule[]) => void;
}

export function RetentionRulesTable({ rules, onChange }: RetentionRulesTableProps) {
  const updateRule = <K extends keyof RetentionRule>(level: number, key: K, value: RetentionRule[K]) => {
    onChange(
      rules.map((rule) => {
        if (rule.level !== level) {
          return rule;
        }

        const nextRule = { ...rule, [key]: value };
        if (key === "unit" && value === "forever") {
          nextRule.value = null;
          nextRule.action = nextRule.action === "delete" ? "keep" : nextRule.action;
        }
        if (key === "unit" && value !== "forever" && nextRule.value === null) {
          nextRule.value = 1;
        }
        return nextRule;
      })
    );
  };

  return (
    <Card className="overflow-hidden p-0">
      <div className="overflow-x-auto scrollbar-thin">
        <table className="min-w-full divide-y divide-surface-200 text-left">
          <thead className="bg-surface-50">
            <tr className="text-xs uppercase tracking-[0.18em] text-surface-500">
              <th className="px-4 py-3">Level</th>
              <th className="px-4 py-3">Label</th>
              <th className="px-4 py-3">Retention</th>
              <th className="px-4 py-3">Unit</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Preview</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-100 bg-white">
            {rules.map((rule) => {
              const previewDate =
                rule.unit === "forever" || rule.value === null
                  ? null
                  : (() => {
                      const now = new Date();
                      const date = new Date(now);
                      if (rule.unit === "days") {
                        date.setDate(now.getDate() + rule.value);
                      } else if (rule.unit === "weeks") {
                        date.setDate(now.getDate() + rule.value * 7);
                      } else if (rule.unit === "months") {
                        date.setMonth(now.getMonth() + rule.value);
                      } else if (rule.unit === "years") {
                        date.setFullYear(now.getFullYear() + rule.value);
                      }
                      return date.toISOString();
                    })();

              return (
                <tr key={rule.level} className="align-top">
                  <td className="px-4 py-4 text-sm font-semibold text-surface-900">{rule.level}</td>
                  <td className="px-4 py-4">
                    <input
                      aria-label={`Label for importance level ${rule.level}`}
                      className="w-36 rounded-2xl border border-surface-200 px-3 py-2 text-sm focus:border-surface-400 focus:outline-none"
                      type="text"
                      value={rule.label}
                      onChange={(event) => updateRule(rule.level, "label", event.target.value)}
                    />
                  </td>
                  <td className="px-4 py-4">
                    <input
                      aria-label={`Retention value for importance level ${rule.level}`}
                      className="w-24 rounded-2xl border border-surface-200 px-3 py-2 text-sm focus:border-surface-400 focus:outline-none disabled:bg-surface-50"
                      type="number"
                      min={1}
                      disabled={rule.unit === "forever"}
                      value={rule.value ?? ""}
                      onChange={(event) => updateRule(rule.level, "value", Number(event.target.value))}
                    />
                  </td>
                  <td className="px-4 py-4">
                    <select
                      aria-label={`Retention unit for importance level ${rule.level}`}
                      className="rounded-2xl border border-surface-200 px-3 py-2 text-sm focus:border-surface-400 focus:outline-none"
                      value={rule.unit}
                      onChange={(event) => updateRule(rule.level, "unit", event.target.value as RetentionUnit)}
                    >
                      {units.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-4">
                    <select
                      aria-label={`Action for importance level ${rule.level}`}
                      className="rounded-2xl border border-surface-200 px-3 py-2 text-sm capitalize focus:border-surface-400 focus:outline-none"
                      value={rule.action}
                      onChange={(event) => updateRule(rule.level, "action", event.target.value as RetentionAction)}
                    >
                      {actions.map((action) => (
                        <option key={action} value={action}>
                          {action}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-4 text-sm text-surface-500">
                    {previewDate ? `Kept until ${formatDate(previewDate)}` : "Kept forever"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
