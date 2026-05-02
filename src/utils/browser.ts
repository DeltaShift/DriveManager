type StorageRecord = Record<string, unknown>;

interface RuntimeApi {
  openOptionsPage?: () => void;
  getURL?: (path: string) => string;
}

interface TabsApi {
  create?: (options: { url: string }) => void;
}

interface StorageAreaApi {
  get: (
    keys?: string | string[] | StorageRecord | null,
    callback?: (result: StorageRecord) => void
  ) => Promise<StorageRecord> | void;
  set: (items: StorageRecord, callback?: () => void) => Promise<void> | void;
}

export interface ExtensionApi {
  runtime?: RuntimeApi;
  tabs?: TabsApi;
  storage?: {
    local?: StorageAreaApi;
  };
}

const extensionApi = (): ExtensionApi => {
  const candidate = globalThis as typeof globalThis & { browser?: ExtensionApi; chrome?: ExtensionApi };

  if (candidate.browser) {
    return candidate.browser;
  }

  if (candidate.chrome) {
    return candidate.chrome;
  }

  return {};
};

const promisifyGet = (area: StorageAreaApi, keys?: string | string[] | StorageRecord | null) =>
  new Promise<StorageRecord>((resolve, reject) => {
    try {
      const result = area.get(keys, (callbackResult) => resolve(callbackResult));
      if (result && typeof (result as Promise<StorageRecord>).then === "function") {
        (result as Promise<StorageRecord>).then(resolve).catch(reject);
        return;
      }
    } catch (error) {
      reject(error);
    }
  });

const promisifySet = (area: StorageAreaApi, items: StorageRecord) =>
  new Promise<void>((resolve, reject) => {
    try {
      const result = area.set(items, () => resolve());
      if (result && typeof (result as Promise<void>).then === "function") {
        (result as Promise<void>).then(resolve).catch(reject);
        return;
      }
    } catch (error) {
      reject(error);
    }
  });

export const extensionStorage = {
  async get<T>(key: string, fallback: T): Promise<T> {
    const storage = extensionApi().storage?.local;

    if (storage) {
      const result = await promisifyGet(storage, key);
      return (result[key] as T | undefined) ?? fallback;
    }

    if (typeof localStorage === "undefined") {
      return fallback;
    }

    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  },
  async set<T>(key: string, value: T): Promise<void> {
    const storage = extensionApi().storage?.local;

    if (storage) {
      await promisifySet(storage, { [key]: value });
      return;
    }

    if (typeof localStorage !== "undefined") {
      localStorage.setItem(key, JSON.stringify(value));
    }
  }
};

export const extensionRuntime = {
  openOptionsPage() {
    const runtime = extensionApi().runtime;
    if (runtime?.openOptionsPage) {
      runtime.openOptionsPage();
      return;
    }

    const optionsUrl = runtime?.getURL?.("options.html") ?? "/options.html";
    extensionApi().tabs?.create?.({ url: optionsUrl });
  },
  openDashboardPage() {
    const url = extensionApi().runtime?.getURL?.("dashboard.html") ?? "/dashboard.html";
    extensionApi().tabs?.create?.({ url });
  }
};
