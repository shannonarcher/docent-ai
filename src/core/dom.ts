export type WaitForElementOptions = {
  timeoutMs?: number;
  signal?: AbortSignal;
};

export function waitForElement(
  resolve: () => Element | null,
  { timeoutMs = 10_000, signal }: WaitForElementOptions = {},
): Promise<Element> {
  return new Promise((resolvePromise, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }

    const initial = resolve();
    if (initial) {
      resolvePromise(initial);
      return;
    }

    const observer = new MutationObserver(() => {
      const el = resolve();
      if (el) {
        cleanup();
        resolvePromise(el);
      }
    });

    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("target_not_found"));
    }, timeoutMs);

    const onAbort = () => {
      cleanup();
      reject(new DOMException("Aborted", "AbortError"));
    };

    const cleanup = () => {
      observer.disconnect();
      window.clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    };

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["hidden", "aria-hidden", "style", "class", "data-guide-id"],
    });

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
