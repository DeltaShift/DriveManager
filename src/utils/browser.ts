type StorageRecord = Record<string, unknown>;

interface RuntimeApi {
  openOptionsPage?: () => void;
  getURL?: (path: string) => string;
  sendMessage?: (
    message: unknown,
    callback?: (response?: unknown) => void
  ) => Promise<unknown> | void;
}

interface TabsApi {
  create?: (
    options: { url: string },
    callback?: (tab?: { id?: number }) => void
  ) => Promise<{ id?: number } | undefined> | void;
}

interface ScriptingApi {
  executeScript?: (details: unknown, callback?: (result?: unknown) => void) => Promise<unknown> | void;
}

interface StorageAreaApi {
  get: (
    keys?: string | string[] | StorageRecord | null,
    callback?: (result: StorageRecord) => void
  ) => Promise<StorageRecord> | void;
  set: (items: StorageRecord, callback?: () => void) => Promise<void> | void;
  remove?: (keys: string | string[], callback?: () => void) => Promise<void> | void;
}

export interface ExtensionApi {
  runtime?: RuntimeApi;
  tabs?: TabsApi;
  scripting?: ScriptingApi;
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

const promisifyRemove = (area: StorageAreaApi, keys: string | string[]) =>
  new Promise<void>((resolve, reject) => {
    if (!area.remove) {
      resolve();
      return;
    }

    try {
      const result = area.remove(keys, () => resolve());
      if (result && typeof (result as Promise<void>).then === "function") {
        (result as Promise<void>).then(resolve).catch(reject);
        return;
      }
    } catch (error) {
      reject(error);
    }
  });

const maybePromise = <T>(value: Promise<T> | void, resolve: (result: T) => void, reject: (reason?: unknown) => void) => {
  if (value && typeof (value as Promise<T>).then === "function") {
    (value as Promise<T>).then(resolve).catch(reject);
  }
};

const sendRuntimeMessage = <T>(message: unknown) =>
  new Promise<T>((resolve, reject) => {
    const runtime = extensionApi().runtime;
    if (!runtime?.sendMessage) {
      reject(new Error("Runtime messaging is not available."));
      return;
    }

    try {
      const result = runtime.sendMessage(message, (response) => resolve(response as T));
      maybePromise(result as Promise<T> | void, resolve, reject);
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
  },
  async remove(key: string): Promise<void> {
    const storage = extensionApi().storage?.local;

    if (storage) {
      await promisifyRemove(storage, key);
      return;
    }

    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(key);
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
  },
  async openTab(url: string): Promise<void> {
    await this.createTab(url);
  },
  async createTab(url: string): Promise<number | null> {
    const tabs = extensionApi().tabs;
    if (tabs?.create) {
      return new Promise<number | null>((resolve, reject) => {
        try {
          const result = tabs.create?.({ url }, (tab) => resolve(tab?.id ?? null));
          maybePromise(
            result as Promise<{ id?: number } | undefined> | void,
            (createdTab) => resolve(createdTab?.id ?? null),
            reject
          );
        } catch (error) {
          reject(error);
        }
      });
    }

    try {
      const response = await sendRuntimeMessage<{ ok?: boolean; tabId?: number | null; error?: string }>({
        type: "OPEN_TAB",
        url
      });
      if (response?.ok) {
        return response.tabId ?? null;
      }
      throw new Error(response?.error || "Unable to open a tab from this context.");
    } catch (error) {
      if (typeof window !== "undefined") {
        window.open(url, "_blank", "noopener,noreferrer");
      }
      if (error instanceof Error) {
        console.error(error);
      }
      return null;
    }
  }
};
