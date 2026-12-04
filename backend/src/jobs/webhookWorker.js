
const {
  processNextQueuedEvent,
} = require("../services/webhookService");

function startWebhookWorker() {
  const provider = (
    process.env.PAYMENT_PROVIDER || "paymongo"
  ).trim().toLowerCase();

  // Maya events must only be processed through the Maya provider.
  if (provider !== "maya") {
    console.log(
      `[webhook-worker] Not started. Active provider: ${provider}`
    );

    return null;
  }

  const intervalMs = Math.max(
    1000,
    parseInt(process.env.WEBHOOK_WORKER_INTERVAL_MS, 10) || 2000
  );

  const batchSize = Math.min(
    50,
    Math.max(
      1,
      parseInt(process.env.WEBHOOK_WORKER_BATCH_SIZE, 10) || 10
    )
  );

  let running = false;

  const tick = async () => {
    if (running) return;

    running = true;

    let claimed = 0;
    let processed = 0;
    let failed = 0;

    try {
      for (let i = 0; i < batchSize; i++) {
        const result = await processNextQueuedEvent();

        if (!result || !result.claimed) {
          break;
        }

        claimed++;

        if (result.processed) {
          processed++;
        } else {
          failed++;
        }
      }

      if (claimed > 0) {
        console.log(
          "[webhook-worker]",
          JSON.stringify({
            claimed,
            processed,
            failed,
          })
        );
      }
    } catch (err) {
      console.error(
        "[webhook-worker] Run failed:",
        err.message
      );
    } finally {
      running = false;
    }
  };

  const timer = setInterval(() => {
    void tick();
  }, intervalMs);

  // The worker must not independently keep Node.js alive.
  timer.unref();

  console.log(
    `[webhook-worker] Running every ${intervalMs}ms; batch size ${batchSize}`
  );

  // Recover pending events immediately after startup.
  void tick();

  return timer;
}

module.exports = {
  startWebhookWorker,
};
