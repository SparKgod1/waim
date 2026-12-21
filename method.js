/* Figure 1(b) routing, with the observation, two sequences and robot examples from Figure 2. */
(() => {
  'use strict';
  const canvas=document.getElementById('method-canvas');
  if (!canvas) return;
  const ctx=canvas.getContext('2d'),cycle=9.6;
  const robots=[['Franka',7,'franka'],['ALOHA',14,'aloha'],['AgiBot G2',16,'g2']];
  const media={};
  const resources={light:'waim.png',dark:'waim-dark.svg',obs:'figs/method/observation.jpg',
    rgb:'figs/method/future.jpg',plan:'figs/method/plan.jpg',franka:'figs/method/franka.jpg',
    aloha:'figs/method/aloha.jpg',g2:'figs/method/g2.jpg'};
  const areas={
    rgb:[[16,31,239,158],[265,31,239,158],[513,31,237,158]],
    plan:[[20,46,344,216],[377,46,344,216],[735,46,345,216]]
  };
  const light={ink:'#142e3b',muted:'#49616c',edge:'#ccdce1',link:'#8da6af',focus:'#007972',wash:'#e1f4f0',
    card:'#ffffff',stage:'#eff5f6',aux:'#4281b9',branch:'#658eaa',spectral:['#185ec8','#683bbd','#a62671','#bb510e','#047854','#00758b']};
  const dark={ink:'#edf6fa',muted:'#b0c8d1',edge:'#34515d',link:'#668691',focus:'#7fe1ce',wash:'#173e40',
    card:'#1b343e',stage:'#10232b',aux:'#91beff',branch:'#8db8d3',spectral:['#7ebdff','#b89fff','#ff9ed0','#ffc56b','#84efad','#5bddec']};
  const clamp=n=>Math.min(1,Math.max(0,n));
  let clock=0,raf=0,last=0,visible=false,manual=false,manualTheme='light',ready=false;
  const stopped=()=>window.WAIM_MOTION_PAUSED??matchMedia('(prefers-reduced-motion: reduce)').matches;
  function rect(x,y,w,h,r,fill,stroke,size=1.6){
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.lineWidth=size;ctx.strokeStyle=stroke;ctx.stroke()}
  }
  function dot(x,y,r,fill){
    ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=fill;ctx.fill();
  }
  function text(s,x,y,size,color,weight=500,align='center'){
    ctx.font=weight+' '+size+'px Arial, Helvetica, sans-serif';
    ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(s,x,y);
  }
  function frame(key,x,y,w,h,r=9,crop=null){
    const image=media[key];if(!image?.naturalWidth)return;
    let [sx,sy,sw,sh]=crop||[0,0,image.naturalWidth,image.naturalHeight];
    if(sw/sh>w/h){const a=sh*w/h;sx+=(sw-a)/2;sw=a}
    else{const a=sw*h/w;sy+=(sh-a)/2;sh=a}
    ctx.save();ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.clip();
    ctx.drawImage(image,sx,sy,sw,sh,x,y,w,h);ctx.restore();
  }
  function fit(key,x,y,w,h){
    const image=media[key];if(!image?.naturalWidth)return;
    const factor=Math.min(w/image.naturalWidth,h/image.naturalHeight);
    const a=image.naturalWidth*factor,b=image.naturalHeight*factor;
    ctx.drawImage(image,x+(w-a)/2,y+(h-b)/2,a,b);
  }
  // Animate by distance along the same path that forms each arrow.
  function arrow(pts,color,progress=-1,weight=2.8,head=true,accent=color){
    ctx.save();ctx.lineWidth=weight;ctx.strokeStyle=color;ctx.lineJoin='round';ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(...pts[0]);const distances=[];let length=0;
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i];ctx.lineTo(...b);
      const len=Math.hypot(b[0]-a[0],b[1]-a[1]);length+=len;distances.push(len);
    }
    ctx.stroke();
    if(head){
      const end=pts[pts.length-1],prev=pts[pts.length-2],theta=Math.atan2(end[1]-prev[1],end[0]-prev[0]);
      ctx.save();ctx.translate(...end);ctx.rotate(theta);ctx.beginPath();ctx.moveTo(-10,-6);ctx.lineTo(0,0);ctx.lineTo(-10,6);ctx.lineWidth=3;ctx.stroke();ctx.restore();
    }
    if(progress>=0&&progress<=1){
      let d=progress*length;
      for(let i=0;i<distances.length;i++){
        if(d<=distances[i]){
          const a=pts[i],b=pts[i+1],u=d/distances[i],x=a[0]+u*(b[0]-a[0]),y=a[1]+u*(b[1]-a[1]);
          ctx.globalAlpha=.18;dot(x,y,12,accent);ctx.globalAlpha=1;dot(x,y,5.4,accent);break;
        }
        d-=distances[i];
      }
    }
    ctx.restore();
  }
  function draw(t,theme){
    const w=canvas.clientWidth||1480,phone=w<550,tablet=!phone&&w<890;
    const W=phone?520:tablet?820:1480,H=phone?886:tablet?720:530;
    const style=W+' / '+H;
    if(canvas.style.aspectRatio!==style)canvas.style.aspectRatio=style;
    const resolution=Math.min(2.6,Math.max(1.45,devicePixelRatio||1));
    const pw=Math.round(w*resolution),ph=Math.round(pw*H/W);
    if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}
    ctx.setTransform(pw/W,0,0,ph/H,0,0);ctx.imageSmoothingQuality='high';ctx.clearRect(0,0,W,H);
    const col=theme==='dark'?dark:light;
    const isStatic=stopped()&&!manual,now=isStatic?9.5:t%cycle;
    const inputProgress=isStatic?-1:now/1.15;
    const branchProgress=isStatic?-1:(now-1.08)/1.26;
    const frameTime=(now-2.25)/.7;
    const selected=isStatic?-1:Math.floor((now-4.45)/1.68);
    const stageProgress=idx=>isStatic?-1:(now-4.45-idx*1.68);
    const isActive=idx=>selected===idx;
    const planColor=(cx,range)=>{
      const paint=ctx.createLinearGradient(cx-range/2,0,cx+range/2,0);
      col.spectral.forEach((c,i)=>paint.addColorStop(i/(col.spectral.length-1),c));
      return paint;
    };
    function observation(x,y,s){
      text('Observation',x+s/2,y-27,phone?23:22,col.ink,600);
      frame('obs',x,y,s,s,12);
      rect(x,y,s,s,12,null,col.edge,1.5);
    }
    function model(x,y,width,height){
      const glow=now>=1.04&&now<2.48&&!isStatic;
      rect(x,y,width,height,18,glow?col.wash:col.card,glow?col.focus:col.edge,glow?3:1.8);
      fit(theme,x+14,y+height*.065,width-28,height*.59);
      text('Video branch',x+width/2,y+height*.774,phone?21:20,col.muted,500);
    }
    function strip(type,x,y,width,height){
      const plan=type==='plan',cx=x+width/2;
      const title=plan?'Action image plan':phone?'Future RGB':'Future observations';
      const border=plan?planColor(cx,width):col.edge;
      rect(x,y,width,height,16,col.card,border,plan?2.8:1.7);
      text(title,cx,y+(phone?28:31),phone?22:25,plan?planColor(cx,phone?191:215):col.ink,600);
      const count=phone?1:3,margin=phone?12:15,gap=7;
      const fw=(width-2*margin-(count-1)*gap)/count,fy=y+(phone?52:58),fh=height-(fy-y)-(phone?29:17);
      const focus=Math.min(2,Math.max(0,Math.floor(frameTime)));
      for(let i=0;i<count;i++){
        const index=phone?focus:i,fx=x+margin+i*(fw+gap);
        ctx.save();
        if(!phone&&!isStatic&&frameTime<3)ctx.globalAlpha=.72+.28*clamp((frameTime-index)*2.2);
        frame(type,fx,fy,fw,fh,7,areas[type][index]);ctx.restore();
        if(!isStatic&&frameTime>=0&&frameTime<3&&index===focus){
          rect(fx-2,fy-2,fw+4,fh+4,8,null,plan?col.focus:col.aux,3);
        }
      }
      if(phone)for(let k=0;k<3;k++){
        rect(cx-36+k*26,y+height-16,20,4,2,k<=focus?(plan?col.focus:col.aux):col.edge);
      }
    }
    function decoder(i,x,y,width,height){
      const active=isActive(i);
      rect(x,y,width,height,12,active?col.wash:col.card,active?col.focus:col.edge,active?2.8:1.8);
      text('Decoder '+(i+1),x+width/2,y+height/2+1,phone?21:22,active?col.focus:col.ink,600);
    }
    function output(i,x,y,width,height){
      const [name,dof,id]=robots[i];
      const active=isActive(i)&&stageProgress(i)>.78;
      const iw=phone?62:tablet?65:71,ih=height-12;
      rect(x,y+6,iw,ih,11,theme==='dark'?'#ccdfe4':'#fff',active?col.focus:col.edge,active?2.8:1.4);
      ctx.save();ctx.globalCompositeOperation='multiply';
      fit(id,x+4,y+11,iw-8,ih-10);
      ctx.restore();
      text(name,x+iw+13,y+height/2-15,phone?22:23,active?col.focus:col.ink,600,'left');
      text(dof+'-DoF actions',x+iw+13,y+height/2+15,phone?18:19,col.muted,400,'left');
    }
    function fan(routes,links){
      for(const p of routes)arrow(p,col.link,-1,2.5);
      links.forEach((p,i)=>arrow(p,isActive(i)?col.focus:col.link,(stageProgress(i)-.72)/.43,2.7));
      if(selected>=0&&selected<3){
        arrow(routes[selected],col.focus,stageProgress(selected)/.72,3.2);
      }
    }
    if(phone){
      arrow([[186,108],[286,108]],col.branch,inputProgress,3,true,col.focus);
      arrow([[389,166],[389,221],[127,221],[127,252]],col.branch,branchProgress,2.7,true,col.aux);
      arrow([[389,166],[389,252]],col.focus,branchProgress,2.9);
      observation(51,59,135);model(294,50,190,116);
      strip('rgb',12,260,232,202);strip('plan',266,260,242,202);
      const cy=[554,681,808];
      fan(cy.map(y=>[[387,463],[387,493],[32,493],[32,y],[70,y]]),
          cy.map(y=>[[213,y],[262,y]]));
      cy.forEach((y,i)=>{decoder(i,77,y-33,136,66);output(i,271,y-50,231,100)});
    }else if(tablet){
      arrow([[160,201],[213,201]],col.branch,inputProgress,3,true,col.focus);
      arrow([[381,201],[407,201],[407,110],[435,110]],col.branch,branchProgress,2.7,true,col.aux);
      arrow([[381,201],[407,201],[407,312],[435,312]],col.focus,branchProgress,2.9);
      observation(22,133,138);model(220,141,161,120);
      strip('rgb',443,35,355,150);strip('plan',443,237,355,150);
      const cx=[143,410,677];
      fan(cx.map(x=>[[620,387],[620,439],[x,439],[x,475]]),cx.map(x=>[[x,548],[x,589]]));
      cx.forEach((x,i)=>{decoder(i,x-84,482,168,66);output(i,x-105,595,220,102)});
    }else{
      arrow([[209,263],[264,263]],col.branch,inputProgress,3.2,true,col.focus);
      arrow([[453,263],[483,263],[483,140],[518,140]],col.branch,branchProgress,2.9,true,col.aux);
      arrow([[453,263],[483,263],[483,390],[518,390]],col.focus,branchProgress,3.1);
      observation(28,173,181);model(271,190,182,146);
      strip('rgb',526,62,399,156);strip('plan',526,312,399,156);
      const cy=[101,265,429];
      fan(cy.map(y=>[[925,390],[973,390],[973,y],[1012,y]]),cy.map(y=>[[1171,y],[1223,y]]));
      cy.forEach((y,i)=>{decoder(i,1020,y-36,151,72);output(i,1232,y-57,235,114)});
    }
  }
  function render(){
    draw(clock,manual?manualTheme:document.documentElement.dataset.theme||'light');
  }
  function tick(stamp){
    raf=0;
    if(manual||!visible||document.hidden||stopped())return;
    if(!last)last=stamp;
    if(stamp-last>=32){
      clock=(clock+Math.min(.1,(stamp-last)/1000))%cycle;last=stamp;render();
    }
    raf=requestAnimationFrame(tick);
  }
  function sync(){
    if(raf)cancelAnimationFrame(raf);
    raf=0;last=0;render();
    if(ready&&!manual&&visible&&!document.hidden&&!stopped())raf=requestAnimationFrame(tick);
  }
  window.WAIM_METHOD_CYCLE=cycle;
  window.renderAt=(t,theme='light')=>{manual=true;clock=Math.max(0,t);manualTheme=theme;sync()};
  window.renderMethod=render;
  // The standalone animation loads immediately. On the paper page it sits near the footer.
  window.WAIM_METHOD_READY = new Promise((resolve, reject) => {
    const load = () => Promise.all(Object.entries(resources).map(([key,path])=>{
      const im=media[key]=new Image();im.src='assets/'+path;return im.decode();
    })).then(resolve,reject);
    if (!document.getElementById('cover-film')) return load();
    const nearby = new IntersectionObserver(entries=>{
      if (!entries.some(e=>e.isIntersecting)) return;
      nearby.disconnect();
      load();
    }, {rootMargin:'800px 0px'});
    nearby.observe(canvas);
  }).then(()=>{ready=true;sync()});
  new ResizeObserver(render).observe(canvas);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync()}).observe(canvas);
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('waim-motion-change',sync);
  render();
})();
