// backend/utils/ca.js
const forge = require('node-forge');
const fs = require('fs-extra');
const path = require('path');

const caKeyPath = path.join(__dirname, '../certs/ca.key.pem');
const caCertPath = path.join(__dirname, '../certs/ca.cert.pem');

// Ensure certs folder exists
fs.ensureDirSync(path.join(__dirname, '../certs'));

// Generate CA key and cert on first run
function initCA() {
  if (fs.existsSync(caKeyPath) && fs.existsSync(caCertPath)) {
    const caKeyPem = fs.readFileSync(caKeyPath, 'utf8');
    const caCertPem = fs.readFileSync(caCertPath, 'utf8');
    return {
      privateKey: forge.pki.privateKeyFromPem(caKeyPem),
      certificate: forge.pki.certificateFromPem(caCertPem)
    };
  } else {
    const keys = forge.pki.rsa.generateKeyPair(2048);
    const cert = forge.pki.createCertificate();
    cert.publicKey = keys.publicKey;
    cert.serialNumber = '01';
    cert.validity.notBefore = new Date();
    cert.validity.notAfter = new Date();
    cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 10);

    const attrs = [
      { name: 'commonName', value: 'Secure Legal CA' },
      { name: 'countryName', value: 'NP' }
    ];
    cert.setSubject(attrs);
    cert.setIssuer(attrs);
    cert.sign(keys.privateKey, forge.md.sha256.create());

    fs.writeFileSync(caKeyPath, forge.pki.privateKeyToPem(keys.privateKey));
    fs.writeFileSync(caCertPath, forge.pki.certificateToPem(cert));
    return { privateKey: keys.privateKey, certificate: cert };
  }
}

const CA = initCA();

function signUserCert(username, userPublicKey) {
  const cert = forge.pki.createCertificate();
  cert.publicKey = userPublicKey;
  cert.serialNumber = String(Date.now());
  cert.validity.notBefore = new Date();
  cert.validity.notAfter = new Date();
  cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 1);

  const userAttrs = [
    { name: 'commonName', value: username },
    { name: 'organizationName', value: 'Secure Legal Portal' }
  ];
  cert.setSubject(userAttrs);
  cert.setIssuer(CA.certificate.subject.attributes);
  cert.sign(CA.privateKey, forge.md.sha256.create());
  return cert;
}

module.exports = {
  CA,
  signUserCert
};
