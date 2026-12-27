/* ערב הטעימות. הקובץ משותף למשרד ולאפליקציה של הזוג, ונטען לפני הקוד של הדף.
   הבחירות נשמרות במפה אחת: 'קטגוריה|מנה' -> זמן השינוי. מספר חיובי = נבחרה, שלילי = הוסרה.
   _ok = מתי שלחו לאולם, _re = מתי פתחו שוב לשינוי. השינוי המאוחר קובע, ולכן שני טלפונים של אותו זוג (או שני מחשבים במשרד) לא דורסים זה את זה */
window.Tasting=(function(){
  const DAY=864e5, at=(d,t)=>{ const a=String(d).split('-').map(Number), h=String(t).split(':').map(Number); return new Date(a[0],a[1]-1,a[2],h[0]||0,h[1]||0).getTime() };
  /* t = {d תאריך, f משעה, t עד שעה, o נפתח ידנית עד (זמן), s מצב} */
  function win(t){ const a=at(t.d,t.f||'19:00'), z=new Date(at(t.d,t.t||'23:30')); if(z.getTime()<=a) z.setDate(z.getDate()+1); return [a,z.getTime()] }
  function phase(t,now){ if(!t||!t.d) return 'none'; now=now||Date.now(); if((+t.o||0)>now) return 'open'; const w=win(t); return now<w[0]?(t.s==='done'?'closed':'wait'):now<w[1]?'open':'closed' }
  function merge(a,b){ const o=Object.assign({},a); let ch=false; Object.keys(b||{}).forEach(k=>{ const v=+b[k]||0; if(v&&Math.abs(v)>Math.abs(o[k]||0)){ o[k]=v; ch=true } }); return ch?o:a }
  const done=v=>{ const ok=+(v||{})._ok||0; return ok>0&&ok>(+v._re||0)&&!Object.keys(v).some(k=>k[0]!=='_'&&Math.abs(v[k])>ok) };
  const has=(v,id,n)=>(+(v||{})[id+'|'+n]||0)>0;
  const toList=v=>Object.keys(v||{}).sort().map(k=>[k,v[k]]);
  function fromList(L){ const o={}; (Array.isArray(L)?L:[]).forEach(x=>{ if(Array.isArray(x)&&typeof x[0]==='string'&&x[0].length<130&&x[0]!=='__proto__'&&isFinite(+x[1])&&+x[1]) o[x[0]]=+x[1] }); return o }
  /* תמונה: קוד של תמונה בענן, או קובץ לדוגמה שבא עם האתר */
  const isId=p=>/^[A-Za-z0-9]{20}$/.test(p||''), isFile=p=>/^img\/dish\/[\w-]+\.jpg$/.test(p||'');
  const mem={}; function pic(id){ const C=window.Cloud||(()=>{ try{ return parent.Cloud }catch(e){ return null } })(); if(!C||!C.pics) return Promise.resolve(''); return mem[id]||(mem[id]=C.pics.get(id).catch(()=>{ delete mem[id]; return '' })) }
  const img=(p,cls)=>isFile(p)?'<img class="'+(cls||'')+'" src="'+p+'" alt="" loading="lazy" onerror="this.remove()">':isId(p)?'<img class="'+(cls||'')+'" data-tpic="'+p+'" alt="">':'';
  function load(root){ (root||document).querySelectorAll('img[data-tpic]:not([src])').forEach(i=>{ pic(i.dataset.tpic).then(d=>{ if(d) i.src=d }) }) }
  return {win,phase,merge,done,has,toList,fromList,isId,isFile,pic,img,load,DAY} })();

