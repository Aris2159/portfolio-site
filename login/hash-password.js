//     node login/hash-password.js "your-password"
//  The real password is never stored anywhere: only its scrypt hash
const crypto = require("crypto");

// Read the password from the command line
const password = process.argv[2];

// Stop if no password was given
if (!password) {
    console.error('Usage: node login/hash-password.js "your-password"');
    process.exit(1);
}

// Random 16-byte salt so identical passwords get different hashes
const salt = crypto.randomBytes(16);

// scrypt is a slow, memory-hard hash designed for passwords
const hash = crypto.scryptSync(password, salt, 64);

// Format read by netlify/lib/auth.js:  scrypt$<salt>$<hash>
console.log(`scrypt$${salt.toString("hex")}$${hash.toString("hex")}`);
