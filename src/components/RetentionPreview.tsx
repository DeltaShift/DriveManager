import type { RetentionRule } from "../types";
import { calculateRetentionDate } from "../services/retention";
import { describeRetentionRule, formatDate } from "../utils/dates";

interface RetentionPreviewProps {
  createdAt: string;
  rule: RetentionRule;
}

export function RetentionPreview({ createdAt, rule }: RetentionPreviewProps) {
  const retentionDate = calculateRetentionDate(createdAt, rule);

  return (
    <div className="rounded-3xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-900">
      <p className="font-semibold">{describeRetentionRule(rule)}</p>
      <p className="mt-1">
        {retentionDate ? `This file will be kept until ${formatDate(retentionDate)}.` : "This file will be kept forever."}
      </p>
      <p className="mt-2 text-emerald-700">Low-importance files can be cleaned up sooner.</p>
    </div>
  );
}