/* ================= המשרד ================= */
if(!/companion/.test(location.pathname)) (function(){
  const T=Tasting, cl=s=>CoupleSync.clean(String(s)), tv=l=>l.ev.menu.tasting.tv||{};
  const st=l=>{ const t=l.ev.menu.tasting; return {d:t.date,f:t.from,t:t.to,o:t.open,s:t.state} };
  /* כמה מותר: מה שסוכם בהצעה, ועוד מנות שנוספו לאירוע אחריה */
  T.limits=l=>{ const S=xOffer(l); return Offer.MENU.map(m=>({id:m.id,name:m.name,one:m.one||m.name,plural:m.plural||m.name,items:m.items,
    n:Math.min(m.items.length,((S&&S.menu[m.id])||{}).n||m.base)+0, x:xList(l).filter(c=>c.x.k==='menu'&&c.x.pid===m.id).length})).map(m=>{ m.n=Math.min(m.items.length,m.n+m.x); return m }) };
  const picks=(l,m)=>m.items.filter(n=>T.has(tv(l),m.id,cl(n)));
  T.text=l=>T.limits(l).map(m=>{ const p=picks(l,m); return p.length?m.name+': '+p.join(', '):'' }).filter(Boolean).join('\n');
  const dish=n=>{ const a=(D.dishes||{})[n]||{}, b=(VENUE.dishes||{})[n]||{}; return {p:a.p||b.img||'',d:a.d!=null?a.d:b.d||'',own:!!a.p} };
  /* מה שהזוג מקבל. ההודעה כולה מוגבלת ל-16 אלף תווים, ולכן בתפריט ארוך מאוד מקצרים קודם את ההסברים ואחר כך מוותרים על תמונות */
  T.info=(l,used)=>{ const t=l.ev&&l.ev.menu.tasting; if(!t||t.state==='none'||!t.date) return null;
    const make=(dl,pics)=>({s:t.state,d:t.date,f:t.from||'19:00',t:t.to||'23:30',o:+t.open||0,m:T.limits(l).map(m=>[m.id,m.name,m.one,m.plural,m.n,m.items.map(n=>{ const x=dish(n); return [cl(n),cl(x.d).slice(0,dl),pics?x.p:''] })]),v:T.toList(tv(l))});
    const room=15000-(used||0); for(const [a,b] of [[140,1],[60,1],[0,1],[0,0]]){ const o=make(a,b); if(JSON.stringify(o).length<=room) return o } return null };

  /* הודעה מהאפליקציה: בחירות תוך כדי הערב, ושליחה סופית */
  T.receive=(l,b)=>{ if(!l.ev) return; const t=l.ev.menu.tasting; if(t.state==='none'||T.phase(st(l))==='wait') return; /* לפני השעה שהאולם קבע לא מתקבלות בחירות, גם אם השעון בטלפון הוזז */ const lim=T.limits(l), ok={}; lim.forEach(m=>m.items.forEach(n=>ok[m.id+'|'+cl(n)]=1)); const max=Date.now()+600000, inp=T.fromList((b.v||[]).slice(0,300)), v={};
    Object.keys(inp).forEach(k=>{ if((ok[k]||k==='_ok'||k==='_re')&&Math.abs(inp[k])<max) v[k]=inp[k] });
    const was=T.done(tv(l)), wasOk=tv(l)._ok, nv=T.merge(tv(l),v); if(nv===tv(l)) return; t.tv=nv; const is=T.done(nv), over=lim.some(m=>picks(l,m).length>m.n), m=l.ev.menu;
    if(is&&(!was||wasOk!==nv._ok)){ if(!over){ t.state='done'; m.approved={by:l.names,at:dk(new Date(nv._ok)),items:T.text(l),snap:menuSnap(l.ev),src:'taste'} } hist(l,'הזוג שלח את הבחירות מהטעימות'+(over?' (יותר מהמותר, לבדיקה)':'')); toast('✓ '+l.names+' סיימו לבחור בטעימות') }
    else if(!is&&was&&m.approved&&m.approved.src==='taste'){ m.approved=null; hist(l,'הזוג פתח שוב את הבחירות מהטעימות') }
    syncTasks(l) };

  T.when=t=>fds(t.date)+(t.from?' · '+t.from+' עד '+(t.to||''):'');
  T.card=l=>{ const e=l.ev, t=e.menu.tasting, ph=T.phase(st(l)), L=T.limits(l), n=L.reduce((s,m)=>s+picks(l,m).length,0), dn=T.done(tv(l)), S=xOffer(l), app=l.app==='prep';
    const tag=dn?['o','הבחירות התקבלו']:ph==='open'?['n','פתוח עכשיו']:ph==='wait'?['n','נקבע']:ph==='closed'?(n?['w','לא סיימו לבחור']:t.state==='done'?['o','התקיימו']:['w','נסגר בלי בחירות']):['w','לא נקבע'];
    return `<div class="card" style="margin-top:16px" id="tasteCard"><div class="sec-h" style="margin-top:0"><h2>ערב הטעימות</h2><span class="tag ${tag[0]}">${tag[1]}</span></div>
     <p class="lead2" style="margin:0 0 12px">${ph==='none'?'קובעים תאריך ושעה, והזוג רואה באפליקציה ספירה לאחור. באותו ערב נפתח אצלם התפריט עם התמונות, וכל קטגוריה נעצרת במה שמותר להם.':T.when(t)+(ph==='wait'?'. הבחירה נפתחת אצל הזוג לבד בשעה הזו.':ph==='open'&&!dn?'. הזוג בוחר עכשיו, והבחירות מופיעות כאן.':dn?'. הזוג סיים לבחור. הדף המוכן נמצא למטה, והתפריט נכנס גם לדף המטבח.':'')}${ph!=='none'&&!app?' <b>האפליקציה של הזוג עוד לא הופעלה, ולכן הם לא רואים את זה.</b>':''}</p>
     <div class="tlm">${L.map(m=>{ const p=picks(l,m), ov=p.length>m.n; return `<div class="${ov?'over':''}"><div class="tlh"><b>${esc(m.name)}</b><span>${ph==='none'||(!n&&ph==='wait')?'מותר '+m.n:p.length+' מתוך '+m.n}</span></div><small>${p.length?p.map(esc).join(', '):m.x?(m.x===1?'כולל תוספת אחת אחרי ההצעה':'כולל '+m.x+' תוספות אחרי ההצעה'):''}${ov?' <b>יותר מהמותר</b>':''}</small></div>` }).join('')}</div>
     ${S?'':'<p class="hint" style="margin:10px 0 0">אין הצעה שמורה באירוע הזה, ולכן הכמויות הן לפי החבילה הבסיסית.</p>'}
     <div class="acts"><button class="btn ${ph==='none'?'h-dark':'s'}" data-evedit="tast">${ph==='none'?'קביעת ערב טעימות':'שינוי מועד'}</button>${ph==='wait'||ph==='closed'?`<button class="btn s" data-tasteopen="1">${ph==='wait'?'פתיחה עכשיו':'פתיחה מחדש ל-4 שעות'}</button>`:''}${ph==='open'&&(+t.open||0)>Date.now()?'<button class="btn s" data-tasteopen="0">סגירת הפתיחה הידנית</button>':''}<button class="btn s" data-dishes>תמונות והסברים למנות</button></div></div>` };
  /* הדף המוכן: כל מה שהזוג בחר ושלח, בתיק שלו ובהדפסה */
  T.page=l=>{ if(!T.done(tv(l))) return ''; const e=l.ev, m=e.menu, g=gN(l), al=m.alg, dt=new Date(tv(l)._ok), L=T.limits(l);
    return `<div class="prod tpage" id="tastePage"><div class="ph"><small>התפריט שנבחר · ערב הטעימות${m.tasting.date?' '+fds(m.tasting.date):''}</small><h1>${e.type==='חתונה'?'חתונת ':''}${esc(l.names)}</h1><p>${fdl(l.date)} · ${esc(e.hall)} · ${g.final||g.commit} אורחים${g.final?'':' (לפי ההתחייבות)'}</p></div>
     ${menuOk(l)?'':'<div class="warnb noprint">'+(m.approved?'פרט בתיק השתנה מאז שהתפריט אושר. צריך לאשר אותו מחדש.':'התפריט הזה עוד לא מאושר.')+' <button class="link" data-evedit="mapp">אישור</button></div>'}
     ${L.map(c=>{ const p=picks(l,c); return `<h3>${esc(c.name)} <span class="tpc">${p.length} מתוך ${c.n}</span></h3>${p.length?`<div class="tpg2">${p.map(n=>{ const x=dish(n), im=T.img(x.p); return `<div class="tpd">${im?`<span class="tpi">${im}</span>`:''}<span><b>${esc(n)}</b>${x.d?`<small>${esc(x.d)}</small>`:''}</span></div>` }).join('')}</div>`:'<p class="tpn">לא נבחרו מנות</p>'}` }).join('')}
     <h3>עוד על התפריט</h3><div class="kv"><div><span>בר</span><b>${esc(m.bar)||'לא הוזן'}</b></div>${m.special.map(x=>`<div><span>${esc(x.n)}</span><b>${+x.c||0} מנות</b></div>`).join('')}<div><span>אלרגיות</span><b>${al.state==='unchecked'?'טרם נבדק':al.state==='none'?'לא דווחו':esc(al.text)||'יש אלרגיות'}</b></div></div>
     <p class="tpn">הזוג שלח את הבחירות באפליקציה ב-${dt.toLocaleDateString('he-IL')} בשעה ${dt.toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'})}.</p>
     <div class="acts noprint"><button class="btn h-dark" data-tasteprint>הדפסה או שמירה כ-PDF</button></div></div>` };
  T.pageCard=l=>T.done(tv(l))?`<div class="card"><div class="sec-h" style="margin-top:0"><h2>התפריט שנבחר</h2><span class="tag ${menuOk(l)?'o':'w'}">${menuOk(l)?'מאושר':'לאישור'}</span></div><p class="lead2" style="margin:0 0 12px">הזוג סיים לבחור בטעימות. כל המנות מרוכזות בדף אחד.</p><div class="acts"><button class="btn" data-tastepage>פתיחת הדף</button></div></div>`:'';
  /* הדף מועתק לאזור ההדפסה אחרי שהתמונות נטענו */
  const print1=()=>{ const s=document.getElementById('tastePage'); if(!s) return; let o=document.getElementById('kpo'); if(!o){ o=document.createElement('div'); o.id='kpo'; document.body.appendChild(o) } o.innerHTML=s.outerHTML.replace('id="tastePage"',''); document.body.classList.add('kp'); const done=()=>{ document.body.classList.remove('kp'); o.innerHTML=''; window.removeEventListener('afterprint',done) }; window.addEventListener('afterprint',done); Promise.all([...o.querySelectorAll('img')].map(i=>{ i.loading='eager'; return i.decode().catch(()=>{}) })).then(()=>window.print()) };
  T.edit=l=>{ const e=l.ev, t=e.menu.tasting, hm=/^([01]\d|2[0-3]):[0-5]\d$/;
    ask('ערב הטעימות',[{l:'מצב',t:'select',o:['לא נקבעה','נקבעה','התקיימה'],v:t.state==='done'?'התקיימה':'נקבעה'},{l:'תאריך',t:'date',v:t.date||'',req:1},{l:'הבחירה נפתחת בשעה',t:'time',v:t.from||'19:00',req:1},{l:'הבחירה נסגרת בשעה',t:'time',v:t.to||'23:30',req:1}],a=>{
      if(a[0]==='לא נקבעה') Object.assign(t,{state:'none',date:null,open:0}); else Object.assign(t,{state:a[0]==='התקיימה'?'done':'booked',date:a[1],from:a[2],to:a[3],open:0});
      /* מועד חדש שעוד לא הגיע: הערב נקבע מחדש, והזוג יכול לשנות את מה שכבר שלח */
      if(t.date&&T.win(st(l))[0]>Date.now()){ t.state='booked'; if(T.done(tv(l))){ t.tv=T.merge(tv(l),{_re:Math.max(Date.now(),...Object.values(tv(l)).map(x=>Math.abs(x)+1))}); const m=l.ev.menu; if(m.approved&&m.approved.src==='taste') m.approved=null } }
      hist(l,a[0]==='לא נקבעה'?'ערב הטעימות בוטל':'ערב טעימות: '+T.when(t)); syncTasks(l); save(); render(); toast(a[0]==='לא נקבעה'?'ערב הטעימות בוטל':'✓ נשמר. הזוג יראה את זה באפליקציה') },
      {note:'שעת סגירה שמוקדמת משעת הפתיחה נחשבת למחרת.',check:a=>a[0]==='לא נקבעה'?null:!hm.test(a[2])?[2,'שעה לא תקינה']:!hm.test(a[3])?[3,'שעה לא תקינה']:a[2]===a[3]?[3,'צריך להיות אחרי הפתיחה']:l.date&&a[1]>=l.date?[1,'הטעימות צריכות להיות לפני האירוע']:null}) };

  /* תמונה והסבר לכל מנה. נשמר לכל האירועים של האולם */
  const canPic=()=>!!(window.Cloud&&Cloud.pics);
  const row=(m,i)=>{ const n=m.items[i], x=dish(n); return `<div class="dsh" data-dish="${esc(n)}"><div class="dpv">${T.img(x.p)||'<span>אין תמונה</span>'}</div><div class="tx"><b>${esc(n)}</b><input maxlength="140" value="${esc(x.d)}" placeholder="מה יש במנה, ומה חשוב לדעת" aria-label="הסבר על ${esc(n)}"><small class="ferr"></small></div>${canPic()?`<label class="btn s">${x.own?'החלפה':'תמונה'}<input type="file" accept="image/*" aria-label="תמונה של ${esc(n)}"></label>`:''}</div>` };
  T.dishes=()=>{ sheet(`<h3>תמונות והסברים למנות</h3><p class="lead2">זה מה שכל הזוגות רואים בערב הטעימות, במקום לשאול את המלצר. כל שינוי נשמר לבד.${canPic()?'':' העלאת תמונות אפשרית רק כשמחוברים לחשבון האולם.'}</p>${Offer.MENU.map(m=>`<div class="xg"><b>${esc(m.name)}</b></div>${m.items.map((n,i)=>row(m,i)).join('')}`).join('')}<div class="acts"><button class="btn" data-close>סיום</button></div>`); T.load($('box')) };
  const setDish=(n,o)=>{ D.dishes=D.dishes||{}; D.dishes[n]=Object.assign({},D.dishes[n],o); save() };
  async function shrink(f){ const b=await createImageBitmap(f); let w=900, q=.8; for(let i=0;i<7;i++){ const k=Math.min(1,w/Math.max(b.width,b.height)), c=document.createElement('canvas'); c.width=Math.round(b.width*k); c.height=Math.round(b.height*k); const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); x.drawImage(b,0,0,c.width,c.height); const o=c.toDataURL('image/jpeg',q); if(o.length<170000) return o; if(q>.6) q-=.1; else w=Math.round(w*.75) } throw new Error('big') }
  document.addEventListener('change',async e=>{ const r=e.target.closest&&e.target.closest('[data-dish]'); if(!r) return; const n=r.dataset.dish, er=r.querySelector('.ferr');
    if(e.target.type!=='file'){ setDish(n,{d:e.target.value.trim().slice(0,140)}); return }
    const f=e.target.files[0]; if(!f) return; er.textContent='מעלה…'; let d; try{ d=await shrink(f) }catch(x){ er.textContent='לא הצלחנו לקרוא את התמונה. נסו קובץ JPG או PNG.'; e.target.value=''; return }
    try{ const id=await Cloud.pics.save(d); setDish(n,{p:id}); r.querySelector('.dpv').innerHTML='<img src="'+d+'" alt="">'; er.textContent='' }catch(x){ er.textContent='ההעלאה לא הצליחה. בדקו את האינטרנט ונסו שוב.' } e.target.value='' });
  document.addEventListener('click',e=>{ const c=e.target.closest&&e.target.closest('[data-dishes],[data-tasteopen],[data-tastepage],[data-tasteprint]'); if(!c) return; if(c.hasAttribute('data-tasteprint')) return print1(); if(c.hasAttribute('data-tastepage')){ evTab='mn'; render(); const s=document.getElementById('tastePage'); if(s) s.scrollIntoView({block:'start'}); return } if(c.hasAttribute('data-dishes')) return T.dishes();
    const l=lead(coupleId); if(!l||!l.ev) return; l.ev.menu.tasting.open=c.dataset.tasteopen==='1'?Date.now()+4*3600e3:0; hist(l,c.dataset.tasteopen==='1'?'הבחירה בטעימות נפתחה ידנית':'הפתיחה הידנית של הטעימות נסגרה'); save(); render(); toast(c.dataset.tasteopen==='1'?'✓ הבחירה פתוחה עכשיו אצל הזוג':'נסגר') });
  /* הכרטיס מתעדכן כשהערב נפתח או נסגר, גם בלי שינוי בנתונים */
  let last=''; setInterval(()=>{ try{ if(view!=='couple'||evTab!=='mn') return; const l=lead(coupleId), k=l&&l.ev?l.id+T.phase(st(l)):''; if(last&&k!==last&&k.indexOf(String(l.id))===0) bgRender(); last=k }catch(x){} },15000);
  const s=document.createElement('style'); s.textContent='.tpage{margin-top:16px}.tpc{color:var(--muted);font-weight:400;font-size:.82rem;margin-inline-start:6px}.tpg2{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px 18px;padding:8px 0}.tpd{display:flex;gap:12px;align-items:center;break-inside:avoid}.tpd b{display:block;font-weight:500}.tpd small{display:block;color:var(--muted);line-height:1.4}.tpi{width:72px;height:54px;border-radius:8px;overflow:hidden;flex:none;background:var(--line)}.tpi img{width:100%;height:100%;object-fit:cover;display:block}.tpn{color:var(--muted);font-size:.86rem;margin:10px 0 0}@media print{#kpo .noprint{display:none!important}.tpi{-webkit-print-color-adjust:exact;print-color-adjust:exact}}.tlm{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}.tlm>div{border:1px solid var(--line);border-radius:10px;padding:12px 14px}.tlm .over{border-color:#9A3B2C}.tlh{display:flex;justify-content:space-between;gap:8px;align-items:baseline}.tlh b{font-weight:500}.tlh span{color:var(--muted);font-size:.85rem;white-space:nowrap}.tlm small{display:block;color:var(--muted);margin-top:4px;line-height:1.5}.dsh{display:flex;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}.dsh .tx{flex:1;min-width:0}.dsh .tx b{display:block;font-weight:500;margin-bottom:4px}.dsh .tx input{width:100%;box-sizing:border-box;font:inherit;font-size:.9rem;padding:8px 10px;border:1px solid var(--line);border-radius:6px;background:var(--paper,#fff);color:inherit}.dpv{width:84px;height:63px;border-radius:8px;overflow:hidden;background:var(--sand,#eee);display:grid;place-items:center;flex:none;font-size:.72rem;color:var(--muted)}.dpv img{width:100%;height:100%;object-fit:cover}.dsh label.btn{position:relative;flex:none;cursor:pointer}.dsh label.btn input{position:absolute;inset:0;opacity:0;width:100%;cursor:pointer}.dsh label.btn:focus-within{outline:2px solid var(--accent);outline-offset:2px}'; document.head.appendChild(s);
})();

