// ONE place for the Firebase project settings and every site-wide switch.
// Imported by index, notes, about, privacy, every generated essay page and the
// admin panel, and read by scripts/build.mjs, so the static build and the browser
// always agree about the same facts.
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
  // Canonical address used in links, sitemap, RSS and social cards.
  // When you move to a custom domain, change THIS line and nothing else.
  url: "https://sharathkumargunti.web.app",
  name: "Sharath Kumar Gunti",
  role: "UPSC aspirant · writes on geopolitics, defence, the economy and AI",

  // Shown on the contact form as a way out if the database is down, and linked
  // in the footer of every page. Change it if you would rather not publish this.
  contactEmail: "sharathkumargunti@gmail.com",

  // Firebase Analytics on the public pages (never on the admin panel). Visitors
  // who send Do Not Track or Global Privacy Control are skipped. false = off.
  analytics: true,

  // Optional: App Check (reCAPTCHA Enterprise) protects the contact form from
  // scripted spam without any server code. Paste the site key from
  // Firebase console > App Check, then register the same key there. Empty = off.
  appCheckSiteKey: "",

  // Optional: newsletter. Paste your Buttondown (or Mailchimp) form endpoint,
  // e.g. "https://buttondown.email/api/emails/embed-subscribe/sharath". The
  // subscribe box appears only when this is set. Empty = no box.
  subscribeEndpoint: "",
  subscribeNote: "One email when a new essay goes up. No more than twice a month, and one click to leave.",

  // One version for every dynamic Firebase import on the site.
  firebaseVersion: "12.10.0",

  // Social links, in the order they appear. An entry with an empty url is left
  // out of the page, the footer and the schema.org Person block, so you can add
  // LinkedIn and GitHub by pasting the address and nothing else.
  social: [
    { id: "x",         label: "X",         handle: "@sharath_gunti", url: "https://x.com/sharath_gunti" },
    { id: "youtube",   label: "YouTube",   handle: "@rightone01",    url: "https://youtube.com/@rightone01" },
    { id: "instagram", label: "Instagram", handle: "@sharathkumargunti", url: "https://www.instagram.com/sharathkumargunti" },
    { id: "facebook",  label: "Facebook",  handle: "",               url: "https://www.facebook.com/sharathkumargunti1" },
    { id: "linkedin",  label: "LinkedIn",  handle: "",               url: "" },
    { id: "github",    label: "GitHub",    handle: "",               url: "" }
  ]
};

/** Social entries that actually have an address. */
export const liveSocial = (site = SITE) => (site.social || []).filter((s) => s.url && s.url.trim());
