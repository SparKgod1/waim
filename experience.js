(() => {
  'use strict';
  const $=s=>document.querySelector(s),D=window.WAIM_DATA,film=$('#paper-film');
  const time=t=>`${Math.floor(t/60).toString().padStart(2,'0')}:${Math.floor(t%60).toString().padStart(2,'0')}`;
  const names=['One model, two embodiments','Visual robustness','Physical disturbances','Task demonstrations'];
  const descriptions=['Franka and AgiBot G2','Lighting and surface changes','Objects moved during execution','Water pouring and table cleanup'];
  $('#chapter-list').innerHTML=D.film.chapters.slice(1).map((c,i)=>`<button class="chapter" data-start="${c.start}" data-end="${c.end}" aria-label="Play ${names[i]}, from ${time(c.start)}"><span class="chapter-num">0${i+1}</span><span><strong>${names[i]}</strong><small>${descriptions[i]}</small></span><span class="chapter-time">${time(c.start)}</span></button>`).join('');
  let seekObserver=null,seekToken=0,seekTimer;
  $('#chapter-list').addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    const token=++seekToken;seekObserver?.disconnect();clearTimeout(seekTimer);
    const seek=()=>{if(token!==seekToken)return;film.currentTime=Number(b.dataset.start);film.play().catch(()=>{});updateChapter()};
    seekObserver=new IntersectionObserver(entries=>{if(!entries.some(x=>x.isIntersecting))return;seekObserver.disconnect();clearTimeout(seekTimer);if(film.readyState===0){film.addEventListener('loadedmetadata',seek,{once:true});window.WAIM_MEDIA.load(film)}else seek()},{threshold:.15});
    seekObserver.observe(film);seekTimer=setTimeout(()=>seekObserver?.disconnect(),8000);
    film.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  });
  function updateChapter(){const t=film.currentTime;document.querySelectorAll('.chapter').forEach(b=>{if(t>=Number(b.dataset.start)&&t<Number(b.dataset.end))b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')});const i=D.film.chapters.findIndex(c=>t>=c.start&&t<c.end);$('#film-now').textContent=i>0?`${names[i-1]} · ${time(t)}`:'Opening'}
  film.addEventListener('timeupdate',updateChapter);

  function cards(items){return items.map(v=>`<article class="robust-card"><video controls muted loop playsinline preload="none" data-poster="${v.poster}" data-src="${v.src}" aria-label="AgiBot G2 ${v.task}: ${v.title}"></video><div class="robust-title"><h4>${v.title}</h4><span>${v.task}</span></div><p>${v.description}</p></article>`).join('')}
  $('#visual-demos').innerHTML=cards(D.robustness.slice(0,2));$('#physical-demos').innerHTML=cards(D.robustness.slice(2));document.querySelectorAll('.robust-card video').forEach(window.WAIM_MEDIA.observe);
  const robustTabs=$('.robust-tabs');
  robustTabs.addEventListener('click',e=>{const b=e.target.closest('[role=tab]');if(!b)return;robustTabs.querySelectorAll('button').forEach(tab=>{const active=tab===b;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;const panel=document.getElementById(tab.getAttribute('aria-controls'));panel.hidden=!active;if(!active)panel.querySelectorAll('video').forEach(window.WAIM_MEDIA.suspend)})});
  window.WAIM_TABS(robustTabs);

  const mobile=matchMedia('(max-width:940px)');
  const dialog=$('#figure-dialog');let opener;
  document.addEventListener('click',e=>{const b=e.target.closest('[data-zoom]');if(!b)return;opener=b;const img=b.querySelector('img'),alt=b.dataset.zoomAlt||img.alt;$('#enlarged-figure').src=b.dataset.zoom;$('#enlarged-figure').alt=alt;$('#figure-dialog-title').textContent=alt;$('.dialog-image').classList.remove('native-size');$('#figure-size').setAttribute('aria-pressed','false');$('#figure-size').textContent='1:1 view';dialog.showModal();document.body.classList.add('dialog-open')});
  $('#figure-size').addEventListener('click',()=>{const native=$('.dialog-image').classList.toggle('native-size');$('#figure-size').setAttribute('aria-pressed',String(native));$('#figure-size').textContent=native?'Fit image':'1:1 view'});
  $('#close-figure').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});dialog.addEventListener('close',()=>{document.body.classList.remove('dialog-open');opener?.focus()});

  const header=$('.nav'),menu=$('#menu-toggle');
  function closeMenu(){header.dataset.open='false';menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Open navigation')}
  menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';header.dataset.open=String(open);menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Close navigation':'Open navigation')});
  $('#main-nav').addEventListener('click',e=>{if(e.target.closest('a'))closeMenu()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){closeMenu();menu.focus()}});
  document.addEventListener('click',e=>{if(!header.contains(e.target))closeMenu()});mobile.addEventListener('change',closeMenu);
  const navLinks=[...$('#main-nav').querySelectorAll('a')],navTargets=navLinks.map(a=>$(a.hash));let scrollPending=false;
  function updateReading(){scrollPending=false;const max=document.documentElement.scrollHeight-innerHeight;header.style.setProperty('--reading-progress',String(max>0?Math.min(1,Math.max(0,scrollY/max)):0));let current=-1;for(let i=0;i<navTargets.length;i++){if(navTargets[i].getBoundingClientRect().top<innerHeight*.35)current=i}navLinks.forEach((a,i)=>{if(i===current)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})}
  function scheduleReading(){if(scrollPending)return;scrollPending=true;requestAnimationFrame(updateReading)}
  addEventListener('scroll',scheduleReading,{passive:true});addEventListener('resize',scheduleReading);addEventListener('hashchange',scheduleReading);updateReading();
})();
