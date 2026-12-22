/** run は、失敗も自分で扱う。 */
export function oneAtATime(run: () => Promise<void>): () => Promise<void> {
  let isRunning = false;
  let isRequestedAgain = false;
  return async () => {
    if (isRunning) {
      isRequestedAgain = true;
      return;
    }
    isRunning = true;
    do {
      isRequestedAgain = false;
      await run();
    } while (isRequestedAgain);
    isRunning = false;
  };
}
