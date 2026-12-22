import { landscape } from './landscape.js';
// A timestamp and accumulated time keep the clock accurate through sleep, throttling and reload.
export function initialClock(values={}) {
  const minutes = (value,fallback) => Number.isInteger(value) && value>0 && value<=180 ? value : fallback;
  return {
    focus:minutes(values.focus,25), rest:minutes(values.rest,5),
    mode:['focus','rest','watch'].includes(values.mode) ? values.mode : 'focus',
    since:Number.isFinite(values.since) && values.since>0 ? values.since : 0,
    elapsed:Number.isFinite(values.elapsed) && values.elapsed>=0 ? values.elapsed : 0,
    target:typeof values.target==='string' ? values.target : '',
    finished:values.finished===true,
  };
}
export function readClock(state, now=Date.now()) {
  const elapsed = state.elapsed+(state.since?Math.max(0,now-state.since):0);
  const length = state.mode==='watch' ? Infinity : state[state.mode]*60000;
  const done = elapsed>=length;
  const seconds = length===Infinity ? Math.floor(elapsed/1000) : Math.ceil(Math.max(0,length-elapsed)/1000);
  const two = n=>String(n).padStart(2,'0');
  const label = (seconds>=3600?two(Math.floor(seconds/3600))+':':'')+two(Math.floor(seconds/60)%60)+':'+two(seconds%60);
  return {elapsed,done,label,progress:Number.isFinite(length)?Math.min(1,elapsed/length):0};
}
export function stepClock(state,action,now=Date.now()) {
  const zero = {...state,since:0,elapsed:0,finished:false};
  if (action==='reset') return {...zero,mode:state.mode==='watch'?'watch':'focus'};
  if (action==='watch' || action==='focus') return {...zero,mode:action};
  const {elapsed,done}=readClock(state,now);
  if (done) return {...zero,finished:true,mode:state.mode==='focus'?'rest':'focus'};
  if (action==='toggle') return {...state,finished:false,elapsed,since:state.since?0:now};
  return state;
}

export function focusHTML(icon,button) {
  return `<section id="fc-card" class="pd-tile" aria-labelledby="fc-title">
    ${landscape()}
    <header><h2 id="fc-title">${icon('timer')} Focus</h2>${button('timer-config','sliders','Focus settings')}</header>
    <div class="fc-modes" role="group" aria-label="Focus mode">
      <button data-clock="focus">Pomodoro</button><button data-clock="watch">Stopwatch</button>
    </div>
    <div id="fc-time" role="timer" aria-live="off">25:00</div>
    <div id="fc-track"><i></i></div>
    <div class="fc-targets"><select id="fc-target" aria-label="Focus on a task or resource"><option value="">Choose a task or resource</option></select>
      <a hidden id="fc-link" aria-label="Open selected resource" title="Open selected resource" target="_blank" rel="noopener noreferrer">${icon('external')}</a>
    </div>
    <div class="fc-actions">
      <button id="fc-toggle" data-clock="toggle"></button>
      <button data-clock="reset" title="Reset timer" aria-label="Reset timer">${icon('reset')}</button>
    </div>
    <div id="fc-status" role="status" hidden></div>
    <dialog id="fc-settings" aria-labelledby="fc-settings-title">
      <form><header><h2 id="fc-settings-title">Focus settings</h2>${button('cancel','x','Close')}</header>
      <div class="pd-fields">
        <label>Focus minutes<input required type="number" name="focus" min="1" max="180"></label>
        <label>Break minutes<input required type="number" name="rest" min="1" max="180"></label>
      </div>
      <p class="pd-small">Changing the duration resets the current session. Breaks start when you’re ready.</p>
      <footer><button type="button" data-pd="cancel">Cancel</button><button class="pd-primary">Save</button></footer></form>
    </dialog>
  </section>`;
}

