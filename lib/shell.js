/* v03 shell JS. Same concept API as v02 (Shell.mount(meta, concepts)); new 3-column layout + tree nav.
   Needs lib/nav.js (window.DM_NAV) for the chapter tree; falls back to the current chapter only if absent. */
(function(){
  const NS='http://www.w3.org/2000/svg';
  const S={};
  S.el=function(tag,attrs,...kids){
    const n=document.createElement(tag);
    if(attrs) for(const k in attrs){
      if(attrs[k]==null||attrs[k]===false) continue;
      if(k==='class') n.className=attrs[k];
      else if(k==='style') n.style.cssText=attrs[k];
      else if(k.startsWith('on')) n.addEventListener(k.slice(2),attrs[k]);
      else n.setAttribute(k,attrs[k]);
    }
    for(const c of kids.flat(Infinity)){ if(c==null||c===false) continue; n.append(c.nodeType?c:document.createTextNode(String(c))); }
    return n;
  };
  S.svg=function(w,h,attrs,...kids){
    const s=document.createElementNS(NS,'svg');
    s.setAttribute('viewBox',`0 0 ${w} ${h}`); s.setAttribute('width','100%');
    if(attrs) for(const k in attrs) s.setAttribute(k,attrs[k]);
    for(const c of kids.flat(Infinity)){ if(c) s.append(c); }
    return s;
  };
  S.svgEl=function(tag,attrs,...kids){
    const n=document.createElementNS(NS,tag);
    if(attrs) for(const k in attrs){ if(attrs[k]!=null) n.setAttribute(k,attrs[k]); }
    for(const c of kids.flat(Infinity)){ if(c) n.append(typeof c==='string'?document.createTextNode(c):c); }
    return n;
  };
  S.btn=(label,fn,cls='')=>S.el('button',{class:'btn '+cls,onclick:fn},label);
  S.sleep=ms=>new Promise(r=>setTimeout(r,ms));
  S.cssVar=name=>getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  S.stepper=function(stage,steps){
    const canvas=S.el('div',{class:'canvas'});
    const cap=S.el('div',{class:'caption'});
    const counter=S.el('span',{class:'pill'});
    let i=-1,timer=null,token=0;
    const api={canvas,sleep:S.sleep};
    function go(n){
      n=Math.max(0,Math.min(steps.length-1,n)); const my=++token; i=n;
      canvas.innerHTML=''; cap.textContent=steps[n].caption||'';
      counter.textContent=`步驟 ${n+1} / ${steps.length}`;
      if(steps[n].run) Promise.resolve(steps[n].run(canvas,api,()=>my===token)).catch(e=>console.error(e));
      prevB.disabled=n===0; nextB.disabled=n===steps.length-1;
    }
    const prevB=S.btn('← 上一步',()=>go(i-1));
    const nextB=S.btn('下一步 →',()=>go(i+1),'primary');
    const playB=S.btn('▶ 自動播放',()=>{
      if(timer){clearInterval(timer);timer=null;playB.textContent='▶ 自動播放';return;}
      playB.textContent='⏸ 暫停';
      timer=setInterval(()=>{ if(i>=steps.length-1){clearInterval(timer);timer=null;playB.textContent='▶ 自動播放';return;} go(i+1); },3400);
    });
    const restartB=S.btn('⟲ 重來',()=>go(0));
    stage.append(S.el('div',{class:'controls'},prevB,nextB,playB,restartB,counter), cap, canvas);
    go(0);
    return {go};
  };

  S.truthTable=function(canvas,{vars,cols,onRow}){
    const rows=1<<vars.length; const trs=[];
    const tbl=S.el('table',{class:'tbl'});
    tbl.append(S.el('thead',null,S.el('tr',null,vars.map(v=>S.el('th',null,v)),cols.map(c=>S.el('th',null,c.name)))));
    const body=S.el('tbody'); tbl.append(body);
    for(let r=0;r<rows;r++){
      const vals=vars.map((_,k)=>!((r>>(vars.length-1-k))&1));
      const tr=S.el('tr',{onmouseenter:()=>onRow&&onRow(r)},
        vals.map(v=>S.el('td',{class:v?'t':'f'},v?'T':'F')),
        cols.map(c=>{const x=!!c.fn(vals);return S.el('td',{class:x?'t':'f'},x?'T':'F');}));
      trs.push(tr); body.append(tr);
    }
    canvas.append(tbl);
    return {highlight(i){trs.forEach((t,k)=>t.classList.toggle('hi',k===i));}};
  };

  S.cy=function(container,elements,style,layout){
    if(!window.cytoscape){ container.append(S.el('p',null,'（Cytoscape 未載入）')); return null; }
    const div=S.el('div',{class:'cy'}); container.append(div);
    return cytoscape({container:div,elements,style:style||[],layout:layout||{name:'cose',animate:true},wheelSensitivity:0.3});
  };

  function currentFile(){ return decodeURIComponent(location.pathname.split('/').pop()||''); }

  function buildNav(meta,concepts,theme){
    const nav=window.DM_NAV||[];
    const cur=currentFile();
    const details=nav.map(ch=>{
      const isCur=ch.href===cur;
      const subs=isCur ? concepts.map((c,i)=>S.el('li',null,S.el('a',{href:'#'+c.id,class:'sub-a','data-id':c.id},
          S.el('span',{class:'sn'},String(i+1).padStart(2,'0')),S.el('span',null,c.title)))) : ch.items.map((c,i)=>S.el('li',null,S.el('a',{href:ch.href+'#'+c.id},
          S.el('span',{class:'sn'},String(i+1).padStart(2,'0')),S.el('span',null,c.title))));
      return S.el('details',{class:isCur?'current':'',open:isCur?'':null},
        S.el('summary',null,S.el('span',{class:'num'},ch.n),S.el('span',null,ch.title)),
        S.el('ul',null,subs));
    });
    return S.el('nav',{id:'nav'},
      S.el('a',{class:'back',href:meta.indexHref||'index.html'},'← 課程總覽'),
      details);
  }

  S.mount=function(meta,concepts){
    const theme=localStorage.getItem('dm-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
    document.documentElement.dataset.theme=theme;

    const themeBtn=S.btn(theme==='dark'?'☀ 淺色':'🌙 深色',()=>{
      const t=document.documentElement.dataset.theme==='dark'?'light':'dark';
      document.documentElement.dataset.theme=t; localStorage.setItem('dm-theme',t);
      themeBtn.textContent=t==='dark'?'☀ 淺色':'🌙 深色';
    },'tbtn');
    const nav=buildNav(meta,concepts,theme);
    const menuBtn=S.el('button',{class:'tbtn menu-btn',onclick:()=>nav.classList.toggle('open')},'☰ 目錄');
    const top=S.el('div',{id:'topbar'},
      menuBtn,
      S.el('a',{class:'logo',href:meta.indexHref||'index.html'},S.el('span',{class:'dot'},'∑'),'離散數學'),
      S.el('span',{class:'sub'},`${meta.chapter} ・ v03`),
      S.el('span',{class:'spacer'}),
      S.el('span',{class:'tbtn on'},'繁'),
      themeBtn);

    const main=S.el('main',{id:'main'});
    const aside=S.el('aside',{id:'aside'});
    const header=S.el('header',null,
      S.el('div',{class:'crumb'},meta.num?`${meta.num} · ${meta.chapter}`:meta.chapter),
      S.el('h1',{class:'lesson'},meta.title),
      S.el('p',{class:'lead'},meta.lead||''),
      S.el('div',{class:'chips'},(meta.chips||[]).map(ch=>S.el('span',{class:'chip '+(ch.c||'')},ch.t))),
      meta.stats&&meta.stats.length?S.el('div',{class:'stats'},meta.stats.map(s=>S.el('div',{class:'stat'},S.el('div',{class:'k'},s.k),S.el('div',{class:'v'},s.v)))):null);
    main.append(header);

    const sections=concepts.map((c,idx)=>{
      const stage=S.el('div',{class:'stage'});
      const sec=S.el('section',{class:'concept','data-id':c.id},
        S.el('h2',{class:'ct'},S.el('span',{class:'n'},String(idx+1).padStart(2,'0')),c.title),
        stage,
        S.el('div',{class:'navbar'},
          idx>0?S.btn('← '+concepts[idx-1].title,()=>show(idx-1)):S.el('span'),
          idx<concepts.length-1?S.btn(concepts[idx+1].title+' →',()=>show(idx+1),'primary'):S.el('span')));
      sec._stage=stage; sec._concept=c; sec._built=false;
      return sec;
    });
    sections.forEach(s=>main.append(s));
    main.append(S.el('div',{class:'chapter-nav'},
      meta.prevHref?S.el('a',{class:'btn',href:meta.prevHref},'← '+(meta.prevTitle||'上一章')):S.el('span'),
      meta.indexHref?S.el('a',{class:'btn',href:meta.indexHref},'課程總覽'):S.el('span'),
      meta.nextHref?S.el('a',{class:'btn primary',href:meta.nextHref},(meta.nextTitle||'下一章')+' →'):S.el('span')));

    // right column: per-concept notes (rebuilt on show)
    function fillAside(c){
      aside.innerHTML='';
      if(c.desc&&c.desc.length) aside.append(S.el('div',{class:'card'},S.el('h3',null,'說明'),c.desc.map(p=>S.el('p',null,p))));
      if(c.glossary&&c.glossary.length) aside.append(S.el('div',{class:'card'},S.el('h3',null,'專有名詞'),
        S.el('div',{class:'glossary'},c.glossary.map(g=>S.el('div',{class:'g'},S.el('span',{class:'t'},g.term),S.el('span',{class:'d'},g.def))))));
      if(c.table) aside.append(S.el('div',{class:'card'},S.el('h3',null,c.table.caption||'對照表'),
        S.el('table',{class:'tbl'},
          S.el('thead',null,S.el('tr',null,c.table.head.map(h=>S.el('th',null,h)))),
          S.el('tbody',null,c.table.rows.map((r,ri)=>S.el('tr',{class:(c.table.hi||[]).includes(ri)?'hi':''},r.map(x=>S.el('td',null,x))))))));
      if(c.cases&&c.cases.length) aside.append(S.el('div',{class:'card'},S.el('h3',null,'日常情境'),
        c.cases.map(k=>S.el('div',{class:'case'},S.el('div',{class:'ct'},k.title),(Array.isArray(k.text)?k.text:[k.text]).map(t=>S.el('p',null,t))))));
      if(c.review&&c.review.length) aside.append(S.el('div',{class:'card review'},S.el('h3',null,'重點回顧'),
        S.el('ul',null,c.review.map(r=>S.el('li',null,r)))));
    }

    const app=S.el('div',{id:'app'},nav,main,aside);
    document.body.append(top,app);

    let cur=-1;
    function build(n){
      const s=sections[n];
      if(s._built) return;
      s._built=true;
      const ctx={caption:t=>{const c=s._stage.querySelector('.caption'); if(c) c.textContent=t;},
        stepper:steps=>S.stepper(s._stage,steps), el:S.el, svg:S.svg, svgEl:S.svgEl, btn:S.btn, sleep:S.sleep,
        cy:(container,els,style,layout)=>S.cy(container,els,style,layout), truthTable:S.truthTable, cssVar:S.cssVar, d3:window.d3};
      try{ s._concept.build(s._stage,ctx); }
      catch(err){ s._stage.append(S.el('pre',{style:'color:var(--bad);white-space:pre-wrap'},String(err&&err.stack||err))); console.error(err); }
    }
    function show(n){
      if(n<0||n>=sections.length) return;
      sections.forEach((s,i)=>s.classList.toggle('active',i===n));
      nav.querySelectorAll('.sub-a').forEach(a=>a.classList.toggle('active',a.dataset.id===concepts[n].id));
      cur=n; build(n); fillAside(concepts[n]);
      history.replaceState(null,'','#'+sections[n].dataset.id);
      window.scrollTo({top:0});
    }
    function rebuildActive(){ if(cur<0) return; const s=sections[cur]; s._stage.innerHTML=''; s._built=false; build(cur); }
    nav.querySelectorAll('.sub-a').forEach((a,i)=>a.addEventListener('click',e=>{e.preventDefault();show(i);nav.classList.remove('open');}));
    // rebuild the active concept when the theme flips so SVG/canvas colors update
    const tb=themeBtn; tb.addEventListener('click',()=>setTimeout(rebuildActive,0));
    document.addEventListener('keydown',e=>{
      if(e.target.closest&&e.target.closest('input,textarea,select')) return;
      if(e.key==='ArrowRight'&&e.altKey){show(cur+1);} else if(e.key==='ArrowLeft'&&e.altKey){show(cur-1);}
    });
    const h=location.hash.slice(1); const start=sections.findIndex(s=>s.dataset.id===h);
    show(start>=0?start:0);
    window.__shell={show,count:sections.length,ids:concepts.map(c=>c.id)};
  };
  window.Shell=S;
})();
