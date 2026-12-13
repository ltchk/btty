const urls = ['http://127.0.0.1:5000/auth/login', 'http://127.0.0.1:3000/auth/can-register', 'http://127.0.0.1:4200/auth/login', 'http://127.0.0.1:3002/health/status'];
Promise.all(urls.map(async url => {
  const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`Health endpoint returned ${response.status}`);
})).then(() => process.exit(0)).catch(() => process.exit(1));
