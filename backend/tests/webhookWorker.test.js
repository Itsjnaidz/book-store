
jest.mock("../src/services/webhookService", () => ({
  processNextQueuedEvent: jest.fn(),
}));

const {
  processNextQueuedEvent,
} = require("../src/services/webhookService");

const {
  startWebhookWorker,
} = require("../src/jobs/webhookWorker");

describe("Maya Webhook Worker", () => {
  const originalProvider = process.env.PAYMENT_PROVIDER;
  const originalInterval = process.env.WEBHOOK_WORKER_INTERVAL_MS;
  const originalBatchSize = process.env.WEBHOOK_WORKER_BATCH_SIZE;

  let timers = [];

  afterEach(() => {
    timers.forEach((timer) => clearInterval(timer));
    timers = [];

    process.env.PAYMENT_PROVIDER = originalProvider;

    if (originalInterval === undefined) {
      delete process.env.WEBHOOK_WORKER_INTERVAL_MS;
    } else {
      process.env.WEBHOOK_WORKER_INTERVAL_MS = originalInterval;
    }

    if (originalBatchSize === undefined) {
      delete process.env.WEBHOOK_WORKER_BATCH_SIZE;
    } else {
      process.env.WEBHOOK_WORKER_BATCH_SIZE = originalBatchSize;
    }

    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  function flushAsync() {
    return new Promise((resolve) => setImmediate(resolve));
  }

  it("does not start when the active provider is Mock", () => {
    process.env.PAYMENT_PROVIDER = "mock";

    const result = startWebhookWorker();

    expect(result).toBeNull();
    expect(processNextQueuedEvent).not.toHaveBeenCalled();
  });

  it("starts for Maya and immediately checks the queue", async () => {
    process.env.PAYMENT_PROVIDER = "maya";
    process.env.WEBHOOK_WORKER_INTERVAL_MS = "60000";

    processNextQueuedEvent.mockResolvedValue({
      claimed: false,
    });

    const timer = startWebhookWorker();
    timers.push(timer);

    expect(timer).toBeDefined();

    await flushAsync();

    expect(processNextQueuedEvent).toHaveBeenCalledTimes(1);
  });

  it("processes no more than the configured batch size per cycle", async () => {
    process.env.PAYMENT_PROVIDER = "maya";
    process.env.WEBHOOK_WORKER_INTERVAL_MS = "60000";
    process.env.WEBHOOK_WORKER_BATCH_SIZE = "2";

    processNextQueuedEvent.mockResolvedValue({
      claimed: true,
      processed: true,
    });

    const timer = startWebhookWorker();
    timers.push(timer);

    await flushAsync();

    expect(processNextQueuedEvent).toHaveBeenCalledTimes(2);
  });
});
