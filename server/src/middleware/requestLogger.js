/**
 * requestLogger — a tiny, dependency-free request logger. Logs method, path and
 * response time so you can see the API working during a demo.
 */
export function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms}ms)`);
  });
  next();
}
