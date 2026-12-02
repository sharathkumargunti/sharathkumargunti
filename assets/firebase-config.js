// ONE place for the Firebase project settings and a few site-wide switches.
// Imported by index, notes, every generated essay page and the admin panel, and
// read by scripts/build.mjs (so the static build and the browser always agree).
//
// Firebase web keys are not secrets: they only identify the project. What protects
// your data is firestore.rules, plus restricting this key by HTTP referrer in
// Google Cloud Console (APIs & Services > Credentials).

export const firebaseConfig = {
  apiKey: "AIzaSyBQjkNDJcYSzURKXTfC4DWVGTpwlhPADPY",
  authDomain: "sharathkumargunti-e14ea.firebaseapp.com",
  projectId: "sharathkumargunti-e14ea",
  storageBucket: "sharathkumargunti-e14ea.firebasestorage.app",
  messagingSenderId: "1096886966800",
  appId: "1:1096886966800:web:cde6e33a76e3912434c895",
  measurementId: "G-XE5RVTCFLN"
};

export const SITE = {
  // Canonical address used in links, sitemap, RSS and social cards. If you add a
  // custom domain later, change it here and redeploy.
  url: "https://sharathkumargunti.web.app",
  name: "Sharath Kumar Gunti",
  // Shown as a mail icon on the home page when filled in, e.g. "you@example.com".
  contactEmail: "",
  // Firebase Analytics on the public pages (never on the admin panel). Visitors who
  // send Do Not Track or Global Privacy Control are skipped. Set to false to turn off.
  analytics: true,
  // One version for every dynamic Firebase import on the site.
  firebaseVersion: "12.10.0",
  // Your profiles. The icon row on the home page and the "Elsewhere" list in every footer are
  // written from this list on each build, so this is the only place to edit a link.
  // `icon` is one of: instagram, youtube, x-twitter, snapchat, pinterest, facebook, whatsapp, telegram.
  socials: [
    { id: "instagram", name: "Instagram", handle: "@sharathkumargunti", url: "https://www.instagram.com/sharathkumargunti", icon: "instagram" },
    { id: "youtube", name: "YouTube", handle: "@rightone01", url: "https://youtube.com/@rightone01", icon: "youtube" },
    { id: "x", name: "X", handle: "@sharath_gunti", url: "https://x.com/sharath_gunti", icon: "x-twitter" },
    { id: "snapchat", name: "Snapchat", handle: "sharathkumar.g", url: "https://www.snapchat.com/add/sharathkumar.g", icon: "snapchat" },
    { id: "pinterest", name: "Pinterest", handle: "sharathkumargunti", url: "https://www.pinterest.com/sharathkumargunti", icon: "pinterest" },
    { id: "facebook", name: "Facebook", handle: "sharathkumargunti1", url: "https://www.facebook.com/sharathkumargunti1", icon: "facebook" }
  ]
};
