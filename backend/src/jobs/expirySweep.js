const { sweepOnce } = require("../services/expiryService");

function startExpirySweep() {
  const seconds = parseInt(process.env.EXPIRY_SWEEP_SECONDS) || 60;
  let running = false;

  const tick = async () => {
    if (running) return; // never overlap two runs
    running = true;
    try {
      const stats = await sweepOnce();
      if (stats.checked) console.log("[sweep]", JSON.stringify(stats));
    } catch (err) {
      console.error("[sweep] Run failed:", err.message);
    } finally {
      running = false;
    }
  };

  const timer = setInterval(tick, seconds * 1000);
  timer.unref(); // does not keep the process alive on its own
  console.log(`Expiry sweep running every ${seconds}s`);
  return timer;
}

module.exports = { startExpirySweep };