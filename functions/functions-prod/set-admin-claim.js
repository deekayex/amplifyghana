// One-off local utility — not deployed as a Cloud Function (not exported from index.js).
// Usage:
//   1. Firebase console -> Project settings -> Service accounts -> Generate new private key.
//      Save the downloaded JSON somewhere outside the repo (do NOT commit it).
//   2. From this directory (functions/functions-prod), run:
//        GOOGLE_APPLICATION_CREDENTIALS="C:\path\to\key.json" node set-admin-claim.js you@example.com
//      (PowerShell: $env:GOOGLE_APPLICATION_CREDENTIALS="C:\path\to\key.json"; node set-admin-claim.js you@example.com)
//   3. Delete the downloaded key file once done.

const admin = require("firebase-admin");

const email = process.argv[2];
if (!email) {
  console.error("Usage: node set-admin-claim.js <email>");
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.applicationDefault(),
});

admin
  .auth()
  .getUserByEmail(email)
  .then((user) => admin.auth().setCustomUserClaims(user.uid, { admin: true }))
  .then(() => {
    console.log(`Set admin:true claim on ${email}. Sign out and back in on the admin app for it to take effect.`);
    process.exit(0);
  })
  .catch((err) => {
    console.error("Failed to set admin claim:", err);
    process.exit(1);
  });
