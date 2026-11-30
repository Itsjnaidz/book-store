const dashboardService = require("../services/dashboardService");

async function summary(req, res, next) {
  try {
    const data = await dashboardService.getDashboard(req.query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function stockLogs(req, res, next) {
  try {
    const { logs, meta } = await dashboardService.listStockLogs(req.query);
    res.status(200).json({ success: true, data: logs, meta });
  } catch (err) {
    next(err);
  }
}

module.exports = { summary, stockLogs };