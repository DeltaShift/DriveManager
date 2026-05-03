type RenameResult = {
  success: boolean;
  error?: string;
};

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

const isVisible = (element: Element | null) => {
  if (!(element instanceof HTMLElement)) {
    return false;
  }

  const style = window.getComputedStyle(element);
  return style.display !== "none" && style.visibility !== "hidden" && element.offsetParent !== null;
};

const waitForElement = async (selectors: string[], timeout = 20000): Promise<HTMLElement | HTMLInputElement | null> => {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeout) {
    for (const selector of selectors) {
      const match = document.querySelector(selector);
      if (match && isVisible(match)) {
        return match as HTMLElement | HTMLInputElement;
      }
    }
    await wait(250);
  }

  return null;
};

const simulateClick = (element: HTMLElement | HTMLInputElement) => {
  element.scrollIntoView({ block: "center", inline: "center" });
  element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  element.click();
};

const setNativeInputValue = (input: HTMLInputElement, value: string) => {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  descriptor?.set?.call(input, value);
};

const dispatchInputEvents = (input: HTMLInputElement) => {
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
};

const pressEnter = (element: HTMLElement | HTMLInputElement) => {
  element.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  element.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true }));
};

const verifyTitle = (finalName: string) => {
  if (document.title.includes(finalName)) {
    return true;
  }

  const visibleCandidates = [
    document.querySelector("input[aria-label*='title' i]"),
    document.querySelector("input[aria-label*='rename' i]"),
    document.querySelector(".docs-title-input"),
    document.querySelector(".docs-titlebar-title"),
    document.querySelector("[aria-label*='Untitled' i]")
  ];

  return visibleCandidates.some((candidate) => {
    if (!candidate) {
      return false;
    }

    if (candidate instanceof HTMLInputElement) {
      return candidate.value.trim() === finalName;
    }

    return (candidate.textContent ?? "").includes(finalName);
  });
};

const typeIntoInput = async (input: HTMLInputElement, finalName: string) => {
  simulateClick(input);
  input.focus();
  input.select();
  setNativeInputValue(input, "");
  dispatchInputEvents(input);
  setNativeInputValue(input, finalName);
  dispatchInputEvents(input);
  pressEnter(input);
  await wait(1000);
};

const strategyA = async (finalName: string) => {
  const input = await waitForElement([
    "input[aria-label*='Rename' i]",
    "input[aria-label*='title' i]",
    ".docs-title-input input"
  ], 12000);

  if (!(input instanceof HTMLInputElement)) {
    return false;
  }

  await typeIntoInput(input, finalName);
  return verifyTitle(finalName);
};

const strategyB = async (finalName: string) => {
  const clickableTitle = await waitForElement([
    ".docs-title-input",
    ".docs-titlebar-title",
    "[aria-label*='Untitled' i]",
    "[aria-label*='Rename' i]"
  ], 12000);

  if (!clickableTitle) {
    return false;
  }

  simulateClick(clickableTitle);
  clickableTitle.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
  await wait(400);

  const input = await waitForElement([
    "input[aria-label*='Rename' i]",
    "input[aria-label*='title' i]",
    ".docs-title-input input"
  ], 6000);

  if (!(input instanceof HTMLInputElement)) {
    return false;
  }

  await typeIntoInput(input, finalName);
  return verifyTitle(finalName);
};

const strategyC = async (finalName: string) => {
  const input = await waitForElement([
    "input[aria-label*='Rename' i]",
    "input[aria-label*='title' i]",
    ".docs-title-input input"
  ], 6000);

  if (!(input instanceof HTMLInputElement)) {
    return false;
  }

  simulateClick(input);
  input.focus();
  if (document.activeElement !== input) {
    return false;
  }

  input.select();
  setNativeInputValue(input, finalName);
  dispatchInputEvents(input);
  pressEnter(input);
  await wait(1000);
  return verifyTitle(finalName);
};

export async function renameGoogleEditorTitle(finalName: string): Promise<RenameResult> {
  await wait(1200);

  if (await strategyA(finalName)) {
    return { success: true };
  }

  if (await strategyB(finalName)) {
    return { success: true };
  }

  if (await strategyC(finalName)) {
    return { success: true };
  }

  return {
    success: false,
    error: `File opened, but automatic rename failed. Please rename it manually to: ${finalName}`
  };
}

(globalThis as typeof globalThis & {
  driveLifeRenameGoogleEditorTitle?: typeof renameGoogleEditorTitle;
}).driveLifeRenameGoogleEditorTitle = renameGoogleEditorTitle;
