/** Shared middleware: async wrapper, zod validation, 404, and error handler. */

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Validate req[source] against a zod schema; replaces it with the parsed value. */
export const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    return res.status(400).json({
      error: 'Validation failed',
      details: result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  req[source] = result.data;
  next();
};

export const notFound = (req, res) => res.status(404).json({ error: `Not found: ${req.method} ${req.originalUrl}` });

export const errorHandler = (err, _req, res, _next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error('💥', err);
  res.status(status).json({
    error: err.publicMessage || (status >= 500 ? 'Internal server error' : err.message),
  });
};
