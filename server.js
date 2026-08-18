const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

// ── Cross-platform data directory ──
const DATA_DIR = process.platform === 'win32'
  ? 'D:\\Claude\\productivity'
  : path.join(os.homedir(), 'Claude', 'productivity');

const HTTPS_PORT = 4243;
const HTTP_PORT  = 4242;
const CERT_DIR   = path.join(DATA_DIR, 'certs');
const CERT_FILE  = path.join(CERT_DIR, 'cert.pem');
const KEY_FILE   = path.join(CERT_DIR, 'key.pem');

function generateSelfSignedCert() {
  if (fs.existsSync(CERT_FILE) && fs.existsSync(KEY_FILE)) {
    console.log('✅ Using existing certificate');
    return true;
  }
  fs.mkdirSync(CERT_DIR, { recursive: true });
  try {
    const forgePath = path.join(DATA_DIR, 'node_modules', 'node-forge');
    const forge = require(forgePath);
    const keys = forge.pki.rsa.generateKeyPair(2048);
    const cert = forge.pki.createCertificate();
    cert.publicKey = keys.publicKey;
    cert.serialNumber = '01';
    cert.validity.notBefore = new Date();
    cert.validity.notAfter = new Date();
    cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 1);
    const attrs = [{ name: 'commonName', value: 'localhost' }];
    cert.setSubject(attrs);
    cert.setIssuer(attrs);
    cert.setExtensions([{
      name: 'subjectAltName',
      altNames: [{ type: 2, value: 'localhost' }, { type: 7, ip: '127.0.0.1' }]
    }]);
    cert.sign(keys.privateKey, forge.md.sha256.create());
    fs.writeFileSync(CERT_FILE, forge.pki.certificateToPem(cert));
    fs.writeFileSync(KEY_FILE, forge.pki.privateKeyToPem(keys.privateKey));
    console.log('✅ Self-signed certificate generated');
    return true;
  } catch(e) {
    console.error('❌ Certificate generation failed:', e.message);
    console.log('   Run: npm install node-forge --prefix "' + DATA_DIR + '"');
    return false;
  }
}

const MIME = { '.json': 'application/json', '.html': 'text/html' };

function handleRequest(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  const url = new URL(req.url, `https://localhost:${HTTPS_PORT}`);

  // ── API: GET state ──
  if (req.method === 'GET' && url.pathname === '/api/state') {
    try {
      const statePath = path.join(DATA_DIR, 'state.json');
      if (!fs.existsSync(statePath)) {
        fs.writeFileSync(statePath, JSON.stringify({ closedEmails: [], completedTasks: [], markedFlagged: [] }, null, 2));
      }
      const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(state));
    } catch(e) {
      res.writeHead(500);
      res.end(JSON.stringify({ error: e.message }));
    }
    return;
  }

  // ── API: POST state ──
  if (req.method === 'POST' && url.pathname === '/api/state') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const state = JSON.parse(body);
        const statePath = path.join(DATA_DIR, 'state.json');
        fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        console.log('✅ State saved from hub');
      } catch(e) {
        res.writeHead(500);
        res.end(JSON.stringify({ error: e.message }));
      }
    });
    return;
  }

  const filePath = path.join(DATA_DIR, path.basename(url.pathname));

  if (req.method === 'POST' && url.pathname === '/save') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const { file, data } = JSON.parse(body);
        const allowed = ['tasks.json', 'notes.json', 'sync.json', 'state.json'];
        if (!allowed.includes(file)) { res.writeHead(403); res.end('Forbidden'); return; }
        fs.writeFileSync(path.join(DATA_DIR, file), JSON.stringify(data, null, 2));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      } catch(e) { res.writeHead(500); res.end(e.message); }
    });
    return;
  }

  if (req.method === 'GET') {
    const safe = path.normalize(filePath).startsWith(DATA_DIR);
    if (!safe || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404); res.end('Not found'); return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'text/plain' });
    res.end(fs.readFileSync(filePath));
    return;
  }
  res.writeHead(405); res.end('Method not allowed');
}

// Start HTTP
http.createServer(handleRequest).listen(HTTP_PORT, '127.0.0.1', () => {
  console.log(`✅ HTTP  server: http://localhost:${HTTP_PORT}`);
});

// Start HTTPS
const certOk = generateSelfSignedCert();
if (certOk && fs.existsSync(CERT_FILE)) {
  const opts = { key: fs.readFileSync(KEY_FILE), cert: fs.readFileSync(CERT_FILE) };
  https.createServer(opts, handleRequest).listen(HTTPS_PORT, '127.0.0.1', () => {
    console.log(`✅ HTTPS server: https://localhost:${HTTPS_PORT}`);
    console.log(`   Serving from: ${DATA_DIR}`);
    console.log(`   Platform: ${process.platform}`);
  });
}
