const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    name: String,
    email: { type: String, unique: true },
    password: String,              // hashed password
    publicKey: String,             // PEM public key
    certificate: String,           // PEM certificate
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', userSchema);
