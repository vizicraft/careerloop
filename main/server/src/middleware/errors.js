export function notFound(_req, res) {
  res.status(404).json({ error: 'Not found' });
}

export function errorHandler(err, _req, res, _next) {
  const status = err.status && Number.isInteger(err.status) ? err.status : 500;
  const payload = { error: status >= 500 ? 'Internal server error' : err.message || 'Request failed' };
  if (err.issues) payload.issues = err.issues;
  if (status >= 500) console.error(err);
  res.status(status).json(payload);
}
