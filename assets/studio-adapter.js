// The production studio uses the same Firebase project as the public site.
import { firebaseConfig, SITE } from './firebase-config.js';

const base = `https://www.gstatic.com/firebasejs/${SITE.firebaseVersion}`;
const [core, store, users] = await Promise.all([
  import(`${base}/firebase-app.js`),
  import(`${base}/firebase-firestore.js`),
  import(`${base}/firebase-auth.js`),
]);
const app = core.initializeApp(firebaseConfig);
export default { ...store, ...users, db: store.getFirestore(app), auth: users.getAuth(app) };
