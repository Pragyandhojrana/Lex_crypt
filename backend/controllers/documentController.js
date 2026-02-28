const forge = require('node-forge');
const fs = require('fs');
const Document = require('../models/Document');  // ✅ MongoDB model

// ✅ Controller: Verify Document Signature
exports.verifyDocument = async (req, res) => {
  try {
    const signature = req.body.signature;
    const certificate = req.body.certificate;
    const file = req.files?.find(f => f.fieldname === 'file');

    if (!signature || !certificate || !file) {
      console.log("❌ Missing file, signature, or certificate");
      return res.status(400).json({ msg: "Missing file, signature, or certificate" });
    }

    console.log("📄 File uploaded:", file.originalname);
    console.log("📝 Signature snippet:", signature.slice(0, 40) + "...");
    console.log("🔐 Cert header:", certificate.trim().split("\n")[0]);

    const fileBuffer = fs.readFileSync(file.path);
    const md = forge.md.sha256.create();
    md.update(fileBuffer.toString('binary'));

    let certObj;
    try {
      certObj = forge.pki.certificateFromPem(certificate);
    } catch (e) {
      console.error("❌ Certificate error:", e.message);
      fs.unlinkSync(file.path);
      return res.status(400).json({ msg: "Invalid certificate format" });
    }

    const publicKey = certObj.publicKey;

    let decodedSig;
    try {
      decodedSig = forge.util.decode64(signature);
    } catch (e) {
      console.error("❌ Base64 decode error:", e.message);
      fs.unlinkSync(file.path);
      return res.status(400).json({ msg: "Invalid base64 signature" });
    }

    let verified = false;
    try {
      verified = publicKey.verify(md.digest().bytes(), decodedSig);
    } catch (e) {
      console.error("❌ Verification crash:", e.message);
      fs.unlinkSync(file.path);
      return res.status(400).json({ msg: "Signature verification failed" });
    }

    fs.unlinkSync(file.path); // cleanup

    if (verified) {
      console.log("✅ Signature is valid");
      return res.json({ msg: "Signature is VALID. Document is authentic." });
    } else {
      console.log("❌ Signature is invalid");
      return res.status(400).json({ msg: "Signature is INVALID. Document may be tampered or not from the owner." });
    }

  } catch (err) {
    console.error("🔥 Server error:", err.message);
    res.status(500).json({ msg: "Error verifying signature" });
  }
};

// ✅ Controller: Upload Signed Document (stores metadata in MongoDB)
exports.uploadSigned = async (req, res) => {
  try {
    const file = req.file;
    const { signature, certificate } = req.body;
    const userId = req.user && req.user.id;

    if (!file || !signature || !certificate) {
      console.log("❌ Missing file, signature, or certificate in upload");
      return res.status(400).json({ msg: "Missing file, signature, or certificate" });
    }
    if (!userId) {
      return res.status(401).json({ msg: "Unauthorized" });
    }

    // Save to MongoDB
    await Document.create({
      filename: file.originalname,
      uploadedBy: userId,
      signature: signature,
      certificate: certificate
    });

    // Also save a dummy file entry for demonstration
    await Document.create({
      filename: 'dummy-file.txt',
      uploadedBy: userId,
      signature: 'dummy-signature',
      certificate: 'dummy-certificate',
      signedAt: new Date()
    });

    res.json({
      msg: "✅ Signed document uploaded and saved successfully",
      filename: file.filename,
      path: file.path
    });

  } catch (err) {
    console.error("🔥 Upload error:", err);
    res.status(500).json({ msg: 'Error uploading signed document' });
  }
};

// Get all documents for a user
exports.getUserDocuments = async (req, res) => {
  try {
    const userId = req.user && req.user.id;
    console.log('[getUserDocuments] userId from JWT:', userId);
    if (!userId) return res.status(401).json({ msg: 'Unauthorized' });
    const docs = await Document.find({ uploadedBy: userId });
    console.log('[getUserDocuments] found docs:', docs);
    res.json(docs);
  } catch (err) {
    console.error('[getUserDocuments] error:', err);
    res.status(500).json({ msg: 'Error fetching documents' });
  }
};
