// backend/routes/verify.js
const express = require('express');
const router = express.Router();
const forge = require('node-forge');
const multer = require('multer');
const fs = require('fs-extra');
const path = require('path');
const { CA } = require('../utils/ca');

const uploadsDir = path.join(__dirname, '../uploads');
fs.ensureDirSync(uploadsDir);

const upload = multer({ dest: uploadsDir });

// POST /api/verify
router.post('/', upload.fields([
  { name: 'document', maxCount: 1 },
  { name: 'signature', maxCount: 1 },
  { name: 'certificate', maxCount: 1 }
]), (req, res) => {
  const docPath = req.files['document'][0].path;
  const sigPath = req.files['signature'][0].path;
  const certPath = req.files['certificate'][0].path;

  const docBuffer = fs.readFileSync(docPath);
  const signatureB64 = fs.readFileSync(sigPath, 'utf8');
  const signature = forge.util.decode64(signatureB64);
  const userCertPem = fs.readFileSync(certPath, 'utf8');
  const userCert = forge.pki.certificateFromPem(userCertPem);

  // 1. Verify signature on document
  const publicKey = userCert.publicKey;
  const isValid = publicKey.verify(
    forge.md.sha256.create().update(docBuffer).digest().bytes(),
    signature
  );

  // 2. Check if user cert is issued by CA
  let isCA = false;
  try {
    isCA = CA.certificate.verify(userCert);
  } catch (e) {
    isCA = false;
  }

  if (isValid && isCA) {
    res.json({ message: 'Signature and certificate are VALID!' });
  } else {
    res.status(400).json({
      message: 'Signature or certificate is INVALID!',
      isSignatureValid: isValid,
      isCertValid: isCA
    });
  }
});

module.exports = router;
