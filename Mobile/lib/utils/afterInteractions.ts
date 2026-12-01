/**
 * Runs `task` once the JS thread is idle (e.g. after a navigation animation),
 * replacing `InteractionManager.runAfterInteractions`, which React Native 0.88
 * (Expo SDK 58) removed. Returns a cancel function for effect cleanups.
 */
export function runAfterInteractions(task: () => void, timeoutMs = 500): () => void {
  if (typeof requestIdleCallback === 'function') {
    const id = requestIdleCallback(task, { timeout: timeoutMs });
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(task, 0);
  return () => clearTimeout(id);
}
