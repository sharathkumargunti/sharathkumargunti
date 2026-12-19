// Keep rich-text operations here. The admin's draft, export and publishing paths use Markdown.
import { Editor, StarterKit, Markdown, Image, TableKit, Selection } from './vendor/writing.js';
import { optimizeCloudinaryUrl } from './util.js';

const imageURL = /^(?:https:\/\/res\.cloudinary\.com\/.*?\/image\/upload\/|https:\/\/\S+\.(?:png|jpe?g|webp|gif|svg)(?:\?.*)?$)/i;
const markdownBlock = /^(?:#{1,6} |[-*+] |\d+\. |> |`{3}|\|.*\|\s*$)|\*\*[^*\n]+\*\*/m;

export function createVisualEditor({ host, toolbar, ask, toast, change, undo, save }) {
  let previous, inputType;
  const controls = [...toolbar.querySelectorAll('[data-format]')];
  const tableTools = toolbar.querySelector('#table-tools');
  const tableButton = toolbar.querySelector('#tbl');

  const editor = new Editor({
    element: host,
    extensions: [
      StarterKit.configure({
        // A single undo stack covers text, formatting and the rest of the form.
        undoRedo: false, underline: false,
        trailingNode: { notAfter: ['heading', 'blockquote', 'orderedList', 'bulletList'] },
        link: { openOnClick: false, autolink: false, defaultProtocol: 'https' },
      }),
      Image, TableKit, Markdown,
    ],
    injectCSS: false,
    editorProps: {
      attributes: {
        class: 'nbody writing-area', role: 'textbox', 'aria-label': 'Essay content',
        'aria-multiline': 'true', 'aria-placeholder': 'Start writing…', spellcheck: 'true',
      },
      scrollThreshold: { top: 162, bottom: 110, left: 0, right: 0 },
      scrollMargin: { top: 178, bottom: 126, left: 0, right: 0 },
      transformPastedHTML: html => DOMPurify.sanitize(html),
      handleDOMEvents: {
        beforeinput(_view, event) {
          inputType = event.inputType;
          if (event.cancelable && ['historyUndo', 'historyRedo'].includes(inputType)) {
            event.preventDefault();
            undo(inputType === 'historyRedo');
            return true;
          }
          return false;
        },
      },
      handleKeyDown(_view, event) {
        if (event.isComposing || event.altKey || !(event.metaKey || event.ctrlKey)) return false;
        const key = event.key.toLowerCase();
        if (key === 'k') editLink();
        else if (key === 'z' || key === 'y') undo(key === 'y' || event.shiftKey);
        else if (key === 's' || key === 'enter') save(key === 'enter');
        else return false;
        return true;
      },
      handlePaste(_view, event) {
        if (editor.isActive('codeBlock')) return false;
        const data = event.clipboardData;
        const text = data?.getData('text/plain') || '';
        const url = text.trim();
        if (/^https?:\/\/\S+$/i.test(url)) {
          if (!editor.state.selection.empty) return editor.commands.setLink({ href: url });
          if (imageURL.test(url)) return editor.commands.setImage({ src: optimizeCloudinaryUrl(url), alt: 'image' });
        }
        // Let normal HTML pastes keep formatting from word processors and web pages.
        if (!data?.getData('text/html') && markdownBlock.test(text)) {
          return editor.commands.insertContent(text, { contentType: 'markdown' });
        }
        return false;
      },
    },
  });

  function selection() {
    const sel = editor.state.selection;
    return {
      id: host.id, start: sel.from, end: sel.to, position: sel.toJSON(),
      scrollTop: host.scrollTop,
    };
  }

  function paint() {
    const table = editor.isActive('table');
    tableTools.hidden = !table;
    tableButton.hidden = table;
    const blank = editor.state.doc.childCount === 1 &&
      editor.state.doc.firstChild.type.name === 'paragraph' && !editor.state.doc.firstChild.content.size;
    host.classList.toggle('is-blank', blank);
    for (const control of controls) {
      const name = control.dataset.format;
      const active = name === 'h2' || name === 'h3'
        ? editor.isActive('heading', { level: Number(name[1]) }) : editor.isActive(name);
      control.setAttribute('aria-pressed', String(active));
      control.disabled = (table && !['bold', 'italic', 'link'].includes(name)) ||
        (editor.isActive('codeBlock') && name !== 'codeBlock');
    }
    toolbar.querySelector('#hr-btn').disabled = table;
    toolbar.querySelector('#img').disabled = table;
  }

  editor.on('beforeTransaction', () => { previous = selection(); });
  editor.on('transaction', () => { if (!host.hidden) paint(); });
  editor.on('update', ({ transaction }) => {
    // Group continuous typing only. Pasting or changing block structure gets its own undo.
    const type = transaction.getMeta('paste') || transaction.steps.length !== 1 ? null : inputType;
    inputType = null;
    change(editor.getMarkdown(), previous, selection(), type);
  });
  paint();

  async function editLink() {
    const href = editor.getAttributes('link').href || '';
    const needsLabel = !href && editor.state.selection.empty;
    const result = await ask({
      title: href ? 'Edit link' : 'Insert link',
      text: href ? 'Clear the address to remove the link.' : '',
      ok: href ? 'Apply' : 'Insert',
      fields: [
        ...(needsLabel ? [{ id: 'label', label: 'Link text (optional)' }] : []),
        { id: 'url', label: 'Link address', value: href },
      ],
    });
    if (!result) return editor.commands.focus();
    const chain = editor.chain().focus().extendMarkRange('link');
    if (href && !result.url) return chain.unsetLink().run();
    let url = result.url.replace(/\s/g, '%20');
    if (/^[\w.-]+\.[a-z]{2,}(?:[/?#]|$)/i.test(url)) url = 'https://' + url;
    if (!/^(?:https?:\/\/[^/]|mailto:|tel:|\/(?!\/)|#)/i.test(url)) {
      toast('Enter a valid web address, local path or email link.', 'error');
      return editor.commands.focus();
    }
    if (needsLabel) {
      chain.insertContent({ type: 'text', text: result.label || result.url, marks: [{ type: 'link', attrs: { href: url } }] }).run();
    } else chain.setLink({ href: url }).run();
  }

  function command(action) {
    inputType = null;
    if (action === 'link') return editLink();
    const chain = editor.chain().focus();
    switch (action) {
      case 'bold': return chain.toggleBold().run();
      case 'italic': return chain.toggleItalic().run();
      case 'h2': case 'h3': return chain.toggleHeading({ level: Number(action[1]) }).run();
      case 'blockquote': return chain.toggleBlockquote().run();
      case 'orderedList': return chain.toggleOrderedList().run();
      case 'bulletList': return chain.toggleBulletList().run();
      case 'codeBlock': return chain.toggleCodeBlock().run();
      case 'divider': return chain.setHorizontalRule().run();
      case 'table': return chain.insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run();
      case 'addRow': return chain.addRowAfter().run();
      case 'addColumn': return chain.addColumnAfter().run();
      case 'deleteRow': return chain.deleteRow().run();
      case 'deleteColumn': return chain.deleteColumn().run();
      case 'deleteTable': return chain.deleteTable().run();
    }
  }

  function headings() {
    const items = [];
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === 'heading' && [2, 3].includes(node.attrs.level) && node.textContent.trim()) {
        items.push({ level: node.attrs.level, text: node.textContent, index: pos + 1 });
      }
    });
    return items;
  }

  return {
    get doc() { return editor.state.doc; },
    text: () => editor.getText(), selection, headings, command, paint,
    focus: () => editor.commands.focus(),
    image: (src, alt) => editor.chain().focus().setImage({ src, alt }).run(),
    load(markdown, doc) {
      inputType = null;
      // History holds immutable ProseMirror nodes, so undo preserves selections and blank lines.
      if (!doc && !markdown.trim()) editor.commands.clearContent(false);
      else editor.commands.setContent(doc || markdown, {
        contentType: doc ? 'json' : 'markdown', emitUpdate: false, errorOnInvalidContent: true,
      });
      editor.commands.setTextSelection(1);
      host.scrollTop = 0;
      paint();
    },
    restore(caret) {
      const { doc, tr } = editor.state;
      try { editor.view.dispatch(tr.setSelection(Selection.fromJSON(doc, caret.position))); }
      catch { editor.commands.setTextSelection({ from: caret.start, to: caret.end }); }
      host.scrollTop = caret.scrollTop;
      editor.commands.focus(undefined, { scrollIntoView: false });
    },
    jump(pos) {
      editor.chain().setTextSelection(pos).focus(undefined, { scrollIntoView: false }).run();
      const heading = editor.view.domAtPos(pos).node;
      if (heading instanceof Element) heading.scrollIntoView({ block: 'center' });
    },
  };
}
