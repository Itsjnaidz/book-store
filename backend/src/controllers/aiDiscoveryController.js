
const aiDiscoveryService = require("../services/aiDiscoveryService");

async function discover(req, res, next) {
  try {
    const data = await aiDiscoveryService.discoverBooks(req.body);

    res.status(200).json({
      success: true,
      data,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { discover };
