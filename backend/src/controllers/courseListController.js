const service = require("../services/courseListService");

// fn(req) returns { data, meta? }
const handle = (fn, status = 200) => async (req, res, next) => {
  try {
    const { data, meta } = await fn(req);
    res.status(status).json({ success: true, data, ...(meta ? { meta } : {}) });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  list: handle(async (req) => {
    const { lists, meta } = await service.listLists(req.query, false);
    return { data: lists, meta };
  }),
  adminList: handle(async (req) => {
    const { lists, meta } = await service.listLists(req.query, true);
    return { data: lists, meta };
  }),
  getPublic: handle(async (req) => ({ data: await service.getPublicView(req.params.idOrCode) })),
  adminGet: handle(async (req) => ({ data: await service.getAdminView(req.params.id) })),
  create: handle(async (req) => ({ data: await service.create(req.body) }), 201),
  update: handle(async (req) => ({ data: await service.update(req.params.id, req.body) })),
  publish: handle(async (req) => ({ data: await service.publish(req.params.id) })),
  unpublish: handle(async (req) => ({ data: await service.unpublish(req.params.id) })),
  remove: handle(async (req) => {
    await service.remove(req.params.id);
    return { data: { deleted: true } };
  }),
  addToCart: handle(async (req) => ({
    data: await service.addToCart(req.params.id, req.user._id, req.body),
  })),
};