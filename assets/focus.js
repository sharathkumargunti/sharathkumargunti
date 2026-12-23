import { createSoundscape, SOUNDSCAPES } from './bento-modules.js';
import { keyOf } from './planner-dates.js';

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
    <div class="fc-rings" aria-hidden="true">${Array.from({length:6},(_,n)=>`<i style="--ring:${n}"></i>`).join('')}</div>
    <div class="fc-head">
      <button type="button" data-pd="timer-config" aria-label="Timer options" title="Change duration, task or mode">
        <span id="fc-title">Focus timer</span>${icon('chevron')}</button>
      <div class="fc-audio" aria-label="Ambient focus soundscape">
        ${icon('headphones')}
        <select id="fc-sound" aria-label="Ambient soundscape">
          ${Object.entries(SOUNDSCAPES).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="fc-body">
      <div class="fc-display">
        <div id="fc-time" role="timer" aria-live="off">25:00</div>
        <div id="fc-status" role="status" hidden></div>
        <div id="fc-subject" hidden><span id="fc-selected"></span>
          <a hidden id="fc-link" aria-label="Open selected resource" title="Open selected resource" target="_blank" rel="noopener noreferrer">${icon('external')}</a>
        </div>
      </div>
      <div class="fc-actions">
        <button data-clock="reset" title="Reset timer" aria-label="Reset timer" hidden>${icon('reset')}</button>
        <button id="fc-toggle" data-clock="toggle" aria-label="Start focus"></button>
      </div>
    </div>
    <div id="fc-track"><i></i></div>
    <dialog id="fc-settings" aria-labelledby="fc-settings-title">
      <form><header><h2 id="fc-settings-title">Timer options</h2>${button('cancel','x','Close')}</header>
      <div class="pd-fields">
        <label class="pd-span">Mode<select name="mode"><option value="focus">Pomodoro</option><option value="watch">Stopwatch</option></select></label>
        <label class="pd-span">What are you working on?<select id="fc-target" name="target"><option value="">Choose a task, goal or resource</option></select></label>
        <label>Focus minutes<input required type="number" name="focus" min="1" max="180"></label>
        <label>Break minutes<input required type="number" name="rest" min="1" max="180"></label>
      </div>
      <p class="pd-small">Changes reset the current session. Breaks start manually.</p>
      <footer><button type="button" data-pd="cancel">Cancel</button><button class="pd-primary">Save</button></footer></form>
    </dialog>
  </section>`;
}

export function setupFocus({root,listen,store,icon}) {
  const get = key=>root.querySelector('#fc-'+key);
  const target=get('target'), settings=get('settings'), form=settings.querySelector('form');
  const soundSelect=get('sound');
  const soundscape = createSoundscape();
  const key = 'studio-focus:'+store.owner;
  let state=initialClock(), started=false, timer, lastLabel='';
  const sourceLinks=new Map(),itemTitles=new Map();

  if (soundSelect) {
    listen(soundSelect, 'change', () => {
      const actual = soundscape.play(soundSelect.value);
      if (actual !== soundSelect.value) soundSelect.value = actual;
    });
  }

  function linkTarget() {
    const source=sourceLinks.get(state.target), anchor=get('link');
    get('subject').hidden=!state.target || state.finished || state.mode==='rest';
    get('selected').textContent=itemTitles.get(state.target)||'';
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
    get('title').textContent=watch?'Stopwatch':rest?'Break':'Focus timer';
    const title = state.since?'Pause':state.elapsed?'Resume':watch?'Start stopwatch':rest?'Start break':'Start focus';
    const toggle=get('toggle');
    if(toggle.title!==title){
      toggle.title=title;
      toggle.setAttribute('aria-label',title);
      toggle.innerHTML=icon(state.since?'pause':'play');
    }
    get('card').querySelector('[data-clock=reset]').hidden=!!state.since||(!state.elapsed&&!rest&&!state.finished);
    const status=get('status');
    status.hidden=!state.finished;
    status.textContent=state.finished?(rest?'Focus complete. Time for a break.':'Break complete. Ready to focus.'):'Break';
    store.clock?.(state.since || state.elapsed ? view.label : state.finished?'Done':'');
    lastLabel = view.label;
  }
  function tick() {
    if (!state.since) return;
    const view=readClock(state);
    if (view.done) {
      const finishedFocus = state.mode === 'focus';
      const minsLogged = state.focus;
      state=stepClock(state,'finish');
      persist();
      draw();
      store.notify?.(get('status').textContent);
      if (finishedFocus && store.create) {
        Promise.resolve(store.create([{ kind:'focus_log', date:keyOf(new Date()), minutes:minsLogged, target:state.target || '' }])).catch(()=>{});
      }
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
    const chosen=settings.open?target.value:state.target;
    sourceLinks.clear();itemTitles.clear();
    for(const i of items) if(i.kind==='vault' && i.url) sourceLinks.set(i.id,i.url);
    for(const i of items) {
      if(i.kind==='task' && i.source?.kind==='vault' && sourceLinks.has(i.source.id))
        sourceLinks.set(i.id,sourceLinks.get(i.source.id));
    }
    const options=[new Option('Choose a task, goal or resource','')];
    for (const i of items) {itemTitles.set(i.id,i.title); options.push(new Option(i.title,i.id));}
    target.replaceChildren(...options);
    if(!itemTitles.has(state.target) && state.target) { state.target=''; persist(); }
    target.value=itemTitles.has(chosen)?chosen:'';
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
  function configure(){
    for(const field of [form.elements.focus,form.elements.rest]){
      field.closest('label').hidden=field.disabled=form.elements.mode.value==='watch';
    }
  }
  listen(form.elements.mode,'change',configure);
  listen(get('card'),'click',event=>{
    const b=event.target.closest('button');
    if (!b) return;
    if (b.dataset.pd==='timer-config') {
      form.elements.focus.value=state.focus;
      form.elements.rest.value=state.rest;
      form.elements.mode.value=state.mode==='watch'?'watch':'focus';
      target.value=state.target;
      configure();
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
    const mode=form.elements.mode.value;
    const focus=mode==='watch'?state.focus:Number(form.elements.focus.value);
    const rest=mode==='watch'?state.rest:Number(form.elements.rest.value);
    if (focus!==state.focus || rest!==state.rest || target.value!==state.target ||
         mode!==(state.mode==='watch'?'watch':'focus')) {
      if (!resetAllowed()) return;
      state=stepClock({...state,focus,rest,mode,target:target.value},'reset');
      persist(); draw();
    }
    settings.close();
  });
  return {update,start,dispose() {
    clearInterval(timer);
    soundscape.dispose();
    store.clock?.('');
    try { window.sessionStorage.removeItem(key); } catch {}
  }};
}
