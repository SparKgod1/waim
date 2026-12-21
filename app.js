(() => {
  'use strict';
  const D=window.WAIM_DATA,ns='http://www.w3.org/2000/svg',$=s=>document.querySelector(s),reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let motionPaused=reduced.matches;window.WAIM_MOTION_PAUSED=motionPaused;
  const node=(tag,attrs={},text)=>{const el=document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))el.setAttribute(k,String(v));if(text!==undefined)el.textContent=text;return el};
  const svgText=(svg,x,y,text,attrs={})=>svg.appendChild(node('text',{x,y,fill:'var(--muted)','font-family':'Arial,sans-serif','font-size':14,...attrs},text));
  // Each visible player is independent. Respect an explicit pause across scrolls.
  const media = new WeakMap();
  function load(v) {
    const s = media.get(v);
    if (!s) return;
    clearTimeout(s.unloadTimer);
    if (v.hasAttribute('src') && !v.error) return;
    v.preload = v === cover ? 'auto' : 'metadata';
    if (v === cover) {
      s.buffering = true;
      s.started = performance.now();
    }
    v.src = v.dataset.src;
  }
  function suspend(v) {
    const s = media.get(v);
    if (!s) return;
    s.visible = false;
    v.autoplay = false;
    if (!v.paused) { s.pausedByPage++; v.pause(); }
    clearTimeout(s.unloadTimer);
    if (!v.id && v.hasAttribute('src')) s.unloadTimer = setTimeout(()=>release(v,s), 4500);
  }
  function release(v,s) {
    if (!s || s.visible || !v.hasAttribute('src')) return;
    if (v.readyState >= 1) s.position = v.currentTime;
    v.removeAttribute('src');
    v.load();
    s.pausedByPage = 0;
  }
  function sync(v) {
    const s=media.get(v);
    if (!s || !s.visible || !v.isConnected) return;
    if (v===cover && (motionPaused || document.hidden) && !v.hasAttribute('src')) return;
    load(v);
    const run = !motionPaused && !document.hidden && !s.manual && !s.buffering;
    v.autoplay = run;
    if (run && v.paused) v.play().catch(()=>{});
    if (!run && !v.paused && (motionPaused || document.hidden)) { s.pausedByPage++; v.pause(); }
  }
  const observer=new IntersectionObserver(entries=>{
    for (const e of entries) {
      const v=e.target, s=media.get(v);
      if (!s || !v.isConnected) continue;
      if (!e.isIntersecting || e.intersectionRatio < .08 || v.closest('[hidden]')) { suspend(v); continue; }
      if (e.intersectionRatio >= .18 && !s.visible) {s.visible = true; sync(v)}
    }
  },{threshold:[0,.08,.18]});
  // Keep offscreen posters out of the cover's initial download.
  const posters = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      target.poster = target.dataset.poster;
      posters.unobserve(target);
    }
  }, {rootMargin:'500px 0px'});
  function observe(v) {
    if (v.dataset.poster) posters.observe(v);
    const s = {manual:false,visible:false,position:0,pausedByPage:0};
    media.set(v,s);
    v.muted = true;
    v.addEventListener('loadedmetadata',()=>{
      if(s.position>0 && Number.isFinite(v.duration)) { v.currentTime = Math.min(s.position,v.duration); s.position=0; }
    });
    v.addEventListener('pause',()=>{
      if(s.pausedByPage) { s.pausedByPage--; return; }
      if(s.visible && !document.hidden && v.hasAttribute('src') && v.paused && v.readyState>=1) {s.manual = true; v.autoplay = false}
    });
    v.addEventListener('play',()=>{s.manual=false});
    observer.observe(v);
  }
  function unobserve(v) {
    const s=media.get(v);
    posters.unobserve(v);
    observer.unobserve(v);suspend(v);clearTimeout(s.unloadTimer);release(v,s);media.delete(v);
  }
  window.WAIM_MEDIA={observe,suspend,load};
  const cover = $('#cover-film'), motionButton = $('#motion-toggle');
  const portrait = matchMedia('(max-width:700px)');
  function showCoverPoster() {
    cover.poster = portrait.matches ? cover.dataset.smallPoster : cover.dataset.widePoster;
  }
  // Start once the measured download can finish within the first loop, with
  // headroom for large keyframes. A browser that caps preloading needs play()
  // to fetch the rest, so don't wait for more data after it suspends loading.
  function startBufferedCover(event) {
    const s = media.get(cover);
    if (!s?.buffering || !cover.hasAttribute('src') || cover.error) return;
    if (event.type !== 'suspend') {
      if (!cover.buffered.length || !Number.isFinite(cover.duration)) return;
      const end = cover.buffered.end(0);
      const elapsed = (performance.now() - s.started) / 1000;
      const remaining = (cover.duration - end) * elapsed / end;
      if (end < cover.duration - .01 &&
          (cover.readyState < HTMLMediaElement.HAVE_ENOUGH_DATA ||
           remaining > (cover.duration - cover.currentTime) * .86)) return;
    }
    s.buffering = false;
    sync(cover);
  }
  for (const event of ['canplaythrough','progress','suspend']) {
    cover.addEventListener(event, startBufferedCover);
  }
  cover.addEventListener('error',showCoverPoster);
  function chooseCover(){
    const state=media.get(cover);
    if (state && cover.hasAttribute('src')) {
      if (cover.readyState>=1) state.position=cover.currentTime;
      cover.removeAttribute('src');
      cover.load();
    }
    // With preload=auto the decoded first frame doubles as the full-resolution poster.
    // Only fetch the separate image when motion is disabled or the video fails.
    cover.dataset.src = portrait.matches ? cover.dataset.small : cover.dataset.wide;
    if (motionPaused) showCoverPoster();
    else cover.removeAttribute('poster');
    $('#cover-scene').textContent=portrait.matches?'220 pretraining episodes':'360 pretraining episodes';
    if (state) sync(cover);
  }
  chooseCover();
  portrait.addEventListener('change',chooseCover);
  document.querySelectorAll('video').forEach(observe);
  function updateMotion(){
    window.WAIM_MOTION_PAUSED=motionPaused;
    motionButton.setAttribute('aria-pressed',String(motionPaused));
    motionButton.title=motionPaused?'Play videos and animations':'Pause videos and animations';
    motionButton.setAttribute('aria-label',motionButton.title);
    document.documentElement.classList.toggle('motion-stopped',motionPaused);
    document.querySelectorAll('video').forEach(sync);
    window.dispatchEvent(new CustomEvent('waim-motion-change'));
  }
  reduced.addEventListener('change',e=>{if(e.matches){motionPaused=true;updateMotion()}});
  motionButton.addEventListener('click',()=>{motionPaused=!motionPaused;updateMotion()});
  document.addEventListener('visibilitychange',()=>document.querySelectorAll('video').forEach(sync));
  updateMotion();

  // Bring each panel up from its own y-axis minimum once the bars are in view.
  const panels = document.querySelectorAll('.teaser-panel');
  const reveal = new IntersectionObserver(entries=>{
    for(const e of entries){
      if(e.intersectionRatio >= .22) e.target.classList.add('shown');
      else if(!e.isIntersecting && e.boundingClientRect.top >= innerHeight) e.target.classList.remove('shown');
    }
  },{threshold:[0,.22]});
  panels.forEach(p=>{p.classList.add('animate');reveal.observe(p)});


  // Both results charts use a zero baseline, grouped by hours or by task.
  const scaleLegend=$('#scaling-legend');
  const active=new Set(D.scaling.series.map((_,i)=>i));
  const tooltip=$('#chart-tooltip');
  const hideTip=()=>{tooltip.hidden=true};
  function attachTip(el,label){
    el.setAttribute('tabindex','0');
    el.setAttribute('role','img');
    el.setAttribute('aria-label',label);
    function show(e){
      const bounds=el.getBoundingClientRect();
      const x=e.clientX || bounds.x+bounds.width/2;
      const y=e.clientY || bounds.y;
      tooltip.hidden=false;
      tooltip.textContent=label;
      tooltip.style.left=Math.max(6,Math.min(x+10,innerWidth-tooltip.offsetWidth-8))+'px';
      tooltip.style.top=Math.max(6,y-tooltip.offsetHeight-12)+'px';
    }
    for(const type of ['pointermove','focus','click'])el.addEventListener(type,show);
    for(const type of ['blur','pointerleave'])el.addEventListener(type,hideTip);
    el.addEventListener('keydown',e=>{if(e.key==='Escape')hideTip()});
  }
  window.addEventListener('scroll',hideTip,{passive:true});
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.result-bar'))hideTip()});
  function highlight(idx){
    document.querySelectorAll('#scaling-chart .result-series').forEach(el=>{
      el.classList.toggle('dimmed',idx!==null&&active.has(idx)&&Number(el.dataset.index)!==idx);
    });
  }
  D.scaling.series.forEach((s,i)=>{
    const b=document.createElement('button'),key=document.createElement('i');
    b.type='button';b.setAttribute('aria-pressed','true');b.setAttribute('aria-controls','scaling-chart');
    key.style.background='var(--series-'+i+')';b.append(key,s.name);scaleLegend.append(b);
    b.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')highlight(i)});
    b.addEventListener('pointerleave',()=>highlight(null));
    b.addEventListener('focus',()=>{if(b.matches(':focus-visible'))highlight(i)});
    b.addEventListener('blur',()=>highlight(null));
    b.addEventListener('click',()=>{
      if(active.has(i)&&active.size===1)return;
      if(active.has(i))active.delete(i);else active.add(i);
      b.setAttribute('aria-pressed',String(active.has(i)));
      drawScaling();highlight(null);
    });
  });
  function groupedPlot(svg,categories,series,transfer){
    hideTip();
    const w=Math.max(282,Math.round(svg.clientWidth)),small=w<530;
    const left=small?37:51,right=w-(small?9:20),top=transfer?76:54;
    const tickSize=w<345?11:small?12.5:14.5;
    const step=(right-left)/categories.length;
    const splitNames=transfer&&step<102;
    const h=Math.round(Math.max(322,Math.min(423,w*.59)))+(transfer?34:0);
    const bottom=h-(transfer?(splitNames?72:61):67);
    const y=v=>bottom-v/100*(bottom-top);
    const pitch=Math.min(62,step*(small ? .81 : .8)/series.length);
    const thickness=Math.max(7,pitch-Math.min(6,pitch*.16));
    const rotate=!transfer&&pitch<34;
    const center={'text-anchor':'middle','font-size':tickSize};
    svg.replaceChildren();
    svg.setAttribute('viewBox',[0,0,w,h].join(' '));
    svg.setAttribute('width',w);svg.setAttribute('height',h);
    svgText(svg,left,25,transfer?'Success rate (%)':'Benchmark score (%)',{'font-size':tickSize,'font-weight':600});
    if(transfer){
      let x=left;
      for(const s of series){
        svg.append(node('rect',{x,y:41,width:11,height:11,rx:2,fill:s.color}));
        const t=svgText(svg,x+17,51,s.name,{'font-size':tickSize,fill:'var(--text)'});
        x+=t.getComputedTextLength()+37;
      }
    }
    for(const v of [0,25,50,75,100]){
      svg.append(node('line',{x1:left,x2:right,y1:y(v),y2:y(v),stroke:v?'var(--line)':'var(--muted)','stroke-opacity':v?1:.65}));
      svgText(svg,left-9,y(v)+4,String(v),{'text-anchor':'end','font-size':tickSize});
    }
    if(!transfer)svgText(svg,(left+right)/2,h-14,'Demonstrations (hours)',center);
    categories.forEach((category,i)=>{
      const cx=left+(i+.5)*step;
      const lines=transfer?(splitNames?category.split(' '):[category.split(' ')[0],category.split(' ').slice(1).join(' ')]):[String(category/1000)+'k'];
      lines.forEach((line,k)=>svgText(svg,cx,bottom+23+k*(tickSize+2),line,{...center,fill:'var(--text)'}));
      series.forEach((s,j)=>{
        const value=s.values[i],x=cx+(j-(series.length-1)/2)*pitch;
        const order=i*series.length+j;
        const g=node('g',{class:'result-series','data-index':s.index,style:'--order:'+order});
        const rect=node('rect',{class:'result-bar',x:x-thickness/2,y:y(value),width:thickness,height:bottom-y(value),fill:s.color,rx:Math.min(3,thickness*.1),'data-value':value});
        const label=transfer?[category,s.name,value+'%']:[s.name,category.toLocaleString('en-US')+' hours',value+'%'];
        attachTip(rect,label.join(' · '));
        g.append(rect);
        const ly=y(value)-7;
        const valueFont=transfer?Math.min(tickSize,pitch*.81):Math.min(tickSize,rotate?13:Math.min(14,pitch/2.95));
        const props={...center,class:'result-value','font-size':valueFont,'font-weight':600,fill:'var(--text)','pointer-events':'none'};
        if(rotate){
          props['text-anchor']='start';
          props.transform='rotate(-90 '+x+' '+ly+')';
          props.dy='.34em';
        }
        svgText(g,x,ly,String(value),props);
        svg.append(g);
      });
    });
  }
  function drawScaling(){
    const series=D.scaling.series.map((s,i)=>({...s,index:i,color:'var(--series-'+i+')'})).filter(s=>active.has(s.index));
    groupedPlot($('#scaling-chart'),D.scaling.hours,series,false);
  }
  function drawTransfer(){
    groupedPlot($('#transfer-chart'),D.transfer.tasks,[
      {name:'Without action images',values:D.transfer.baseline,color:'var(--baseline)',index:0},
      {name:'WAIM',values:D.transfer.ours,color:'var(--series-0)',index:1}
    ],true);
  }
  const resultsObserver=new IntersectionObserver(entries=>{
    for(const e of entries){
      if(e.intersectionRatio>=.42)e.target.classList.add('shown');
      else if(!e.isIntersecting)e.target.classList.remove('shown');
    }
  },{threshold:[0,.42]});
  document.querySelectorAll('.result-plot').forEach(plot=>{
    plot.classList.add('animate');
    resultsObserver.observe(plot);
  });


  function keyboardTabs(list){list.addEventListener('keydown',e=>{const keys=['ArrowLeft','ArrowRight','Home','End'];if(!keys.includes(e.key))return;const buttons=[...list.querySelectorAll('[role=tab]')],i=buttons.indexOf(document.activeElement);if(i<0)return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;buttons[next].click();buttons[next].focus()})}
  window.WAIM_TABS=keyboardTabs;
  let currentTask=0;
  function renderDemos(){
    $('#demo-grid').querySelectorAll('video').forEach(v=>{unobserve(v)});
    document.querySelectorAll('#task-tabs button').forEach((b,i)=>{b.setAttribute('aria-selected',String(i===currentTask));b.tabIndex=i===currentTask?0:-1});
    $('#demo-grid').setAttribute('aria-labelledby',`task-${currentTask}`);
    $('#demo-grid').setAttribute('aria-label',`${D.real.tasks[currentTask]} demonstrations`);
    $('#demo-grid').innerHTML=D.videos.filter(v=>v.taskIndex===currentTask).map(v=>{const i=v.robotIndex,t=v.taskIndex;return `<article class="demo-card"><h3>${v.robot}<small>${i?'Bimanual':'Single-arm'}</small></h3><video controls muted loop playsinline preload="none" data-poster="${v.poster}" data-src="${v.src}" aria-label="${v.robot}: ${v.task}"></video><p class="play-label">${v.note}</p>${[['WAIM',D.real.ours[t][i],'ours'],['π₀.₅',D.real.pi05[t][i],''],['FastWAM',D.real.fastwam[t][i],'']].map(([n,val,cls])=>`<div class="rate-row ${cls}"><span>${n}</span><div class="track"><span style="width:${val}%"></span></div><b>${val}%</b></div>`).join('')}</article>`}).join('');$('#demo-grid').querySelectorAll('video').forEach(observe)
  }
  $('#task-tabs').innerHTML=D.real.tasks.map((t,i)=>`<button role="tab" id="task-${i}" aria-controls="demo-grid" aria-selected="${i===0}" tabindex="${i===0?0:-1}" data-task="${i}">${t}</button>`).join('');
  $('#task-tabs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;currentTask=Number(b.dataset.task);renderDemos()});keyboardTabs($('#task-tabs'));renderDemos();
  $('#ablation-bars').innerHTML=D.ablations.labels.map((n,i)=>`<div class="ablation"><div><span>${n}${i===2?' (WAIM)':''}</span><strong>${D.ablations.values[i].toFixed(2)}%</strong></div><div class="ablation-track"><i style="width:${D.ablations.values[i]}%"></i></div></div>`).join('');
  function themeLabel(){
    const dark=document.documentElement.dataset.theme==='dark';
    const button=$('#theme-toggle');
    button.textContent=dark?'☀':'☾';
    button.setAttribute('aria-label',dark?'Switch to light theme':'Switch to dark theme');
    document.querySelector('meta[name="theme-color"]').content=dark?'#0d171c':'#fbfcfc';
    const logo=dark?'assets/waim-dark.svg':'assets/waim.png';
    document.querySelectorAll('.brand img,.citation-mark').forEach(el=>el.setAttribute('src',logo));
    document.querySelector('link[rel="icon"]').setAttribute('href',dark?'assets/favicon-dark.svg':'assets/favicon.svg');
  }
  themeLabel();
  $('#theme-toggle').addEventListener('click',()=>{const v=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=v;try{localStorage.setItem('waim-theme',v)}catch(e){}themeLabel();window.renderMethod?.()});themeLabel();
  $('#copy-bib').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('#bib-text').textContent);$('#copy-bib').textContent='Copied';setTimeout(()=>$('#copy-bib').textContent='Copy citation',1600)}catch(e){const selection=getSelection();const range=document.createRange();range.selectNodeContents($('#bib-text'));selection.removeAllRanges();selection.addRange(range);$('#copy-bib').textContent='Citation selected'}});
  drawScaling();drawTransfer();let resizeTimer;addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{drawScaling();drawTransfer()},120)});
})();
