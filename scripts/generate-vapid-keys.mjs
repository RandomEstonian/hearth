// Zero-dependency RFC 8292 VAPID Key Pair Generator for Android & Windows Web Push
// Run: node scripts/generate-vapid-keys.mjs

import crypto from 'node:crypto';

const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
  namedCurve: 'prime256v1',
});

const pubJwk = publicKey.export({ format: 'jwk' });
const privJwk = privateKey.export({ format: 'jwk' });

// Uncompressed EC point: 0x04 || X (32 bytes) || Y (32 bytes) = 65 bytes
const uncompressedPublicKey = Buffer.concat([
  Buffer.from([0x04]),
  Buffer.from(pubJwk.x, 'base64url'),
  Buffer.from(pubJwk.y, 'base64url'),
]);

const vapidPublicKey = uncompressedPublicKey.toString('base64url');
const vapidPrivateKey = privJwk.d;

console.log('\n=== Hearth Web Push VAPID Keys ===\n');
console.log('1) Put this PUBLIC key in Vercel Environment Variables (and Supabase Secrets):');
console.log(`   VITE_VAPID_PUBLIC_KEY=${vapidPublicKey}\n`);
console.log('2) Put these in Supabase Edge Function Secrets (NEVER put private key in Vercel frontend):');
console.log(`   VAPID_PUBLIC_KEY=${vapidPublicKey}`);
console.log(`   VAPID_PRIVATE_KEY=${vapidPrivateKey}`);
console.log('   VAPID_SUBJECT=mailto:your-email@example.com\n');