/* ================= האפליקציה של הזוג ================= */
else (function(){
  const T=Tasting; let demo=null;
  /* בהדגמה (בלי אולם אמיתי) הטעימות נבנות מתפריט הדוגמה, ושום דבר לא נשלח */
  function demoT(){ if(demo) return demo; const d=new Date(Date.now()+12*T.DAY), S=Offer.state(), V=(Offer.V||{}).dishes||{}; return demo={s:'booked',d:Offer.dateKey(d),f:'19:00',t:'23:30',o:0,demo:1,m:Offer.MENU.map(m=>[m.id,m.name,m.one||m.name,m.plural||m.name,Math.min(m.items.length,((S.menu||{})[m.id]||{}).n||m.base),m.items.map(n=>[n,(V[n]||{}).d||'',(V[n]||{}).img||''])]),v:[]} }
  const tst=()=>{ const t=(VI()||{}).tst; if(t&&t.d&&Array.isArray(t.m)) return t; return LIVE?null:demoT() };
  const KEY=()=>{ const t=tst(); return t&&t.demo?'tasteDemo':'tasteV' };
  const cur=()=>{ let v={}; try{ v=JSON.parse(lsGet(KEY())||'{}')||{} }catch(e){} const t=tst(); return T.merge(v,T.fromList(t&&t.v)) };
  const cats=()=>tst().m.filter(Array.isArray).map(r=>({id:String(r[0]),name:String(r[1]),one:String(r[2]),plural:String(r[3]),n:+r[4]||0,items:(r[5]||[]).filter(Array.isArray).map(x=>({n:String(x[0]),d:String(x[1]||''),p:String(x[2]||'')}))}));
  const got=(c,v)=>c.items.filter(x=>T.has(v,c.id,x.n)), one=(c,n)=>n===1?c.one:c.plural;
  let sT=null, sent=0, sig='';
  function put(o){ const v=T.merge(cur(),o); lsSet(KEY(),JSON.stringify(v)); if(tst().demo) return; lsSet('tasteDirty','1'); clearTimeout(sT); sT=setTimeout(send,o._ok||o._re?50:2500) }
  /* מה שלא יצא (אין רשת) נשאר מסומן, ונשלח שוב לבד */
  async function send(){ if(lsGet('tasteDirty')!=='1'||tst()&&tst().demo) return; if(sent) { clearTimeout(sT); sT=setTimeout(send,1000); return } sent=1; const j=JSON.stringify(T.toList(cur())); const ok=await sendEvt({evt:'taste',v:JSON.parse(j)}); sent=0; if(ok&&JSON.stringify(T.toList(cur()))===j) lsSet('tasteDirty','0'); if(tab==='taste') paint() }
  /* האולם מחזיר את הבחירות שקיבל. אם משהו משלנו חסר שם, שולחים שוב, בהפרשים שהולכים וגדלים */
  let healK='', healN=0, healAt=0;
  function heal(){ const t=tst(); if(!t||t.demo||lsGet('tasteDirty')==='1'||T.phase(t)==='wait') return; const h=T.fromList(t.v), v=cur(), C=cats(), miss=Object.keys(v).filter(k=>(k[0]==='_'||C.some(c=>c.items.some(x=>c.id+'|'+x.n===k)))&&Math.abs(v[k])>Math.abs(h[k]||0)); if(!miss.length){ healK=''; return }
    const k=JSON.stringify(miss.map(x=>v[x])); if(k!==healK){ healK=k; healN=0; healAt=Date.now()+60000; return } if(Date.now()<healAt||healN>7) return; healN++; healAt=Date.now()+60000*Math.pow(2,healN); lsSet('tasteDirty','1'); send() }
  setInterval(()=>{ if(lsGet('tasteDirty')==='1') send(); else heal() },20000);
  /* זמן חדש תמיד מאוחר ממה שכבר רשום, גם כשהשעון של הטלפון השני מקדים */
  const stamp=()=>Math.max(Date.now(),...Object.values(cur()).map(x=>Math.abs(x)+1));
  const recd=()=>{ const t=tst(), a=T.fromList(t.v)._ok||0; return a&&a>=(cur()._ok||0) };

  const pad=n=>String(n).padStart(2,'0'), hd=t=>new Date(T.win(t)[0]).toLocaleDateString('he-IL',{weekday:'long',day:'numeric',month:'long'});
  const cdHtml=()=>'<div class="tcd" role="timer" aria-label="ספירה לאחור לערב הטעימות"><div><b data-cd="d">0</b><small>ימים</small></div><div><b data-cd="h">0</b><small>שעות</small></div><div><b data-cd="m">0</b><small>דקות</small></div><div><b data-cd="s">0</b><small>שניות</small></div></div>';
  function tick(){ const t=tst(); if(!t) return; const x=Math.max(0,T.win(t)[0]-Date.now()), v={d:Math.floor(x/T.DAY),h:pad(Math.floor(x/36e5)%24),m:pad(Math.floor(x/6e4)%60),s:pad(Math.floor(x/1e3)%60)}; document.querySelectorAll('[data-cd]').forEach(b=>{ const s=String(v[b.dataset.cd]); if(b.textContent!==s) b.textContent=s }) }
  const left=()=>{ const v=cur(); return cats().map(c=>[c,c.n-got(c,v).length]).filter(x=>x[1]!==0) };

  /* שבוע לפני הטעימות ובזמן הערב הכרטיס עולה לראש המסך */
  T.home=top=>{ const t=tst(); if(!t) return ''; const ph=T.phase(t), dn=T.done(cur()); if(!!top!==(ph==='open'||T.win(t)[0]-Date.now()<7*T.DAY)) return '';
    if(ph==='wait') return `<div class="sec"><button class="tcard" data-go="taste"><span class="tct"><b>ערב הטעימות שלכם</b><small>${esc(hd(t))} בשעה ${esc(t.f)}</small></span>${cdHtml()}</button></div>`;
    if(ph==='open'&&!dn) return `<div class="sec"><button class="tcard tcnow" data-go="taste"><span class="tct"><b>הטעימות נפתחו</b><small>${esc(hd(t))}, ${esc(t.f)} עד ${esc(t.t)}. בוחרים את המנות עם תמונות, והכול נשלח לאולם</small></span><span class="tgo">לבחירת המנות</span></button></div>`; return '' };
  /* בתוך "מה האולם צריך מכם": כשיש ערב טעימות, התפריט נבחר שם ולא באישור כללי */
  T.ask=()=>{ const t=tst(); if(!t||t.demo) return ''; const ph=T.phase(t), dn=T.done(cur()); if(!dn&&ph==='closed') return ''; return `<div class="todo"><div><b>בחירת התפריט</b><small>${dn?(recd()?'נקלט אצל האולם ✓':'נשלח. ממתינים שהאולם יקלוט'):ph==='open'?'פתוח עכשיו לבחירה':'נבחר בערב הטעימות, '+esc(hd(t))}</small></div><button class="btn" data-go="taste">${dn?'צפייה':ph==='open'?'לבחירה':'פרטים'}</button></div>` };

  function menuList(v){ return `<div class="bud">${cats().map(c=>{ const g=got(c,v); return `<div class="tsrow"><b>${esc(c.name)}</b><span>${g.length?g.map(x=>esc(x.n)).join(' · '):'לא נבחר'}</span></div>` }).join('')}</div>` }
  function card(c,x){ const im=T.img(x.p); return `<div class="tsd${im?'':' np'}" data-tk="${esc(c.id+'|'+x.n)}"><button class="tsp" data-tdish aria-pressed="false">${im?`<span class="tsi">${im}</span>`:''}<span class="tsn"><b>${esc(x.n)}</b>${x.d?`<small>${esc(x.d)}</small>`:''}</span><span class="tsck" aria-hidden="true">✓</span></button>${im?`<button class="tszm" data-tzoom aria-label="הגדלת התמונה של ${esc(x.n)}"><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></svg></button>`:''}</div>` }
  T.view=()=>{ const t=tst(); if(!t) return `<div class="pg">${BACK}<div class="card">האולם עוד לא קבע ערב טעימות.</div></div>`; const ph=T.phase(t), v=cur(), dn=T.done(v), C=cats(), file=C.some(c=>c.items.some(x=>T.isFile(x.p)));
    const head=(h,s)=>`<div class="tshd"><p class="eyebrow">ערב הטעימות</p><h1>${h}</h1><p>${s}</p></div>`, dm=t.demo?`<div class="demopill">תצוגה לדוגמה. אצל זוג אמיתי הבחירות נשלחות לאולם.</div>${ph==='wait'?'<button class="sbtn s" data-tdemo>הדגמה: פתיחת הערב עכשיו</button>':''}`:'';
    if(ph==='wait') return `<div class="pg">${BACK}${head('עוד מעט טועמים',esc(hd(t))+' בשעה '+esc(t.f))}<div class="tcard tcbig">${cdHtml()}</div>
      <div class="sec"><div class="sec-h"><h2>מה תבחרו בערב</h2><small>לפי ההצעה שלכם</small></div><div class="bud">${C.map(c=>`<div class="tsrow"><b>${esc(c.name)}</b><span>${c.n} ${esc(one(c,c.n))}</span></div>`).join('')}</div><p class="vnote">התפריט עם התמונות נפתח כאן לבד בתחילת הערב. מי שמחובר עם אותו קוד רואה את אותן בחירות, אז אפשר לבחור יחד משני טלפונים.</p></div>${dm}</div>`;
    if(dn||ph==='closed'){ const L=left().filter(x=>x[1]>0); return `<div class="pg">${BACK}${head(dn?'התפריט שלכם מוכן':'הבחירה נסגרה',dn?(t.demo?'כך זה נראה אחרי השליחה':recd()?'התקבל אצל האולם ✓':'נשלח. ממתינים שהאולם יקלוט'):'לא שלחתם את הבחירות עד הסוף. כתבו לאולם, והם יפתחו לכם שוב.')}
      <div class="sec">${menuList(v)}</div>${dn&&L.length?`<p class="vnote">נשארו לכם לבחור: ${L.map(x=>x[1]+' '+esc(one(x[0],x[1]))).join(', ')}.</p>`:''}
      ${ph==='open'?'<button class="sbtn s" data-tre>שינוי הבחירות</button>':'<button class="sbtn s" data-go="hall">כתיבת הודעה לאולם</button>'}${dm}</div>` }
    return `<div class="pg tpg">${BACK}${head('בוחרים את התפריט','נוגעים במנה כדי לבחור. הזכוכית המגדלת מציגה את התמונה בגדול.')}
      <div class="tnav" role="navigation" aria-label="קטגוריות">${C.map(c=>`<button data-tcat="${esc(c.id)}"><b>${esc(c.name)}</b><small data-tc="${esc(c.id)}"></small></button>`).join('')}</div>
      ${C.map(c=>`<section class="tsec" id="tc_${esc(c.id)}"><div class="sec-h"><h2>${esc(c.name)}</h2><small data-tl="${esc(c.id)}" aria-live="polite"></small></div><div class="tsgrid">${c.items.map(x=>card(c,x)).join('')}</div></section>`).join('')}
      ${file?'<p class="vnote">התמונות להמחשה. ההגשה באולם יכולה להיראות אחרת.</p>':''}${dm}
      <div class="tend"><small id="tleft"></small><button class="sbtn" data-tsend>סיימנו, שליחה לאולם</button></div></div>` };
  /* עדכון הסימונים בלי לצייר מחדש, כדי שהתמונות והגלילה לא יקפצו */
  function paint(){ const t=tst(); if(!t||tab!=='taste'||!document.querySelector('.tpg')) return; const v=cur();
    document.querySelectorAll('[data-tk]').forEach(e=>{ const on=(v[e.dataset.tk]||0)>0; e.classList.toggle('on',on); e.querySelector('[data-tdish]').setAttribute('aria-pressed',String(on)) });
    cats().forEach(c=>{ const n=got(c,v).length; document.querySelectorAll('[data-tc]').forEach(e=>{ if(e.dataset.tc===c.id){ e.textContent=n+'/'+c.n; e.parentNode.classList.toggle('tsfull',n===c.n); e.parentNode.classList.toggle('tsover',n>c.n) } });
      document.querySelectorAll('[data-tl]').forEach(e=>{ if(e.dataset.tl===c.id) e.textContent=n>c.n?'בחרתם '+(n-c.n)+' יותר מהמותר':n===c.n?'בחרתם את כל ה-'+c.n+' ✓':n?'נשארו '+(c.n-n)+' מתוך '+c.n:'מותר לבחור '+c.n }) });
    const L=left(), few=L.length<3||L.some(x=>x[1]<0); $('tleft').textContent=L.length&&!few?'נשארו עוד '+L.reduce((s,x)=>s+x[1],0)+' מנות לבחור':L.length?'נשאר: '+L.map(x=>x[1]>0?x[1]+' '+one(x[0],x[1]):'להוריד '+(-x[1])+' מ'+x[0].name).join(', '):'בחרתם הכול' }
  const again=()=>{ const y=$('view').scrollTop; render(); $('view').scrollTop=y };
  T.after=()=>{ sig=sg(); tick(); if(tab==='taste'){ T.load($('view')); paint() } };

  const byKey=k=>{ for(const c of cats()) for(const x of c.items) if(c.id+'|'+x.n===k) return [c,x]; return null };
  function toggle(k,sw){ if(T.phase(tst())!=='open'){ again(); return } const f=byKey(k); if(!f) return; const [c,x]=f, v=cur(), on=T.has(v,c.id,x.n), g=got(c,v);
    if(!on&&!sw&&g.length>=c.n){ openSheet(`<h3>בחרתם כבר ${c.n===1?esc(c.one)+' אחת':c.n+' '+esc(c.plural)}</h3><p class="lead">זו הכמות שבהצעה שלכם. במקום מה להכניס את ${esc(x.n)}?</p>${g.map(y=>`<button class="sbtn s" data-tswap="${esc(c.id+'|'+y.n)}" data-tin="${esc(k)}">במקום ${esc(y.n)}</button>`).join('')}<button class="sbtn" data-tmore="${esc(k)}">לבקש מהאולם גם את זה</button><button class="sbtn s" data-close>ביטול</button>`); return }
    const a=stamp(), o={[k]:on?-a:a}; if(sw) o[sw]=-a; put(o); paint() }
  document.addEventListener('click',e=>{ const q=s=>e.target.closest(s); let b;
    if((b=q('[data-tzoom]'))){ const f=byKey(b.closest('[data-tk]').dataset.tk); if(f){ openSheet(`<div class="tbig">${T.img(f[1].p)}</div><h3>${esc(f[1].n)}</h3>${f[1].d?`<p class="lead">${esc(f[1].d)}</p>`:''}<button class="sbtn" data-tz="${esc(f[0].id+'|'+f[1].n)}">${T.has(cur(),f[0].id,f[1].n)?'הסרת הבחירה':'בחירת המנה'}</button><button class="sbtn s" data-close>סגירה</button>`); T.load($('sbox')) } return }
    if((b=q('[data-tz]'))){ const k=b.dataset.tz; closeSheet(); setTimeout(()=>toggle(k),220); return }
    if((b=q('[data-tdish]'))){ toggle(b.closest('[data-tk]').dataset.tk); return }
    if((b=q('[data-tswap]'))){ toggle(b.dataset.tin,b.dataset.tswap); closeSheet(); return }
    if((b=q('[data-tmore]'))){ const f=byKey(b.dataset.tmore); closeSheet(); if(tst().demo){ toast('אצל זוג אמיתי הבקשה נשלחת לאולם'); return } const L=myMsgs(); L.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),t:'מהטעימות: נשמח להוסיף עוד '+f[0].one+', '+f[1].n+'. אפשר, וכמה זה עולה?',at:Date.now(),f:1}); lsSet('myMsgs',JSON.stringify(L.slice(-60))); msgPush(); toast('הבקשה נשלחה לאולם'); return }
    if((b=q('[data-tcat]'))){ const s=$('tc_'+b.dataset.tcat); if(s) s.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'}); return }
    if(q('[data-tsend]')){ const L=left(), ov=L.filter(x=>x[1]<0); if(ov.length){ toast('בחרתם יותר מהמותר ב'+ov[0][0].name); return }
      openSheet(`<h3>לשלוח את התפריט לאולם?</h3>${menuList(cur())}${L.length?`<p class="lead">עוד אפשר לבחור: ${L.map(x=>x[1]+' '+esc(one(x[0],x[1]))).join(', ')}.</p>`:''}<button class="sbtn" data-tok>זה התפריט שלנו, לשלוח</button><button class="sbtn s" data-close>חזרה לבחירה</button>`); return }
    if(q('[data-tok]')){ if(T.phase(tst())==='open') put({_ok:stamp()}); closeSheet(); render(); return }
    if(q('[data-tre]')){ put({_re:stamp()}); render(); return }
    if(q('[data-tdemo]')){ demo.o=Date.now()+4*36e5; render(); return } });
  /* כל שנייה: הספירה לאחור, פתיחה וסגירה בזמן, ובחירות שהגיעו מהטלפון השני */
  const sg=()=>{ const t=tst(); return t?JSON.stringify([T.phase(t),t.d,t.f,t.t,t.m,T.done(cur()),recd()]):'' };
  setInterval(()=>{ if(typeof VI==='undefined') return; tick(); const s=sg(); if(s!==sig){ sig=s; const a=document.activeElement, busy=a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName); if(tab==='taste') again(); else if(tab==='home'&&!busy) again() } else paint() },1000);
  const c=document.createElement('style'); c.textContent=`
.tcard{display:block;width:100%;border:0;border-radius:24px;padding:20px;text-align:right;font-family:inherit;color:#fff;background:radial-gradient(120% 90% at 50% 0%,var(--night2),var(--night) 60%);box-shadow:var(--shadow-lg);cursor:pointer}.tcard.tcbig{cursor:default;margin-top:16px;box-sizing:border-box}
.tcard .tct b{display:block;font:500 1.15rem var(--sans)}.tcard .tct small{display:block;opacity:.85;margin-top:3px;font-size:.88rem}.tcard .tgo{display:block;margin-top:14px;background:#fff;color:var(--night);border-radius:999px;padding:12px;text-align:center;font-weight:500}
.tcd{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:14px;text-align:center}.tcbig .tcd{margin-top:0}.tcd div{background:rgba(255,255,255,.1);border-radius:14px;padding:10px 4px}.tcd b{display:block;font:400 1.7rem/1.1 var(--sans);font-variant-numeric:tabular-nums}.tcd small{font-size:.74rem;opacity:.85}
.tshd h1{margin:2px 0 6px}.tshd p:last-child{margin:0;color:var(--muted)}
.tsrow{padding:12px 0}.tsrow+.tsrow{border-top:1px solid var(--line)}.tsrow b{display:block;font-weight:500}.tsrow span{color:var(--muted);font-size:.92rem;line-height:1.5}
.tnav{position:sticky;top:-20px;z-index:5;display:flex;gap:6px;overflow-x:auto;padding:10px 0;margin:12px 0 0;background:var(--cream,#fff);scrollbar-width:none}.tnav button{flex:1 0 auto;min-width:58px;border:1px solid var(--line);background:var(--paper);border-radius:14px;padding:8px 6px;font-family:inherit;color:inherit;cursor:pointer;text-align:center}.tnav b{display:block;font-weight:500;font-size:.8rem}.tnav small{font-size:.74rem;color:var(--muted);white-space:nowrap}.tnav .tsfull{border-color:#2f7a52}.tnav .tsfull small{color:#2f7a52}.tnav .tsover{border-color:#a2503d}
.tsec{scroll-margin-top:56px;margin-top:18px}.tsgrid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.tsd{position:relative;border-radius:18px;background:var(--paper);box-shadow:var(--shadow-sm);overflow:hidden;border:2px solid transparent;transition:border-color .2s}.tsd.on{border-color:#2f7a52}
.tsp{display:flex;flex-direction:column;width:100%;height:100%;border:0;background:none;padding:0;text-align:right;font-family:inherit;color:inherit;cursor:pointer}.tsi{display:block;width:100%;aspect-ratio:4/3;background:var(--line);overflow:hidden}.tsi img{width:100%;height:100%;object-fit:cover;display:block}
.tsn{padding:10px 12px 12px}.np .tsn{padding:16px 44px 16px 12px}.tsn b{display:block;font-weight:500;font-size:.96rem;line-height:1.3}.tsn small{display:block;color:var(--muted);font-size:.8rem;line-height:1.4;margin-top:3px}
.tsck{position:absolute;top:10px;right:10px;width:28px;height:28px;border-radius:50%;background:#fff;border:1.5px solid rgba(0,0,0,.25);color:transparent;display:grid;place-items:center;font-size:.9rem;box-sizing:border-box}.on .tsck{background:#2f7a52;border-color:#fff;color:#fff}
.tszm{position:absolute;top:4px;left:4px;width:40px;height:40px;border:0;background:none;cursor:pointer;display:grid;place-items:center}.tszm svg{width:28px;height:28px;padding:5px;box-sizing:border-box;border-radius:50%;background:rgba(255,255,255,.92);fill:none;stroke:#222;stroke-width:2;stroke-linecap:round}
.tend{position:sticky;bottom:-24px;padding:10px 0 12px;background:var(--cream,#fff);margin-top:18px;text-align:center}.tend small{color:var(--muted)}.tend .sbtn{margin-top:6px}
.tbig{border-radius:18px;overflow:hidden;background:var(--line);aspect-ratio:4/3;margin-bottom:14px}.tbig img{width:100%;height:100%;object-fit:cover;display:block}`; document.head.appendChild(c);
})();
