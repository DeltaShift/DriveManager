import type { RetentionRule } from "../types";

export const formatDate = (value: string | null, options?: Intl.DateTimeFormatOptions) => {
  if (!value) {
    return "Forever";
  }

  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    ...options
  }).format(new Date(value));
};

export const formatRelativeDate = (value: string | null) => {
  if (!value) {
    return "No scheduled expiration";
  }

  const target = new Date(value);
  const now = new Date();
  const diffDays = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return `${Math.abs(diffDays)} day${Math.abs(diffDays) === 1 ? "" : "s"} overdue`;
  }

  if (diffDays === 0) {
    return "Due today";
  }

  return `In ${diffDays} day${diffDays === 1 ? "" : "s"}`;
};

export const startOfDayIso = (date: Date) => {
  const normalized = new Date(date);
  normalized.setHours(0, 0, 0, 0);
  return normalized.toISOString();
};

export const describeRetentionRule = (rule: RetentionRule) => {
  if (rule.unit === "forever" || rule.value === null) {
    if (rule.action === "keep") {
      return "Keep forever";
    }

    return `${capitalize(rule.action)} forever`;
  }

  const unitLabel = rule.value === 1 ? rule.unit.slice(0, -1) : rule.unit;
  return `${capitalize(rule.action)} after ${rule.value} ${unitLabel}`;
};

export const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
