const forge = require(require('path').join(__dirname, 'node_modules', 'node-forge'));
const fs = require('fs');
const path = require('path');
const os = require('os');

const DATA_DIR = process.platform === 'win32'
  ? 'D:\\Claude\\productivity'
  : path.join(os.homedir(), 'Claude', 'productivity');

const CERT_DIR = path.join(DATA_DIR, 'certs');
const CERT_FILE = path.join(CERT_DIR, 'cert.pem');
const KEY_FILE  = path.join(CERT_DIR, 'key.pem');

fs.mkdirSync(CERT_DIR, { recursive: true });

console.log('Generating self-signed certificate for localhost...');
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
fs.writeFileSync(KEY_FILE,  forge.pki.privateKeyToPem(keys.privateKey));

console.log('✅ Certificate generated successfully!');
console.log('   Cert:', CERT_FILE);
console.log('   Key: ', KEY_FILE);
console.log('');
if (process.platform === 'win32') {
  console.log('Next step — trust the cert (run as Administrator):');
  console.log('  Import-Certificate -FilePath "' + CERT_FILE + '" -CertStoreLocation "Cert:\\LocalMachine\\Root"');
} else {
  console.log('Next step — trust the cert (Mac):');
  console.log('  sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain "' + CERT_FILE + '"');
}
