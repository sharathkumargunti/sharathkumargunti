// One in-memory history for the open document, including edits made by toolbar commands.
const typing = new Set(['insertText', 'insertCompositionText', 'deleteContentBackward', 'deleteContentForward']);

function same(a, b) {
  return a === b || (!!b && a.title === b.title && a.slug === b.slug && a.slugTouched === b.slugTouched &&
    a.excerpt === b.excerpt && a.content === b.content &&
    (!a.visualDoc || !b.visualDoc || a.visualDoc.eq(b.visualDoc)) &&
    a.tags.length === b.tags.length && a.tags.every((tag, i) => tag === b.tags[i]));
}

export function createEditorHistory(initial) {
  let current = initial, saved = initial;
  const past = [], future = [];
  let group = null;

  return {
    get canUndo() { return past.length > 0; },
    get canRedo() { return future.length > 0; },
    get dirty() { return !same(current, saved); },

    reset(state, restored = false) {
      current = state;
      saved = restored ? null : state;
      past.length = future.length = 0;
      group = null;
    },

    markSaved(state) {
      saved = state;
      group = null;
    },

    record(next, from, to, type, time = Date.now()) {
      if (same(current, next)) return false;
      // Group adjacent keystrokes. Selections, pauses, pastes and commands start new steps.
      const merge = group && group.type === type && time - group.time < 750 &&
        from && from.id === group.to.id && from.start === from.end && from.start === group.to.end;
      const step = merge ? past.at(-1) : { before: current, from };
      if (!merge) {
        past.push(step);
        if (past.length > 100) past.shift();
      }
      current = step.after = next;
      step.to = to;
      group = typing.has(type) && to ? { type, time, to } : null;
      future.length = 0;
      return true;
    },

    move(redo = false) {
      const step = (redo ? future : past).pop();
      if (!step) return null;
      group = null;
      (redo ? past : future).push(step);
      current = redo ? step.after : step.before;
      return { state: current, selection: redo ? step.to : step.from };
    },
  };
}
