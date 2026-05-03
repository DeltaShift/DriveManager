const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

const isVisible = (element: Element | null) => {
  if (!(element instanceof HTMLElement)) {
    return false;
  }

  const style = window.getComputedStyle(element);
  return style.display !== "none" && style.visibility !== "hidden" && element.offsetParent !== null;
};

const findWithRetry = async (selectors: string[], timeout = 12000): Promise<HTMLElement | HTMLInputElement | null> => {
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

const click = (element: HTMLElement | HTMLInputElement) => {
  element.scrollIntoView({ block: "center", inline: "center" });
  element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  element.click();
};

const setValue = (input: HTMLInputElement, value: string) => {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
};

export async function createDriveFolder(finalName: string): Promise<{ success: boolean; error?: string }> {
  const newButton = await findWithRetry([
    "[aria-label*='New' i]",
    "button[aria-label*='New' i]",
    "[role='button'][aria-label*='New' i]"
  ]);

  if (!newButton) {
    return {
      success: false,
      error: `Please click New -> Folder and use this name: ${finalName}`
    };
  }

  click(newButton);
  await wait(400);

  const folderItem = await findWithRetry([
    "[role='menuitem'][aria-label*='Folder' i]",
    "[role='menuitem'][data-tooltip*='Folder' i]"
  ], 5000);

  if (!folderItem) {
    return {
      success: false,
      error: `Please click New -> Folder and use this name: ${finalName}`
    };
  }

  click(folderItem);
  await wait(400);

  const input = await findWithRetry([
    "input[aria-label*='Folder name' i]",
    "input[placeholder*='Folder name' i]",
    "[role='dialog'] input[type='text']"
  ], 6000);

  if (!(input instanceof HTMLInputElement)) {
    return {
      success: false,
      error: `Please click New -> Folder and use this name: ${finalName}`
    };
  }

  setValue(input, finalName);
  await wait(250);

  const createButton = await findWithRetry([
    "[role='dialog'] button[jsname]",
    "button[aria-label*='Create' i]"
  ], 5000);

  if (!createButton) {
    return {
      success: false,
      error: `Please click New -> Folder and use this name: ${finalName}`
    };
  }

  click(createButton);
  await wait(800);
  return { success: true };
}
