/**
 * Express 4 does not forward rejected promises from async route handlers to
 * the error middleware – an unhandled rejection crashes the whole server
 * (ts-node-dev then waits for a file change before restarting).
 *
 * This patches Express' Layer so any promise returned by a handler has its
 * rejection passed to `next(err)`, letting `errorHandler` respond normally.
 * Import this module once, before routes are registered.
 */
// eslint-disable-next-line @typescript-eslint/no-var-requires
const Layer = require('express/lib/router/layer');

if (!Layer.prototype.__asyncPatched) {
  const original = Layer.prototype.handle_request;
  Layer.prototype.handle_request = function handleRequest(req: any, res: any, next: any) {
    const fn = this.handle;
    // Error-handling middleware (4 args) keeps the original behaviour
    if (fn.length > 3) return original.call(this, req, res, next);
    try {
      const ret = fn(req, res, next);
      if (ret && typeof ret.catch === 'function') {
        ret.catch((err: any) => next(err || new Error('Unknown async error')));
      }
    } catch (err) {
      next(err);
    }
  };
  Layer.prototype.__asyncPatched = true;
}

export {};
