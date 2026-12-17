export function parseFrontmatter(raw) {
  const text = String(raw ?? '').replace(/^\uFEFF/, '');
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1].trim();
    let val = kv[2].trim();
    if (val.startsWith('"') || val.startsWith('["')) {
      try {
        const parsed = JSON.parse(val);
        if (['tags', 'previousSlugs'].includes(key) && Array.isArray(parsed)) {
          meta[key] = parsed.map(String);
          continue;
        }
        if (typeof parsed === 'string' && ['excerpt', 'title', 'slug'].includes(key)) {
          meta[key] = parsed;
          continue;
        }
      } catch { /* unquoted frontmatter is supported below */ }
    }
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key === 'tags' || key === 'previousSlugs') {
      const inner = val.startsWith('[') && val.endsWith(']') ? val.slice(1, -1) : val;
      meta[key] = inner.split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    } else if (key === 'draft') {
      meta[key] = /^true$/i.test(val);
    } else {
      meta[key] = val;
    }
  }
  return { meta, body: text.slice(m[0].length) };
}

export function exportMarkdown(d) {
  const lines = ['---', 'title: ' + JSON.stringify(d.title), 'tags: ' + JSON.stringify(d.tags)];
  if (d.art) lines.push('art: ' + d.art);
  if (d.slug) lines.push('slug: ' + JSON.stringify(d.slug));
  if (d.excerpt) lines.push('excerpt: ' + JSON.stringify(d.excerpt));
  return [...lines, '---', d.content].join('\n');
}

export function importMarkdown(raw) {
  const { meta, body } = parseFrontmatter(raw);
  let content = body;
  if (!meta.title) {
    const heading = content.match(/^#\s+(.+)(?:\r?\n|$)/);
    if (heading) {
      meta.title = heading[1].trim();
      content = content.slice(heading[0].length);
      const tags = content.match(/^Tags: (.*)\r?\n/);
      if (!meta.tags && tags) {
        meta.tags = tags[1].split(',').map(t => t.trim()).filter(Boolean);
        content = content.slice(tags[0].length);
      }
      content = content.replace(/^\r?\n/, '');
    }
  }
  return { ...(meta.art && { art:meta.art }), title: meta.title || '', tags: meta.tags || [], excerpt: meta.excerpt || '', slug: meta.slug || '', content };
}

// A replacement and its desired selection. Keeps the native textarea undo stack.
export function formatRange(value, start, end, pattern) {
  const [before, after] = pattern.split('|');
  const selected = value.slice(start, end);
  if (before.startsWith('\n') && !after) {
    start = value.lastIndexOf('\n', start - 1) + 1;
    const lines = value.slice(start, end).split('\n');
    const text = lines.map((line, i) => {
      const prefix = before === '\n1. ' ? (i + 1) + '. ' : before.slice(1);
      return prefix + line.replace(/^(#{1,6}|[-*>]|\d+\.)\s+/, '');
    }).join('\n');
    return { start, end, text, from: text.length, to: text.length };
  }
  const text = before + (selected || 'text') + after;
  const from = before.length;
  if (after === '](https://)' && selected) {
    return { start, end, text, from: text.length - 9, to: text.length - 1 };
  }
  return { start, end, text, from, to: from + (selected || 'text').length };
}
