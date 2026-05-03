import type { FilenameSettings } from "../types";
import { formatDate } from "../utils/dates";

const sanitizeSegment = (value: string) => value.replace(/\s+/g, " ").trim();

export const buildFinalFileName = (
  baseName: string,
  level: number,
  retentionDate: string | null,
  settings: FilenameSettings
) => {
  const cleanedName = sanitizeSegment(baseName) || "Untitled";
  const tokens = {
    "{name}": cleanedName,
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

  let result = template;
  for (const [token, value] of Object.entries(tokens)) {
    result = result.split(token).join(value);
  }

  result = result.replace(/\s{2,}/g, " ").replace(/\s+([\]\)])/, "$1").trim();
  return result || cleanedName;
};
