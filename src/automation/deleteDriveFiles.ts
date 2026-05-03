export async function runDeleteAutomation(finalName: string): Promise<{
  result: "moved_to_trash" | "not_found" | "multiple_matches" | "failed";
  error?: string;
}> {
  const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

  const normalizeText = (value: string | null | undefined) => String(value || "").replace(/\s+/g, " ").trim();

  const isVisible = (element: Element | null) => {
    if (!(element instanceof HTMLElement)) {
      return false;
    }

    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
  };

  const simulateClick = (element: HTMLElement) => {
    element.scrollIntoView({ block: "center", inline: "center" });
    element.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    element.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
    element.click();
  };

  const openContextMenu = (element: HTMLElement) => {
    element.scrollIntoView({ block: "center", inline: "center" });
    element.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, button: 2 }));
  };

  const candidateSelectors = [
    "[role='row']",
    "[role='gridcell']",
    "[data-target='doc']",
    "div[aria-label]",
    "c-wiz [role='row']",
    ".a-U-ye"
  ];

  const findRowsByExactText = (targetText: string) => {
    const normalizedTarget = normalizeText(targetText);
    const results = new Map<HTMLElement, HTMLElement>();

    for (const selector of candidateSelectors) {
      for (const node of Array.from(document.querySelectorAll(selector))) {
        if (!(node instanceof HTMLElement) || !isVisible(node)) {
          continue;
        }
        if (normalizeText(node.textContent) !== normalizedTarget) {
          continue;
        }
        const row =
          node.closest("[role='row'], [data-target='doc'], .a-U-ye") ??
          node.closest("[role='gridcell']") ??
          node;
        if (row instanceof HTMLElement && isVisible(row)) {
          results.set(row, row);
        }
      }
    }

    for (const node of Array.from(document.querySelectorAll("*"))) {
      if (!(node instanceof HTMLElement) || !isVisible(node)) {
        continue;
      }
      if (normalizeText(node.textContent) !== normalizedTarget) {
        continue;
      }
      const row =
        node.closest("[role='row'], [data-target='doc'], .a-U-ye") ??
        node.closest("[role='gridcell']") ??
        node;
      if (row instanceof HTMLElement && isVisible(row)) {
        results.set(row, row);
      }
    }

    return Array.from(results.values());
  };

  const findVisibleAction = (labels: string[]) => {
    const normalizedLabels = labels.map((label) => normalizeText(label.toLowerCase()));
    for (const node of Array.from(document.querySelectorAll("button, [role='button'], [role='menuitem'], div, span"))) {
      if (!(node instanceof HTMLElement) || !isVisible(node)) {
        continue;
      }
      const text = normalizeText(node.textContent?.toLowerCase());
      if (!text) {
        continue;
      }
      if (normalizedLabels.some((label) => text === label || text.includes(label))) {
        return node;
      }
    }
    return null;
  };

  const waitForSearchResults = async (timeoutMs = 15000) => {
    const startTime = Date.now();
    while (Date.now() - startTime < timeoutMs) {
      const loadingIndicators = Array.from(document.querySelectorAll("[role='progressbar'], .a-T-x, .k-ta-p"));
      const stillLoading = loadingIndicators.some((node) => isVisible(node));
      const visibleCandidates = Array.from(document.querySelectorAll(candidateSelectors.join(","))).filter((node) => isVisible(node));
      if (!stillLoading && visibleCandidates.length > 0) {
        return true;
      }
      await wait(300);
    }
    return false;
  };

  const approveConfirmationIfPresent = async () => {
    const startTime = Date.now();
    const allowedTexts = ["move to trash", "ok", "yes", "remove", "delete"];
    const blockedTexts = ["delete forever", "permanently delete"];
    while (Date.now() - startTime < 3000) {
      const button = findVisibleAction(allowedTexts);
      if (button) {
        const text = normalizeText(button.textContent?.toLowerCase());
        if (!blockedTexts.some((blocked) => text.includes(blocked))) {
          simulateClick(button);
          return;
        }
      }
      await wait(200);
    }
  };

  const verifyRemovedFromResults = async (targetText: string) => {
    const normalizedTarget = normalizeText(targetText);
    const startTime = Date.now();
    while (Date.now() - startTime < 5000) {
      const matches = findRowsByExactText(normalizedTarget);
      if (matches.length === 0) {
        return true;
      }
      const pageText = normalizeText(document.body.textContent);
      if (/moved to trash|trashed|removed/i.test(pageText)) {
        return true;
      }
      await wait(300);
    }
    return false;
  };

  const tryDeleteKey = async (row: HTMLElement) => {
    row.focus();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", code: "Delete", bubbles: true }));
    document.dispatchEvent(new KeyboardEvent("keyup", { key: "Delete", code: "Delete", bubbles: true }));
    await wait(900);
    await approveConfirmationIfPresent();
    return verifyRemovedFromResults(finalName);
  };

  const tryContextMenuDelete = async (row: HTMLElement) => {
    openContextMenu(row);
    await wait(600);
    const action = findVisibleAction(["move to trash", "remove", "trash"]);
    if (!action) {
      return false;
    }
    const text = normalizeText(action.textContent?.toLowerCase());
    if (text.includes("delete forever") || text.includes("permanently delete")) {
      return false;
    }
    simulateClick(action);
    await wait(900);
    await approveConfirmationIfPresent();
    return verifyRemovedFromResults(finalName);
  };

  const tryToolbarDelete = async () => {
    const action = findVisibleAction(["move to trash", "remove"]);
    if (!action) {
      return false;
    }
    const text = normalizeText(action.textContent?.toLowerCase());
    if (text.includes("delete forever") || text.includes("permanently delete")) {
      return false;
    }
    simulateClick(action);
    await wait(900);
    await approveConfirmationIfPresent();
    return verifyRemovedFromResults(finalName);
  };

  const ready = await waitForSearchResults();
  if (!ready) {
    return { result: "failed", error: "Google Drive search results did not finish loading." };
  }

  const exactMatches = findRowsByExactText(finalName);
  if (exactMatches.length === 0) {
    return { result: "not_found" };
  }
  if (exactMatches.length > 1) {
    return { result: "multiple_matches" };
  }

  const targetRow = exactMatches[0];
  simulateClick(targetRow);
  await wait(500);

  if (await tryDeleteKey(targetRow)) {
    return { result: "moved_to_trash" };
  }
  if (await tryContextMenuDelete(targetRow)) {
    return { result: "moved_to_trash" };
  }
  if (await tryToolbarDelete()) {
    return { result: "moved_to_trash" };
  }

  return {
    result: "failed",
    error: "Could not find a safe Move to trash action for the exact search result."
  };
}
