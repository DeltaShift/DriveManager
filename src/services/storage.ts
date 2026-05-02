import type { ManagedFile, RetentionRule } from "../types";
import { extensionStorage } from "../utils/browser";
import {
  MANAGED_FILES_KEY,
  RETENTION_RULES_KEY,
  getDefaultRetentionRules,
  validateRetentionRules
} from "./retention";

export const resetRetentionRules = async (): Promise<RetentionRule[]> => {
  const rules = getDefaultRetentionRules();
  await extensionStorage.set(RETENTION_RULES_KEY, rules);
  return rules;
};

export const saveRetentionRules = async (rules: RetentionRule[]): Promise<void> => {
  const error = validateRetentionRules(rules);
  if (error) {
    throw new Error(error);
  }

  await extensionStorage.set(RETENTION_RULES_KEY, rules);
};

export const loadRetentionRules = async (): Promise<RetentionRule[]> => {
  const stored = await extensionStorage.get<RetentionRule[]>(RETENTION_RULES_KEY, []);
  if (stored.length === 10 && !validateRetentionRules(stored)) {
    return stored;
  }

  return resetRetentionRules();
};

export const saveManagedFiles = async (files: ManagedFile[]): Promise<void> => {
  await extensionStorage.set(MANAGED_FILES_KEY, files);
};

export const loadManagedFiles = async (): Promise<ManagedFile[]> => {
  return extensionStorage.get<ManagedFile[]>(MANAGED_FILES_KEY, []);
};
