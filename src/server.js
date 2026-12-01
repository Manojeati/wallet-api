const http = require('node:http');
const { Wallet, WalletError } = require('./wallet');

const wallet = new Wallet();

function sendJson(response, status, body) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let data = '';
    request.on('data', chunk => {
      data += chunk;
      if (data.length > 1_000_000) reject(new WalletError(413, 'PAYLOAD_TOO_LARGE', 'request body is too large'));
    });
    request.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch { reject(new WalletError(400, 'INVALID_JSON', 'request body must be valid JSON')); }
    });
    request.on('error', reject);
  });
}

async function handler(request, response) {
  try {
    const url = new URL(request.url, 'http://localhost');
    const parts = url.pathname.split('/').filter(Boolean);
    const body = ['POST', 'PUT', 'PATCH'].includes(request.method) ? await readJson(request) : {};

    if (request.method === 'POST' && url.pathname === '/accounts') {
      return sendJson(response, 201, wallet.createAccount());
    }
    if (request.method === 'POST' && parts.length === 3 && parts[0] === 'accounts' && parts[2] === 'deposits') {
      return sendJson(response, 200, wallet.deposit(parts[1], body.amount));
    }
    if (request.method === 'GET' && parts.length === 3 && parts[0] === 'accounts' && parts[2] === 'balance') {
      return sendJson(response, 200, wallet.balance(parts[1]));
    }
    if (request.method === 'POST' && url.pathname === '/transfers') {
      const result = wallet.transfer(body.fromAccountId, body.toAccountId, body.amount, request.headers['idempotency-key']);
      return sendJson(response, 200, result);
    }
    return sendJson(response, 404, { error: 'NOT_FOUND', message: 'route not found' });
  } catch (error) {
    const status = error instanceof WalletError ? error.status : 500;
    sendJson(response, status, {
      error: error.code || 'INTERNAL_ERROR',
      message: status === 500 ? 'internal server error' : error.message
    });
  }
}

function createServer() { return http.createServer(handler); }

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  createServer().listen(port, () => console.log(`Wallet API listening on http://localhost:${port}`));
}

module.exports = { createServer, handler };
