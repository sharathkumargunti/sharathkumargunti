import { uniqueEvents } from './planner-ical.js';
import { exportCalendar } from './planner-dates.js';

export function downloadCalendar(items, label) {
  const a = document.createElement('a');
  a.download = 'planner-'+label+'.ics';
  a.href = URL.createObjectURL(new Blob([exportCalendar(items)],{type:'text/calendar;charset=utf-8'}));
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 5000);
}

export function importHTML(button) {
  return `<dialog id="pd-import" aria-labelledby="pd-import-title">
    <header><h2 id="pd-import-title">Import events</h2>${button('cancel','x','Close')}</header>
    <p class="pd-small">Choose an .ics file up to 2 MB. Review the events before saving a copy. Repeating and multi-day events are skipped.</p>
    <input type="file" id="pd-file" accept=".ics,text/calendar" aria-label="Calendar file">
    <p class="pd-small" id="pd-summary" role="status"></p>
    <div id="pd-candidates"></div>
    <p class="pd-error" role="alert" hidden></p>
    <footer><button data-pd="cancel">Cancel</button><button class="pd-primary" id="pd-confirm" disabled>Import</button></footer>
  </dialog>`;
}

export function setupImport({get, listen, save, store, error, rows, category, selectDay}) {
  const dialog = get('import'), file = get('file'), list = get('candidates'), summary = get('summary');
  const confirm = get('confirm');
  const message = dialog.querySelector('.pd-error');
  const maxBatch = 100;
  let worker, timeout, candidates = [], loading = false, generation = 0;
  function stop() {
    ++generation;
    worker?.terminate();
    clearTimeout(timeout);
  }
  function reset() {
    stop();
    error('',message);
    summary.textContent = '';
    list.replaceChildren();
    candidates = [];
    confirm.disabled = true;
    confirm.textContent = 'Import';
  }
  function chosen() {
    return [...list.querySelectorAll('input:checked')].map(el=>candidates[Number(el.value)]);
  }
  function count() {
    const n = chosen().length;
    confirm.disabled = n===0 || n>maxBatch;
    confirm.textContent = n>maxBatch ? 'Select up to '+maxBatch : n ? 'Import '+n : 'Import';
  }
  function preview(data) {
    stop();
    if (!data) return error('Unable to read this calendar. Try a smaller .ics export.',message);
    candidates = uniqueEvents(data.events,rows()).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
    const duplicates = data.events.length-candidates.length;
    summary.textContent = [candidates.length+' available', duplicates+' duplicates', data.skipped+' unsupported'].join(' · ');
    for (const [index,item] of candidates.entries()) {
      const row = document.createElement('label');
      const input = document.createElement('input');
      input.type='checkbox';
      input.value=index;
      input.checked=candidates.length<=maxBatch;
      const title = document.createElement('span');
      title.textContent=item.title;
      const when = document.createElement('small');
      when.textContent=item.date+' · '+(item.time ? item.time+' – '+item.end : 'All day');
      title.append(when);
      row.append(input,title);
      list.append(row);
    }
    count();
  }
  listen(file,'change',async()=>{
    reset();
    const current = generation;
    const source = file.files[0];
    if (!source) return;
    if (source.size>2*1024*1024) return error('Choose a calendar file smaller than 2 MB.',message);
    summary.textContent = 'Reading calendar…';
    try {
      const text = await source.text();
      if (generation!==current) return;
      worker = new Worker(new URL('./planner-worker.js', import.meta.url), {type:'module'});
      worker.onmessage = e=>preview(e.data);
      worker.onerror = ()=>preview(null);
      timeout = setTimeout(()=>preview(null),6000);
      worker.postMessage(text);
    } catch { if (generation===current) preview(null); }
  });
  listen(list,'change',count);
  listen(dialog,'close',stop);
  listen(dialog,'cancel',e=>{ if (loading) e.preventDefault(); });
  listen(confirm,'click',async()=>{
    const entries = uniqueEvents(chosen(),rows()).map(i=>({...i, group:category()}));
    if (!entries.length) return error('These events are already on your calendar.',message);
    if (loading || entries.length>maxBatch) return;
    loading = true;
    const controls = dialog.querySelectorAll('button,input');
    controls.forEach(el=>{el.disabled=true;});
    const ok = await save(()=>store.create(entries),message);
    loading = false;
    controls.forEach(el=>{el.disabled=false;});
    if (ok) {
      dialog.close();
      selectDay(entries[0].date);
    }
  });
  return {
    open() { reset(); file.value=''; dialog.showModal(); },
    stop,
  };
}
