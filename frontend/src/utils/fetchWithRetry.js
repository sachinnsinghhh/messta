/**
 * Fetches a URL with automatic retries for transient server wake-ups (e.g., Render cold starts).
 * Aborts cleanly if the caller's AbortSignal fires.
 */
export async function fetchWithRetry(url, options = {}, config = {}) {
  const {
    retries = 3,
    retryDelayMs = 2500,
    timeoutMs = 22000,
    onRetry,
  } = config;

  const { signal: externalSignal, ...fetchOptions } = options;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    if (externalSignal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    const controller = new AbortController();
    const abortFromParent = () => controller.abort();
    externalSignal?.addEventListener("abort", abortFromParent, { once: true });
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, { ...fetchOptions, signal: controller.signal });
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener("abort", abortFromParent);

      if (res.ok || res.status < 500 || attempt === retries) {
        return res;
      }
    } catch (err) {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener("abort", abortFromParent);

      if (externalSignal?.aborted || attempt === retries) {
        throw err;
      }
    }

    if (typeof onRetry === "function") {
      onRetry(attempt + 1, retries);
    }

    await new Promise((resolve, reject) => {
      const delay = retryDelayMs * (attempt + 1);
      const timer = setTimeout(() => {
        externalSignal?.removeEventListener("abort", onAbortWait);
        resolve();
      }, delay);
      const onAbortWait = () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      };
      externalSignal?.addEventListener("abort", onAbortWait, { once: true });
    });
  }

  throw new Error("Request failed after retries");
}