export function setupFocus({root,listen,store,icon}) {
  const get = key=>root.querySelector('#fc-'+key);
  const target=get('target'), settings=get('settings'), form=settings.querySelector('form');
  const key = 'studio-focus:'+store.owner;
  let state=initialClock(), started=false, timer, lastLabel='';
  const sourceLinks=new Map();
  function linkTarget() {
    const source=sourceLinks.get(state.target), anchor=get('link');
    anchor.hidden=!source;
    if(source) anchor.href=source;
    else anchor.removeAttribute('href');
  }
  function persist() {
    linkTarget();
    try { window.sessionStorage.setItem(key,JSON.stringify(state)); } catch {}
  }
  function draw() {
    const view=readClock(state);
    const watch=state.mode==='watch', rest=state.mode==='rest';
    get('time').textContent=view.label;
    get('time').classList.toggle('fc-long',view.label.length>5);
    get('track').firstElementChild.style.width=(view.progress*100)+'%';
    get('track').style.visibility = watch?'hidden':'';
    get('card').querySelectorAll('.fc-modes button').forEach(b=>{
      b.setAttribute('aria-pressed',String((b.dataset.clock==='watch')===watch));
    });
    const title = state.since?'Pause':state.elapsed?'Resume':watch?'Start stopwatch':rest?'Start break':'Start focus';
    const toggle=get('toggle');
    if (toggle.textContent!==title) toggle.innerHTML=icon(state.since?'pause':'play')+title;
    const status=get('status');
    status.hidden=!state.finished && !rest;
    status.textContent=state.finished?(rest?'Focus complete. Time for a break.':'Break complete. Ready to focus.'):'Break';
    store.clock?.(state.since || state.elapsed ? view.label : state.finished?'Done':'');
    lastLabel = view.label;
  }
  function tick() {
    if (!state.since) return;
    const view=readClock(state);
    if (view.done) {
      state=stepClock(state,'finish');
      persist();
      draw();
      store.notify?.(get('status').textContent);
    } else if (view.label!==lastLabel) draw();
  }
  function resetAllowed() {
    return (!state.since && !state.elapsed) || confirm('Reset the current timer?');
  }
  function update(items) {
    if (!started) {
      started=true;
      try { state=initialClock(JSON.parse(window.sessionStorage.getItem(key)) || {}); } catch {}
      timer=setInterval(tick,200);
      tick();
      draw();
    }
    // Only use links already validated by the vault. Task records keep references.
    sourceLinks.clear();
    for(const i of items) if(i.kind==='vault' && i.url) sourceLinks.set(i.id,i.url);
    for(const i of items) {
      if(i.kind==='task' && i.source?.kind==='vault' && sourceLinks.has(i.source.id))
        sourceLinks.set(i.id,sourceLinks.get(i.source.id));
    }
    const options=[new Option('Choose a task or resource','')];
    for (const i of items) options.push(new Option(i.title,i.id));
    target.replaceChildren(...options);
    if (items.some(i=>i.id===state.target)) target.value=state.target;
    else if (state.target) { state.target=''; persist(); }
    linkTarget();
  }
  function start(item) {
    if (!item || (state.target!==item.id && !resetAllowed())) return false;
    if (state.target!==item.id || state.mode==='rest') state=stepClock(state,'reset');
    state.target=target.value=item.id;
    if (!state.since) state=stepClock(state,'toggle');
    persist(); draw();
    queueMicrotask(()=>{
      get('card')?.scrollIntoView?.({block:'nearest'});
      get('toggle')?.focus({preventScroll:true});
    });
    return true;
  }
  listen(document,'visibilitychange',tick);
  listen(target,'change',()=>{
    if ((state.since || state.elapsed) && state.target!==target.value) {
      if (!resetAllowed()) { target.value=state.target; return; }
      state=stepClock(state,'reset');
    }
    state.target=target.value;
    persist(); draw();
  });
  listen(get('card'),'click',event=>{
    const b=event.target.closest('button');
    if (!b) return;
    if (b.dataset.pd==='timer-config') {
      form.elements.focus.value=state.focus;
      form.elements.rest.value=state.rest;
      settings.showModal();
      return;
    }
    const action=b.dataset.clock;
    if (!action || action===state.mode || (action!=='toggle' && !resetAllowed())) return;
    state=stepClock(state,action);
    persist(); draw();
  });
  listen(form,'submit',event=>{
    event.preventDefault();
    const focus=Number(form.elements.focus.value),rest=Number(form.elements.rest.value);
    if (focus!==state.focus || rest!==state.rest) {
      if (!resetAllowed()) return;
      state=stepClock({...state,focus,rest},'reset');
      persist(); draw();
    }
    settings.close();
  });
  return {update,start,dispose() {
    clearInterval(timer); store.clock?.('');
    try { window.sessionStorage.removeItem(key); } catch {}
  }};
}
