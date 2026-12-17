// Used only by npm run preview. No credentials or network access.
// Simulate drafts, publishing and updates with per-tab data.
const user = { uid: 'preview' };
const key = 'studio-preview';
const data = JSON.parse(sessionStorage.getItem(key) || '{"notes":{},"drafts":{},"messages":{}}');
function persist() { sessionStorage.setItem(key, JSON.stringify(data)); }
function setDoc({ name, id }, value) { data[name][id] = value; persist(); }
function updateDoc(ref, patch) {
  const current = data[ref.name][ref.id];
  if (!current) throw Error('Item no longer exists.');
  if (patch.previousSlugs) patch.previousSlugs = [...(current.previousSlugs || []), ...patch.previousSlugs];
  setDoc(ref, { ...current, ...patch });
}
function deleteDoc({ name, id }) { delete data[name][id]; persist(); }
export default {
  local: true, auth: { currentUser: user }, db: {},
  onAuthStateChanged: (_, next) => next(user),
  getDoc: () => ({ exists: () => true }),
  collection: (_, name) => name, query: (name, sort) => ({ name, sort }),
  orderBy: field => field, limit: n => n, doc: (_, name, id) => ({ name, id }),
  getDocs: async ({ name, sort }) => ({
    docs: Object.entries(data[name]).sort((a,b) => b[1][sort].localeCompare(a[1][sort]))
      .map(([id, d]) => ({ id, data: () => ({ ...d }) }))
  }),
  serverTimestamp: () => new Date().toISOString(),
  arrayUnion: x => [x], setDoc, updateDoc, deleteDoc,
  addDoc(name, d) { const id = crypto.randomUUID(); setDoc({ name, id }, d); return { id }; },
  writeBatch() {
    const ops = [];
    return {
      set: (...args) => ops.push(() => setDoc(...args)),
      delete: ref => ops.push(() => deleteDoc(ref)),
      update: (...args) => ops.push(() => updateDoc(...args)),
      commit: () => ops.forEach(fn => fn())
    };
  }
};
