// backend/routes/sign.js
const express = require('express');
const router = express.Router();
const forge = require('node-forge');
const multer = require('multer');
const fs = require('fs-extra');
const path = require('path');

const usersDir = path.join(__dirname, '../users');
const uploadsDir = path.join(__dirname, '../uploads');
fs.ensureDirSync(uploadsDir);

const upload = multer({ dest: uploadsDir });

// POST /api/sign (username, file upload)
router.post('/', upload.single('document'), (req, res) => {
  const { username } = req.body;
  if (!username || !req.file)
    return res.status(400).json({ error: 'Username and document required.' });

  const userPath = path.join(usersDir, username);
  if (!fs.existsSync(userPath))
    return res.status(404).json({ error: 'User not found.' });

  const privateKeyPem = fs.readFileSync(path.join(userPath, 'privateKey.pem'), 'utf8');
  const privateKey = forge.pki.privateKeyFromPem(privateKeyPem);

  // Read document
  const docPath = req.file.path;
  const docBuffer = fs.readFileSync(docPath);
  const docDigest = forge.md.sha256.create().update(docBuffer).digest().bytes();

  // Sign the document hash
  const signature = privateKey.sign(forge.md.sha256.create().update(docBuffer));
  const signatureB64 = forge.util.encode64(signature);

  // Save signature file
  const sigPath = `${docPath}.sig`;
  fs.writeFileSync(sigPath, signatureB64);

  res.json({
    message: 'Document signed!',
    signature: signatureB64,
    signatureFile: path.basename(sigPath),
    documentFile: req.file.filename
  });
});

module.exports = router;
