const router = require('express').Router();
const ctrl = require('../controllers/application.controller');
const v = require('../validators/application.validators');
const validate = require('../middleware/validate');
const auth = require('../middleware/auth');

router.use(auth);

router.get('/stats', ctrl.stats); // must come before "/:id"
router.route('/')
  .get(v.list, validate, ctrl.list)
  .post(v.create, validate, ctrl.create);
router.route('/:id')
  .get(v.id, validate, ctrl.get)
  .patch(v.update, validate, ctrl.update)
  .delete(v.id, validate, ctrl.remove);

module.exports = router;
