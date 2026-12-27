/* ===== שמירת מה שהזוג ממלא (אפליקציית הזוג) =====
   תקציב, משימות, ספקים, תשלומים, מוזמנים והושבה נשמרים בטלפון (compApp1) וגם בענן: cp/{קוד הזוג}.
   אותו קישור אישי בטלפון אחר מחזיר הכול, ושני בני הזוג רואים אותם נתונים.
   מי שיש לו את הקישור האישי יכול לפתוח את הנתונים, גם האולם ששלח אותו.
   keepB = {c: קוד הזוג, d: מה שהיה זהה בטלפון ובענן בפעם האחרונה}. לפיו יודעים מי שינה מה, ומחיקה לא חוזרת. */
(function(){
  const API=()=>{ try{ return LIVE&&parent.Cloud&&parent.Cloud.keep||null }catch(e){ return null } }, m3=(b,l,r)=>parent.Cloud._.m3(b,l,r), eq=(a,b)=>parent.Cloud._.eq(a,b);
  const cp=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x)), cid=()=>{ try{ return CS.cid()||'' }catch(e){ return '' } };
  let C='', un=null, base=null, seen=false, shut=false, last=null, remote, busy=false, again=false, tm=null, fails=0, since=0, need=false, extra={}, live=false, firstOk; 
  const first=new Promise(r=>firstOk=r);
  const LKEYS=['coupleMenuOk','coupleFinalN','seatSent'];

  /* ניקוי מה שמגיע מהרשת: בלי תווים שיכולים להפוך לקוד */
  const SWAP={'<':'‹','>':'›','"':'״','`':'׳'}, str=s=>s.slice(0,2000).replace(/[<>"`]/g,c=>SWAP[c]);
  function clean(v,n){ n=n||0; if(typeof v==='string') return str(v); if(typeof v==='number') return isFinite(v)?v:0; if(typeof v==='boolean'||v==null) return v; if(n>7||typeof v!=='object') return null;
    if(Array.isArray(v)) return v.slice(0,5000).map(x=>clean(x,n+1)); const o={}; Object.keys(v).slice(0,600).forEach(k=>{ if(/^[\w\u05D0-\u05EA -]{1,60}$/.test(k)&&k!=='__proto__') o[k]=clean(v[k],n+1) }); return o }
  const isO=x=>x&&typeof x==='object'&&!Array.isArray(x), num=x=>isFinite(+x)?+x:0, objs=a=>(Array.isArray(a)?a:[]).filter(isO), OBJ=['t','vcat','vclosed','vinfo','pay','inv','fin','k','alloc','prof','plan'];
  function parse(j){ if(!j) return null; let d; try{ d=clean(JSON.parse(j)) }catch(e){ return null } if(!isO(d)) return null; if(d.x) return d;
    OBJ.forEach(k=>{ if(k in d&&!isO(d[k])) delete d[k] }); ['guests','custom','own'].forEach(k=>{ if(k in d) d[k]=objs(d[k]).filter(x=>x.id!=null) });
    (d.guests||[]).forEach(g=>{ g.id=num(g.id); g.name=String(g.name||''); g.phone=String(g.phone||''); g.n=Math.max(1,num(g.n)); if(!Object.prototype.hasOwnProperty.call(GROUPS,g.group)) g.group='fr'; if(!STAT[g.status]) g.status='pending'; if(!MEALS[g.meal]) g.meal='reg'; g.table=g.table==null?null:num(g.table); if(g.table!=null&&!LAY.tables[g.table]) g.table=null });
    (d.custom||[]).forEach(t=>{ t.id=num(t.id); t.due=num(t.due); if(!CATS[t.c]) t.c='org'; if(!OW[t.owner]) t.owner='both' });
    Object.keys(d.vcat||{}).forEach(k=>d.vcat[k]=num(d.vcat[k])); Object.keys(d.vclosed||{}).forEach(k=>d.vclosed[k]=String(d.vclosed[k]));
    Object.keys(d.pay||{}).forEach(k=>{ const p=d.pay[k]; if(!isO(p)){ delete d.pay[k]; return } p.total=num(p.total); p.items=objs(p.items); p.items.forEach(x=>{ x.amt=num(x.amt); x.due=num(x.due) }) }); return d }

  /* מה שנשמר בענן. ברירות מחדל לא נכתבות, כדי שטלפון חדש וריק לא ידרוס כלום */
  function collect(){ const s=packState(), d={t:{}}, def={}; Start.fresh().forEach(t=>def[t.id]=t.done?1:0);
    Object.keys(extra).forEach(k=>d.t[k]=extra[k]); /* משימות שלא מוצגות בטלפון הזה */
    TASKS.forEach(t=>{ if(t.id>=100) return; delete d.t[t.id]; const o={}; if((t.done?1:0)!==(def[t.id]||0)) o.done=t.done?1:0; if(t.owner&&t.owner!=='both') o.owner=t.owner; if(Object.keys(o).length) d.t[t.id]=o });
    if(s.custom.length) d.custom=s.custom; if(GUESTS.length) d.guests=s.guests; if(OWNV.length) d.own=s.own;
    if(INV.style!=='night'||INV.fileName) d.inv=s.inv; if(FINAL.sent) d.fin=s.fin; if(remOn) d.rem=1;
    const vc={}; Object.keys(vcat).forEach(k=>{ if(vcat[k]) vc[k]=vcat[k] }); if(Object.keys(vc).length) d.vcat=vc;
    [['vclosed',vclosed],['vinfo',VINFO],['pay',PAY]].forEach(([k,o])=>{ if(Object.keys(o).length) d[k]=o });
    /* הרזרבה והסכומים של מה שנסגר מחושבים בכל טלפון, ולכן לא נשמרים */
    if(s.prof){ d.bud=BUDGET; d.prof=cp(s.prof); delete d.prof.cid; d.alloc={}; Object.keys(ALLOC).forEach(k=>{ if(k!=='other'&&!vclosed[k]) d.alloc[k]=ALLOC[k] }) } if(GIFT) d.gift=GIFT;
    const k={}; LKEYS.forEach(x=>{ const v=lsGet(x); if(v) k[x]=v }); if(Object.keys(k).length) d.k=k;
    d.plan={d:Offer.dateKey(EVENT),at:PLAN0}; return cp(d) }
  /* לכל תשלום מזהה קבוע, כדי שסימון "שולם" בשני טלפונים לא יכפיל אותו */
  function ids(){ Object.keys(PAY).forEach(k=>(PAY[k].items||[]).forEach((x,i)=>{ if(!x.id) x.id=k+i+'-'+(x.amt||0)+'-'+Date.now().toString(36)+Math.random().toString(36).slice(2,5) })) }

  /* שני מקורות שעוד לא סונכרנו: מה שבענן קובע, ומה שיש רק בטלפון נוסף. אותו מוזמן לא נרשם פעמיים */
  const same=(a,b)=>a.name.trim()===b.name.trim()&&String(a.phone).replace(/\D/g,'')===String(b.phone).replace(/\D/g,'');
  function join(L,R){ L=cp(L); const free=list=>{ let n=Date.now()%1e8+1e3; while(list.some(x=>x.id===n)) n++; return n };
    const G=R.guests||[], used=new Set(); (L.guests||[]).forEach(g=>{ const r=G.find(x=>!used.has(x.id)&&x.id===g.id&&same(x,g))||G.find(x=>!used.has(x.id)&&same(x,g)); if(r){ g.id=r.id; used.add(r.id); if(r.status==='pending'&&g.status!=='pending'){ r.status=g.status; r.n=g.n; r.table=g.table } } else if(G.some(x=>x.id===g.id)) g.id=free(G.concat(L.guests)) });
    const T=R.custom||[]; (L.custom||[]).forEach(t=>{ const r=T.find(x=>x.n===t.n); if(r) t.id=r.id; else if(T.some(x=>x.id===t.id)) t.id=free(T.concat(L.custom)) });
    ['pay','vcat','vinfo'].forEach(k=>{ if(L[k]) Object.keys(R.vclosed||{}).forEach(v=>{ delete L[k][v] }) }); /* ספק שנסגר בשני המקומות: הפרטים מהענן */
    return m3(undefined,R,L) }
  function merge(L,R){ let o; if(!R) o=cp(L); else { R=cp(R); o=base?m3(base,L,R):join(L,R) }
    if(R&&R.plan&&L.plan) o.plan=R.plan.d===L.plan.d&&R.plan.at<=L.plan.at?R.plan:L.plan; return cp(o) }

  function store(){ try{ localStorage.setItem('keepB',JSON.stringify({c:C,d:base,e:extra})) }catch(e){ try{ localStorage.removeItem('keepB') }catch(x){} } }
  /* החלת הנתונים בתוך האפליקציה הפתוחה, בלי טעינה מחדש */
  function apply(d){ d=cp(d); const p=d.prof&&Object.assign({},d.prof,{cid:cid()}); extra={};
    if(d.k) LKEYS.forEach(k=>{ if(d.k[k]&&/^\d{1,16}$/.test(d.k[k])) lsSet(k,String(d.k[k])) });
    if(d.plan&&d.plan.d===Offer.dateKey(EVENT)&&d.plan.at>0&&d.plan.at<PLAN0) planSet(d.plan.at);
    const fr=Start.fresh(); TASKS.splice(0,TASKS.length,...fr); [vcat,vclosed,VINFO,PAY,ALLOC].forEach(o=>Object.keys(o).forEach(k=>delete o[k])); GUESTS.length=0; OWNV.length=0; Object.assign(FINAL,{sent:0,when:0,people:0}); Object.assign(INV,{style:'night',fileName:''}); GIFT=0; remOn=false;
    const t={}; fr.forEach(x=>{ const y=(d.t||{})[x.id]||{}; t[x.id]={done:'done' in y?y.done:x.done?1:0,owner:y.owner&&OW[y.owner]?y.owner:'both'} }); Object.keys(d.t||{}).forEach(k=>{ if(!t[k]) t[k]=Object.assign({done:0,owner:'both'},d.t[k]) });
    readState({t,custom:d.custom,rem:d.rem,bud:d.bud,alloc:d.alloc,gift:d.gift,vcat:d.vcat,vclosed:d.vclosed,vinfo:d.vinfo,own:d.own,guests:d.guests,inv:d.inv,fin:d.fin,pay:d.pay,prof:p}); settle();
    Object.keys(d.t||{}).forEach(k=>{ if(!TASKS.some(x=>x.id===+k)) extra[k]=d.t[k] });
    if(selG!=null&&!GUESTS.some(g=>g.id===selG)) selG=null; ids(); writeState(); need=true; draw() }

  const typing=()=>{ const a=document.activeElement; return !!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) }, open=()=>$('sheet').classList.contains('on')||!!document.getElementById('stq'), idle=()=>!typing()&&!open();
  function draw(){ if(!need||!idle()||tab==='ai') return; need=false; if(tab==='rsvp') refreshTool(); else if(tab==='seating') refreshSeating(); else if(/^(budget|tasks|vendors)$/.test(tab)) refreshPlan(); else { const y=$('view').scrollTop; render(); $('view').scrollTop=y } }

  async function run(){ const A=API(); if(!A||!C||shut||!seen) return; if(busy){ again=true; return }
    /* לא מחליפים נתונים מתחת לידיים: מחכים שהחלונית תיסגר, עד 20 שניות. במסך מוסתר לא מחכים */
    if(!idle()&&document.visibilityState==='visible'){ if(!since) since=Date.now(); if(Date.now()-since<20000){ plan(700); return } } since=0;
    busy=true; again=false; const c=C; ids();
    try{ const L=collect(); let M=null;
      if(base&&eq(L,base)){ if(remote&&remote!==last){ M=parse(remote); if(M&&M.x){ shut=true; M=null } else if(M){ M=merge(L,M); last=remote } } }
      else { let out=null, got=null; await A.save(c,j=>{ got=parse(j); if(got&&got.x){ out=null; return } out=merge(L,got); if(got&&eq(out,got)) return null; return JSON.stringify(out) }).then(j=>{ if(j) last=j }); if(got&&got.x) shut=true; else M=out }
      if(c!==C){ busy=false; plan(100); return }
      if(M){ const L1=collect(), moved=!eq(L1,L), F=moved?cp(m3(L,L1,M)):M;
        if(!eq(F,L1)) apply(F); base=moved?M:collect(); store(); if(moved) again=true }
      fails=0; firstOk(true) }
    catch(e){ fails++; console.warn('keep',e&&(e.code||e.message)); plan(Math.min(300000,4000*Math.pow(2,fails-1))*(.8+Math.random()*.4)) }
    busy=false; if(again) plan(1500) }
  function plan(ms){ clearTimeout(tm); tm=setTimeout(run,ms) }

  function connect(){ const A=API(), c=cid(); if(!A||c===C) return; C=c; if(un){ un(); un=null } seen=false; shut=false; remote=undefined; last=null; base=null; extra={}; if(!c) return; const P=Start.raw(); if(P&&P.cid!==c){ P.cid=c; writeState() }
    try{ const b=JSON.parse(lsGet('keepB')||'null'); if(b&&b.c===c&&b.d&&lsGet('compApp1')){ base=b.d; extra=isO(b.e)?b.e:{} } }catch(e){}
    un=A.watch(c,j=>{ if(c!==C) return; seen=true; remote=j; if(j&&j===last) return; plan(base?60:0) }) }

  window.Keep={ first, on:()=>!!API(), seen:()=>seen,
    dirty(){ if(live&&API()){ store(); plan(1200) } },
    start(){ live=true; ids(); connect(); if(!API()) firstOk(false); setInterval(()=>{ connect(); draw() },1000);
      addEventListener('online',()=>{ fails=0; plan(500) }); document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden'&&seen) run() }) },
    _:{collect,merge:(L,R,b)=>{ const o=base; base=b; const x=merge(L,R); base=o; return x },parse} };
})();
