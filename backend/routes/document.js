const express = require('express');
const multer = require('multer');
const { uploadSigned, verifyDocument, getUserDocuments } = require('../controllers/documentController');
const jwt = require('jsonwebtoken');

const router = express.Router();

// Multer storage setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});

const upload = multer({ storage });

// Simple JWT auth middleware
function authenticateJWT(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ msg: 'No token provided' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ msg: 'Invalid token' });
  }
}

// ✅ Accept any fields from frontend form
router.post('/upload-signed', authenticateJWT, upload.single('file'), uploadSigned);
router.post('/verify', upload.any(), verifyDocument); // <-- changed here
router.get('/user-documents', authenticateJWT, getUserDocuments);

module.exports = router;
