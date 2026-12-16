(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const { perSheet, columns, examples } = window.WAIM_EXAMPLES;
  // The selection describes the motion. Source keys only identify the paired frame sheets.
  const clips = {
    'ai-lift':     {source:'aloha', task:'Lift a pot by its handles.'},
    'ai-place':    {source:'franka',task:'Place a bowl on a plate.'},
    'ai-transfer': {source:'g2',    task:'Move a pot onto the stove.'}
  };
  const camera = $('#ai-camera').getContext('2d',{alpha:false});
  const map = $('#ai-map').getContext('2d',{alpha:false});
  const tabs = $('.ai-tabs'), panel = $('#ai-example'), overlay = $('#ai-overlay');
  const play = $('#ai-play'), seek = $('#ai-seek'), count = $('#ai-count'), error = $('#ai-error');
  const wrists = [$('#ai-left'),$('#ai-right')].map(el=>({
    label:el.querySelector('span'), swatch:el.querySelector('i'), value:el.querySelector('b')
  }));

  let key, clip, length, index, showAxes=true, visible=false, nearby=false;
  let paused=false, singlePlay=false, timer=0, last=0;
  const sheets = new Map();
  const running = () => visible && !document.hidden && !paused &&
      (!window.WAIM_MOTION_PAUSED || singlePlay) && error.hidden;

  // A pair of sheets is a single decoding unit. Never draw new RGB over old pose data.
  function loadSheet(number) {
    if (sheets.has(number)) return sheets.get(number);
    const entry = {ready:false};
    sheets.set(number,entry);
    const pending=['rgb','pose'].map(type=>new Promise((resolve,reject)=>{
      const image=new Image();
      entry[type]=image;
      image.onload=resolve;
      image.onerror=reject;
      image.src='assets/action/'+key+'-'+number+'-'+type+'.webp';
    }));
    Promise.all(pending).then(()=>{
      if (sheets.get(number)!==entry) return;
      entry.ready=true;
      if (number===Math.floor(index/perSheet)) {
        last=0;
        paint();
      }
    }).catch(()=>{
      if (sheets.get(number)!==entry) return;
      entry.failed=true;
      if (number===Math.floor(index/perSheet)) sync();
    });
    return entry;
  }
  function paint() {
    const n=Math.floor(index/perSheet);
    const next=(n+1)%Math.ceil(length/perSheet);
    for (const k of sheets.keys()) if(k!==n && k!==next) sheets.delete(k);
    const sheet=loadSheet(n);
    if (sheet.failed) {
      error.hidden=false;
      cancelAnimationFrame(timer);
      updateButton();
      return;
    }
    if (!sheet.ready) return;
    const tile=index%perSheet;
    const rect=[(tile%columns)*384,Math.floor(tile/columns)*288,384,288,0,0,384,288];
    camera.drawImage(sheet.rgb,...rect);
    if (showAxes) camera.drawImage(sheet.pose,...rect);
    map.fillStyle='#000';
    map.fillRect(0,0,384,288);
    map.drawImage(sheet.pose,...rect);
    clip.tint[index].forEach((v,j)=>{
      wrists[j].swatch.style.backgroundColor=j?'rgb('+v+',0,0)':'rgb(0,0,'+v+')';
      wrists[j].value.textContent=clip.grip[index][j]+'% closed';
    });
    const t=index+1;
    seek.value=t;
    seek.style.setProperty('--done',100*index/(length-1)+'%');
    seek.setAttribute('aria-valuetext','Frame '+t+' of '+length);
    count.textContent=String(t).padStart(String(length).length,'0')+' / '+length;
    if (running()) loadSheet(next);
  }

  function tick(time) {
    if (!running()) return;
    const period=1000/clip.fps;
    if (!last) last=time;
    if (time-last>=period && sheets.get(Math.floor(index/perSheet))?.ready) {
      const elapsed=Math.floor((time-last)/period);
      last+=elapsed*period;
      index=(index+elapsed)%length;
      paint();
    }
    timer=requestAnimationFrame(tick);
  }
  function updateButton() {
    const label=running()?'Pause demonstration':'Play demonstration';
    play.setAttribute('aria-label',label);
    play.title=label;
    play.classList.toggle('is-playing',running());
  }
  function sync() {
    cancelAnimationFrame(timer);
    last=0;
    if (nearby || visible) paint();
    updateButton();
    if (running()) timer=requestAnimationFrame(tick);
  }
  function select(tab) {
    const {source}=clips[tab.id];
    if (key===source) return;
    key=source;
    clip=examples[key];
    const single=clip.tint[0].length===1;
    sheets.clear();
    index=0;
    length=clip.tint.length;
    seek.max=length;
    seek.value=1;
    seek.style.setProperty('--done','0%');
    seek.setAttribute('aria-valuetext','Frame 1 of '+length);
    count.textContent=String(1).padStart(String(length).length,'0')+' / '+length;
    camera.clearRect(0,0,384,288);
    map.clearRect(0,0,384,288);
    for (const wrist of wrists) {
      wrist.swatch.style.backgroundColor='black';
      wrist.value.textContent='…';
    }
    error.hidden=true;
    for (const button of tabs.querySelectorAll('button')) {
      button.setAttribute('aria-selected',String(button===tab));
      button.tabIndex=button===tab?0:-1;
    }
    panel.setAttribute('aria-labelledby',tab.id);
    $('#ai-right').hidden=single;
    wrists[0].label.textContent=single?'Gripper':'Left';
    describe();
    sync();
  }
  const narrow=matchMedia('(max-width:600px)');
  const views=$('.ai-mobile-views'),pair=$('.ai-pair');
  function layout() {
    const mode=narrow.matches ? views.querySelector('[aria-pressed=true]').dataset.view : 'pair';
    pair.dataset.layout=mode;
    showAxes=narrow.matches ? mode!=='rgb' : overlay.getAttribute('aria-checked')==='true';
    describe();
    if (nearby || visible) paint();
  }
  views.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if (!button) return;
    for (const other of views.querySelectorAll('button')) {
      other.setAttribute('aria-pressed',String(other===button));
    }
    layout();
  });
  narrow.addEventListener('change',layout);
  function describe(){
    const {task}=clips[panel.getAttribute('aria-labelledby')];
    camera.canvas.setAttribute('aria-label',task+
      (showAxes?' Pose axes overlaid on the camera view.':' Camera view only.'));
  }
  tabs.addEventListener('click',e=>{
    const tab=e.target.closest('button');
    if (tab) select(tab);
  });
  window.WAIM_TABS(tabs);
  overlay.addEventListener('click',()=>{
    showAxes=!showAxes;
    overlay.setAttribute('aria-checked',String(showAxes));
    describe();
    paint();
  });
  play.addEventListener('click',()=>{
    paused=running();
    singlePlay=!paused && window.WAIM_MOTION_PAUSED;
    sync();
  });
  seek.addEventListener('input',()=>{
    paused=true;
    singlePlay=false;
    index=Number(seek.value)-1;
    sync();
  });
  error.querySelector('button').addEventListener('click',()=>{
    sheets.clear();
    error.hidden=true;
    sync();
  });
  window.addEventListener('waim-motion-change',()=>{singlePlay=false;sync()});
  document.addEventListener('visibilitychange',sync);
  select(tabs.querySelector('[aria-selected=true]'));
  const player=$('.ai-player');
  let release;
  new IntersectionObserver(entries=>{
    nearby=entries[entries.length-1].isIntersecting;
    clearTimeout(release);
    if (nearby) paint();
    else release=setTimeout(()=>{if (!nearby && !visible) sheets.clear()},4000);
  },{rootMargin:'220px 0px'}).observe(player);
  new IntersectionObserver(entries=>{
    visible=entries[entries.length-1].intersectionRatio>=.18;
    sync();
  },{threshold:[0,.18]}).observe(player);
})();
