// Small, self-contained vector landscape for the timer. Stable coordinates on every render.
export function landscape(){
  let state=9481;
  const rand=()=>((state=state*16807%2147483647)-1)/2147483646;
  const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const ridges=(points,fill,trees=0)=>{
    let line='',forest='';
    for(let j=1;j<points.length;j++){
      const [x0,y0]=points[j-1], [x1,y1]=points[j];
      for(let x=x0;x<x1;x+=3){
        const y=Math.round(y0+(y1-y0)*(x-x0)/(x1-x0)+(rand()-.5)*4);
        line+=x+','+y+' ';
        const h=Math.round(rand()*trees+1);
        if(trees && rand()>.2)forest+=`M${x-2} ${y+1}l2 -${h} 2 ${h}`;
      }
    }
    return `<path fill="${fill}" d="M${line}420 390H-20Z"/><path fill="${fill}" d="${forest}"/>`;
  };
  const shoreline=(mirror,count)=>`<g fill="#102f38" transform="${mirror?'translate(400 0) scale(-1 1)':''}">
    ${series(count,i=>{
      const x=Math.round(rand()*151)-12;
      const h=Math.round((135-x)*(.25+rand()*.85)+20);
      const y=Math.round(340-x*.31+rand()*40);
      return `<use href="#fc-fir" transform="translate(${x} ${y}) scale(${(h/100).toFixed(2)})"/>`;
    })}</g>`;
  return `<svg class="fc-land" viewBox="0 0 400 380" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="fc-sky" x2="0" y2="1">
        <stop stop-color="#b3d6de"/><stop offset=".32" stop-color="#d7e6df"/>
        <stop offset=".58" stop-color="#ffdbab"/><stop offset=".73" stop-color="#ed9377"/>
      </linearGradient>
      <linearGradient id="fc-water" x2="0" y2="1">
        <stop stop-color="#a6c4be"/><stop offset="1" stop-color="#396571"/>
      </linearGradient>
      <linearGradient id="fc-dusk" x2="0" y2="1">
        <stop stop-color="#162b46"/><stop offset=".35" stop-color="#405573"/><stop offset=".65" stop-color="#d8a28d"/>
      </linearGradient>
      <radialGradient id="fc-light"><stop stop-color="#fff7d9"/><stop offset="1" stop-color="#ffda9d" stop-opacity="0"/></radialGradient>
      <linearGradient id="fc-edge" x2="0" y2="1"><stop stop-color="#0e242e" stop-opacity="0"/><stop offset="1" stop-color="#0c222b"/></linearGradient>
      <path id="fc-fir" d="M0-100 -3-86 -1-87 -6-76 -3-77 -8-65 -4-66 -12-55 -7-56 -13-43 -9-44 -15-32 -8-36 -17-23 -12-25 -20-11 -2-16 -1 1 2 1 2-16 17-11 11-24 16-22 10-34 15-31 7-45 13-41 6-56 11-54 4-66 8-63 3-77 6-75 2-87 3-86Z"/>
      <filter id="fc-grain"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" stitchTiles="stitch"/></filter>
    </defs>
    <path class="fc-sky" fill="url(#fc-sky)" d="M0 0H400V380H0Z"/>
    <g class="fc-stars" fill="#fffcdd">${series(42,()=>`<circle cx="${Math.round(rand()*400)}" cy="${Math.round(rand()*185)}" r="${rand()>.65?'1':'.55'}"/>`)}</g>
    <circle cx="277" cy="206" r="111" fill="url(#fc-light)" opacity=".75"/>
    <circle cx="277" cy="206" r="23" fill="#fff9d8"/>
    <g fill="none" stroke="#3b5760" stroke-width="1.4" stroke-linecap="round">
      <path d="M49 153q7-2 11 3 3-6 10-7M76 163q5 0 7 3 2-5 7-5M52 176q4-2 6 1 2-3 6-4"/>
    </g>
    ${ridges([[-3,155],[39,190],[65,179],[92,202],[113,190],[158,215],[208,209],[224,220],[255,211],[276,228],[292,223],[326,195],[348,199],[400,166],[410,160]],'#c99f89')}
    ${ridges([[-6,184],[72,203],[151,232],[201,218],[240,232],[269,237],[318,211],[351,207],[410,187]],'#8a9693')}
    ${ridges([[-3,177],[23,200],[71,211],[104,228],[163,236],[213,254],[257,243],[299,240],[341,224],[380,206],[405,201]],'#51777b',5)}
    ${ridges([[-5,212],[57,240],[121,251],[178,270],[232,267],[290,249],[344,247],[366,231],[407,208]],'#315b64',9)}
    <path d="M0 261h400v119H0Z" fill="url(#fc-water)"/>
    <g stroke="#ffdfb8" opacity=".78">${series(60,()=>`<path d="M${247+Math.round(rand()*50)} ${262+Math.round(rand()*43)}h${Math.round(3+rand()*18)}"/>`)}</g>
    <g stroke="#d4ece0" opacity=".46">${series(61,()=>`<path d="M${Math.round(rand()*400)} ${262+Math.round(rand()*74)}h${Math.round(3+rand()*36)}"/>`)}</g>
    <path fill="#204550" d="M0 256l61 8 40 7 26 2 43 9-87 3-83 5ZM400 241l-47 20-54 12 101 2Z"/>
    <path fill="#fff9db" d="M229 273v-15l-7 15ZM231 273v-11l5 11Z"/><path fill="#244754" d="M220 274h18l-4 3h-10Z"/>
    <path fill="#183a43" d="M0 265l40 24 38 6 40 21 62 29 40 21 47-33 47-27 38-7 48-21v102H0Z"/>
    ${shoreline(false,66)}${shoreline(true,54)}
    <path fill="url(#fc-edge)" d="M0 275H400V380H0Z"/>
    <path filter="url(#fc-grain)" opacity=".09" d="M0 0H400V380H0Z"/>
  </svg>`;
}
