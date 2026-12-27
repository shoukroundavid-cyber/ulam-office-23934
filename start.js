/* ===== שאלון הפתיחה וחלוקת התקציב (אפליקציית הזוג) =====
   זוג אמיתי מתחיל בלי שום סכום שהומצא. הזוג עונה על שאלון קצר, ולפיו התקציב מתחלק.
   התשובות נשמרות בטלפון (compApp1.prof) ובענן של הזוג (keep.js), ולא נשלחות בערוץ של האולם.
   Start.profile()      התשובות, או null
   Start.split(profile) חלוקה בלי AI: {תחום: סכום}, והסכום עם האולם ועם מה שנסגר שווה תמיד לתקציב
   Start.apply(alloc)   החלת חלוקה (מה-AI או מהזוג), רק אחרי שהזוג אישר. מה שנסגר או נקבע ידנית לא משתנה */
(function(){
  /* נקודת מוצא לחלוקה, באלפי שקלים. צילום, DJ, עיצוב, שמלה ואיפור: לפי מחירים שפורסמו בישראל ב-2026
     (ביזפורטל 1.9.2026, וואלה 7.1.2026, מאקו 22.12.2026). שאר התחומים: הערכה שלנו. משנים כאן בלבד */
  const K = {
    cam:   {n:'צילום',            w:11.5},
    dj:    {n:'DJ',               w:8},
    des:   {n:'עיצוב האולם',      w:11},
    fl:    {n:'פרחים',            w:5},
    bar:   {n:'אלכוהול ובר',      w:10},
    dress: {n:'שמלת כלה',         w:10},
    suit:  {n:'חליפת חתן',        w:3.5},
    rings: {n:'טבעות',            w:4},
    makeup:{n:'איפור ושיער',      w:4.5},
    prep:  {n:'מקום להתארגנות',   w:3.5, lead:90,  why:'מקומות טובים נתפסים מראש, בעיקר בעונה.'},
    inv:   {n:'הזמנות',           w:1.5},
    mag:   {n:'מגנטים',           w:3,   lead:60,  why:'כדאי לסגור אחרי הצלם, לפעמים זה אותו ספק.'},
    trans: {n:'הסעות',            w:5,   lead:45,  why:'צריך לדעת בערך כמה אורחים מגיעים ומאיפה.'},
    fun:   {n:'אטרקציות לרחבה',   w:4,   lead:75,  why:'כדאי לתאם עם ה-DJ ועם האולם.'},
    prod:  {n:'הפקה וניהול ערב',  w:7,   lead:240, why:'מפיק עוזר כבר בבחירת הספקים, ולכן כדאי מוקדם.'}
  };
  const KEYS=Object.keys(K), RES=.08, CAP=1.3;   /* RES: רזרבה מתוך מה שפנוי. CAP: עד פי כמה מנקודת המוצא. מה שמעבר נשאר ברזרבה ולא נדחף לספקים */
  const isK=k=>Object.prototype.hasOwnProperty.call(K,k);
  const S=window.Start={KEYS};
  let P=null, D=null, step=0;
  const amt=v=>{ const n=Math.round(+v); return isFinite(n)&&n>0?Math.min(n,99999999):0 };
  const r100=n=>Math.floor(n/100)*100;
  S.label=k=>isK(k)?K[k].n:k==='other'?'שונות ורזרבה':vLabel(k);
  /* המחיר שנסגר בפועל בכל תחום */
  const closedNow=()=>{ const o={}; Object.keys(vclosed).forEach(k=>{ if(vclosed[k]) o[k]=amt(vcat[k]) }); return o };
  S.profile=()=>P?{v:1,at:P.at,total:BUDGET,hall:SPENT,guests:guestN(),need:P.need.slice(),closed:closedNow(),top:P.top.slice(),save:P.save.slice(),fix:Object.assign({},P.fix),note:P.note||''}:null;
  const free=p=>p.total-p.hall-Object.values(p.closed||{}).reduce((a,b)=>a+amt(b),0);
  /* מה עוד פתוח לחלוקה: לא נסגר ולא נקבע ידנית */
  const openOf=p=>p.need.filter(k=>isK(k)&&!(k in (p.closed||{}))&&!(k in (p.fix||{})));
  function finish(p,al){ /* הכול עד סוף התקציב הולך לרזרבה, כך שהסכום תמיד מדויק */
    const o={}; p.need.forEach(k=>{ if(!isK(k)) return; o[k]=k in p.closed?amt(p.closed[k]):k in p.fix?amt(p.fix[k]):amt(al[k]) });
    const extra=Object.keys(p.closed).filter(k=>!p.need.includes(k)).reduce((s,k)=>s+amt(p.closed[k]),0);
    o.other=Math.max(0,p.total-p.hall-Object.values(o).reduce((a,b)=>a+b,0)-extra)+extra; return o }
  const room=p=>Math.max(0,free(p)-p.need.filter(k=>k in p.fix&&!(k in p.closed)).reduce((s,k)=>s+amt(p.fix[k]),0));
  const norm=p=>({total:amt(p.total),hall:amt(p.hall),need:p.need||[],closed:p.closed||{},top:p.top||[],save:p.save||[],fix:p.fix||{}});
  S.split=p0=>{ const p=norm(p0||S.profile()||{}), op=openOf(p), al={}; let R=room(p)*(1-RES), L=op.map(k=>({k,w:K[k].w*(p.top.includes(k)?1.5:p.save.includes(k)?.6:1)}));
    L.forEach(x=>x.cap=x.w*1000*CAP);
    /* מי שהגיע לתקרה יוצא, והיתרה מתחלקת בין השאר */
    for(let i=0;i<20&&L.length;i++){ const W=L.reduce((s,x)=>s+x.w,0), full=L.filter(x=>R*x.w/W>=x.cap); if(!full.length){ L.forEach(x=>al[x.k]=r100(R*x.w/W)); break } full.forEach(x=>{ al[x.k]=x.cap; R-=x.cap }); L=L.filter(x=>!full.includes(x)) }
    return finish(p,al) };
  /* כמה בערך צריך לרשימה שנבחרה, כדי להזהיר כשהתקציב קטן */
  const usual=p=>openOf(p).reduce((s,k)=>s+K[k].w*1000*(p.save.includes(k)?.6:1),0);
  const tight=p=>{ p=norm(p); const u=usual(p); return u&&room(p)<u*.7?u:0 };
  S.apply=al=>{ if(!P||!al||typeof al!=='object') return null; const p=norm(S.profile()), op=openOf(p), o={}; op.forEach(k=>{ o[k]=k in al?amt(al[k]):amt(ALLOC[k]) });
    const sum=op.reduce((s,k)=>s+o[k],0), R=room(p); if(sum>R) op.forEach(k=>o[k]=r100(o[k]*R/sum));
    setAlloc(finish(p,o)); saveState(); refreshBudget(); return Object.assign({},ALLOC) };
  function setAlloc(o){ Object.keys(ALLOC).forEach(k=>delete ALLOC[k]); Object.assign(ALLOC,o) }
  /* ספק נסגר, הוסר או עודכן, או שהאולם שינה מחיר: היתרה עוברת לרזרבה. השאר לא זז */
  S.sync=()=>{ if(!P) return; const add=KEYS.filter(k=>vclosed[k]&&!P.need.includes(k)); if(add.length){ P.need=KEYS.filter(k=>P.need.includes(k)||add.includes(k)); wire() } const p=norm(S.profile()), al=Object.assign({},ALLOC); setAlloc(finish(p,al)) };
  S.total=v=>{ BUDGET=amt(v); if(P) setAlloc(S.split()); saveState() };
  S.fix=(k,v)=>{ if(!P||k==='other'){ ALLOC[k]=amt(v) } else P.fix[k]=amt(v); saveState() };
  S.resplit=()=>{ if(!P) return; P.fix={}; setAlloc(S.split()); saveState(); refreshBudget() };

  /* ----- חיבור לשאר האפליקציה: שורות התקציב, הספקים והמשימות לפי מה שהזוג בחר ----- */
  function wire(){ if(!P) return; const N=P.need;
    BCAT.splice(0,BCAT.length,{k:'hall',n:'אולם',fixed:1},...N.map(k=>({k,n:K[k].n})),{k:'other',n:'שונות ורזרבה'});
    BMAIN.splice(0,BMAIN.length,...N,'other'); RECK.splice(0,RECK.length,...N.filter(k=>!isHall(k)));
    KEYS.forEach(k=>{ if(!VDEF[k]) VDEF[k]=K[k].n });
    /* משימה של תחום שלא נבחר לא מוצגת, ותחום חדש מקבל משימה */
    for(let i=TASKS.length-1;i>=0;i--){ const t=TASKS[i], k=t.id===13?'dj':t.id===2?'':t.ai; if(k&&isK(k)&&!N.includes(k)&&!vclosed[k]) TASKS.splice(i,1) }
    TPL.forEach(t=>{ const k=t.id===13?'dj':t.ai; if(N.includes(k)&&!TASKS.some(x=>x.id===t.id)) TASKS.push(Object.assign({},t,{done:0})) });
    const inv=TASKS.find(t=>t.id===2); if(inv){ if(N.includes('inv')) inv.ai='inv'; else delete inv.ai }
    KEYS.forEach((k,i)=>{ if(N.includes(k)&&!TASKS.some(t=>t.ai===k)) TASKS.push({id:50+i,n:'לסגור '+K[k].n,c:'vend',ai:k,owner:'both',due:BEF(K[k].lead||150),lead:K[k].lead||150,done:0,d:'כשסוגרים, רושמים כאן את השם, המחיר והפרטים.',why:K[k].why||'כדאי לסגור כמה חודשים מראש.'}) });
    planDates(); TASKS.forEach(t=>{ if(t.ai&&vclosed[t.ai]){ t.done=1; delete t.urgent } });
  }
  let TPL=[];
  const cidNow=()=>{ try{ return LIVE&&CS.cid()||'' }catch(e){ return '' } };
  /* נקרא מהטעינה, לפני שמצב המשימות מוחזר */
  S.init=()=>{ if(!TPL.length) TPL=TASKS.map(t=>Object.assign({},t)) };
  S.load=s=>{ S.init(); const p=s&&s.prof; if(!p||(p.cid!==cidNow()&&p.cid!==lsGet('mvFrom'))||!Array.isArray(p.need)) return false; const L=a=>(Array.isArray(a)?a:[]).filter(isK);
    P={cid:cidNow(),at:+p.at||0,need:L(p.need),top:L(p.top),save:L(p.save),fix:{},note:String(p.note||'').slice(0,300)}; Object.keys(p.fix||{}).filter(isK).forEach(k=>P.fix[k]=amt(p.fix[k])); BUDGET=amt(s.bud); setAlloc(s.alloc||{}); return true };
  S.fresh=()=>TPL.map(t=>Object.assign({},t));
  S.ready=()=>{ wire(); S.sync() };
  S.raw=()=>P;

  /* ----- המסך ----- */
  const DK='startDraft', num=v=>v?Number(v).toLocaleString('en-US'):'', val=e=>amt(String(e.value).replace(/[^\d]/g,''));
  /* הבר מההצעה שאושרה. בלי עדכון מהאולם לא מניחים כלום */
  const hint=k=>{ const v=k==='bar'&&LIVE&&VI(); if(!v||!v.bar) return ''; const r=Offer.REQ.find(x=>x.id==='bar'), p=r&&r.packs.find(x=>x.name===v.bar); return p&&p.own?'בהצעה: אלכוהול מהבית, בלי השתייה עצמה':'כלול בהצעה. סמנו רק אם תוסיפו' };
  const reg=k=>!!vclosed[k];
  const STEPS=()=>['bud','need','done',...(D.need.some(k=>!reg(k)&&!D.done[k])?['prio']:[]),...(window.AI&&AI.real&&AI.real()?['note']:[]),'res'];
  const total=()=>D.total?D.total+(D.without?SPENT:0):0;
  function draftP(){ const cl=closedNow(); D.need.forEach(k=>{ if(D.done[k]&&!(k in cl)) cl[k]=amt(D.done[k].p) }); return {total:total(),hall:SPENT,need:D.need,closed:cl,top:D.top,save:D.save,fix:D.fix} }
  const keep=()=>lsSet(DK,JSON.stringify(D));
  const X='<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>', CK='<svg viewBox="0 0 24 24"><path d="M5 12.5 10 17 19 7"/></svg>';
  const H=(h,p)=>`<h1>${h}</h1>${p?`<p class="sql">${p}</p>`:''}`;
  const V={
    bud:()=>`${H('מה התקציב שלכם לחתונה?','אפשר לכתוב הערכה. תמיד אפשר לשנות.')}
      <label class="sqb"><i>₪</i><input id="sqT" inputmode="numeric" autocomplete="off" maxlength="11" value="${num(D.total)}" placeholder="0" aria-label="התקציב הכולל בשקלים"></label>
      <div class="sqs"><button class="${D.without?'':'on'}" data-sqw="0">כולל האולם</button><button class="${D.without?'on':''}" data-sqw="1">בלי האולם</button></div>
      <div class="sqk"><div><span>האולם, לפי מה שסגרתם</span><b>${fmt(SPENT)}</b></div><div><span>נשאר לכל השאר</span><b id="sqL"></b></div></div>
      <p class="sqe" id="sqE" role="alert"></p><p class="sqn">${Keep.on()?'התקציב נשמר גם באינטרנט, וחוזר בטלפון חדש. הוא נפתח בקישור האישי שלכם, ולכן גם האולם ששלח אותו יכול לפתוח אותו.':'התקציב נשמר בטלפון הזה.'}</p>`,
    need:()=>`${H('מה תצטרכו לחתונה?','סמנו את כל מה שרלוונטי. רק זה ייכנס לתקציב ולמשימות.')}
      <div class="sqc">${KEYS.map(k=>`<button class="${D.need.includes(k)?'on':''}" data-sqk="${k}" aria-pressed="${D.need.includes(k)}" ${reg(k)?'disabled':''}><span>${K[k].n}${reg(k)?'<small>כבר סגרתם</small>':hint(k)?`<small>${hint(k)}</small>`:''}</span><i>${CK}</i></button>`).join('')}</div>`,
    done:()=>`${H('מה כבר סגרתם?','סמנו וכתבו את המחיר. לא סגרתם כלום? ממשיכים.')}
      <div class="sqd">${D.need.map(k=>reg(k)?`<div class="on"><div class="r"><b>${K[k].n}</b><span>${esc(vclosed[k])} · ${vcat[k]?fmt(vcat[k]):'בלי מחיר'}</span></div></div>`:`<div class="${D.done[k]?'on':''}"><button class="r" data-sqd="${k}" aria-pressed="${!!D.done[k]}"><b>${K[k].n}</b><i>${CK}</i></button>${D.done[k]?`<div class="f"><input data-sqp="${k}" inputmode="numeric" maxlength="10" value="${num(D.done[k].p)}" placeholder="מחיר בשקלים" aria-label="מחיר ${K[k].n}"><input data-sqm="${k}" maxlength="60" value="${esc(D.done[k].n)}" placeholder="שם הספק (לא חובה)" aria-label="שם הספק ${K[k].n}"></div>`:''}</div>`).join('')}</div><p class="sqe" id="sqE" role="alert"></p>`,
    prio:()=>`${H('במה להשקיע, ובמה לחסוך?','לפי זה נחלק את הכסף. אפשר להשאיר הכול רגיל.')}
      <div class="sqr">${D.need.filter(k=>!reg(k)&&!D.done[k]).map(k=>{ const v=D.top.includes(k)?1:D.save.includes(k)?-1:0; return `<div><b>${K[k].n}</b><span>${[[-1,'לחסוך'],[0,'רגיל'],[1,'להשקיע']].map(o=>`<button class="${v===o[0]?'on':''}" aria-pressed="${v===o[0]}" data-sqv="${k}|${o[0]}">${o[1]}</button>`).join('')}</span></div>` }).join('')}</div>`,
    note:()=>`${H('עוד משהו שחשוב שנדע?','לא חובה. המלווה יתחשב בזה כשהוא עונה לכם.')}
      <label class="fld"><textarea id="sqN" rows="5" maxlength="300" placeholder="למשל: רוצים חתונה קטנה ואינטימית, הרבה אורחים מחו״ל">${esc(D.note)}</textarea></label>`,
    res:()=>{ const p=draftP(), a=S.split(p), u=tight(p), f=free(p), mx=Math.max(1,...D.need.map(k=>a[k]||0),a.other);
      return `${H('ככה אפשר לחלק','לחצו על סכום כדי לשנות. השאר עובר לרזרבה.')}
      ${f<0?`<p class="sqw">מה שסגרתם כבר גבוה מהתקציב ב-${fmt(-f)}. אפשר לחזור ולעדכן את התקציב.</p>`:u?`<p class="sqw">להערכתנו, לרשימה הזאת צריך בערך ${fmt(Math.round(u/1000)*1000)}, ונשארו לכם ${fmt(room(norm(p)))}. אפשר להוריד סעיפים או לעדכן את התקציב.</p>`:''}
      <div class="sqo"><div class="c"><b>אולם</b><span>${fmt(SPENT)}</span><em>סגור</em></div>
      ${D.need.map(k=>{ const c=k in p.closed; return `<div class="${c?'c':''}"><b>${K[k].n}</b>${c?`<span>${fmt(a[k])}</span><em>סגור</em>`:`<label><i>₪</i><input data-sqa="${k}" inputmode="numeric" maxlength="10" value="${num(a[k])||0}" aria-label="סכום ל${K[k].n}"></label>`}<u><s style="width:${Math.round((a[k]||0)/mx*100)}%"></s></u></div>` }).join('')}
      <div class="c"><b>שונות ורזרבה</b><span id="sqR">${fmt(a.other)}</span><u><s style="width:${Math.round(a.other/mx*100)}%"></s></u></div>
      <div class="t"><b>סך הכול</b><span>${fmt(Math.max(total(),total()-f))}</span></div></div>
      <p class="sqn">החלוקה לפי מחירים מקובלים בישראל ולפי מה שסימנתם. היא נקודת התחלה, לא הצעת מחיר.</p>` }
  };
  const el=()=>document.getElementById('stq');
  function draw(){ const A=STEPS(); step=Math.min(step,A.length-1); const k=A[step], last=k==='res'; let e=el();
    if(!e){ e=document.createElement('div'); e.id='stq'; e.setAttribute('role','dialog'); e.setAttribute('aria-modal','true'); e.setAttribute('aria-label','שאלון פתיחה'); document.querySelector('.app').appendChild(e); document.querySelectorAll('.app>header,.app>main,.app>nav').forEach(x=>x.inert=true) }
    e.innerHTML=`<div class="sqt"><button class="sqx" data-sqx aria-label="סגירה, להמשיך אחר כך">${X}</button><div class="sqg" aria-hidden="true">${A.map((_,i)=>`<i class="${i<=step?'on':''}"></i>`).join('')}</div></div>
      <div class="sqm" data-k="${k}">${V[k]()}</div>
      <div class="sqf">${step?'<button class="sbtn s" data-sqbk>חזרה</button>':''}<button class="sbtn" data-sqn>${last?'מתאים לנו, לשמור':'המשך'}</button></div>`;
    live() }
  /* מתעדכן בזמן ההקלדה, בלי לצייר מחדש, כדי שהסמן יישאר במקום */
  function live(){ const l=document.getElementById('sqL'); if(l){ const left=total()-SPENT; l.textContent=!D.total?'—':left>=0?fmt(left):'-'+fmt(-left); } const n=document.querySelector('#stq [data-sqn]'), k=STEPS()[step]; if(n) n.disabled=k==='bud'?!D.total:k==='need'?!D.need.length:false }
  S.open=()=>{ let d=null; try{ d=JSON.parse(lsGet(DK)||'null') }catch(e){}
    const c=cidNow(); if(!d||d.cid!==c||!Array.isArray(d.need)) d=P?{total:BUDGET,without:0,need:P.need.slice(),done:{},top:P.top.slice(),save:P.save.slice(),fix:Object.assign({},P.fix),note:P.note}:{total:0,without:0,need:[],done:{},top:[],save:[],fix:{},note:''};
    d.cid=c; d.total=amt(d.total); d.note=String(d.note||''); ['need','top','save'].forEach(x=>d[x]=(Array.isArray(d[x])?d[x]:[]).filter(isK)); d.done=d.done||{}; d.fix=d.fix||{}; D=d;
    KEYS.forEach(k=>{ if(reg(k)){ if(!D.need.includes(k)) D.need.push(k); delete D.done[k] } }); order(); step=0; closeSheet(); draw() };
  const order=()=>{ D.need=KEYS.filter(k=>D.need.includes(k)); ['top','save'].forEach(x=>D[x]=D[x].filter(k=>D.need.includes(k)&&!D.done[k]&&!reg(k))); Object.keys(D.done).concat(Object.keys(D.fix)).forEach(k=>{ if(!D.need.includes(k)){ delete D.done[k]; delete D.fix[k] } }); Object.keys(D.done).forEach(k=>delete D.fix[k]) };
  function close(){ const e=el(); if(e) e.remove(); document.querySelectorAll('.app>header,.app>main,.app>nav').forEach(x=>x.inert=false); lsSet('startSeen','1'); render() }
  function done(){ const p=draftP(), a=S.split(p), b=new Date(EVENT); b.setDate(b.getDate()-7);
    BUDGET=p.total; P={cid:cidNow(),at:Date.now(),need:D.need.slice(),top:D.top.slice(),save:D.save.slice(),fix:Object.assign({},D.fix),note:D.note.trim()};
    Object.keys(D.done).forEach(k=>{ const n=D.done[k].n.trim()||K[k].n, v=amt(D.done[k].p); vclosed[k]=n; if(!VINFO[k]) VINFO[k]={phone:'',note:''}; vcat[k]=v; if(v) PAY[k]={name:n,total:v,items:[{n:'לתשלום',amt:v,due:Math.max(+b,Date.now()),paid:0}]} });
    wire(); setAlloc(a); saveState(); lsSet(DK,''); D=null; close(); tab='budget'; render(); toast('✓ התקציב מוכן') }
  const need=()=>!P&&LIVE&&!After.open();
  S.card=()=>need()?`<button class="sqcard" data-sqo><span class="ti2"><svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/></svg></span><span class="tx"><b>${lsGet(DK)?'להמשיך את השאלון':'כמה שאלות קצרות'}</b><small>לפי התשובות נחלק לכם את התקציב</small></span>${CHEV}</button>`:'';
  S.empty=()=>`<div class="pg"><div class="thd"><div><h1>התקציב</h1></div></div>${S.card()||'<button class="sbtn" data-sqo>למילוי השאלון</button>'}
    <div class="sec"><div class="bud"><div class="kvx"><div><span>האולם</span><b>${fmt(SPENT)}</b></div><div><span>ספקים שסגרתם</span><b>${fmt(vendorSpent)}</b></div></div></div></div>${paySection()}</div>`;
  S.tools=()=>P?`<div class="sqtl"><button class="pill" data-sqo>עדכון השאלון</button><button class="pill" data-sqre>חלוקה מחדש</button>${window.AI&&AI.split?'<button class="pill" data-sqai>חלוקה עם המלווה</button>':''}</div>`:'';
  S.demoBtn=()=>LIVE?'':'<button class="sbtn s" data-sqo style="margin-top:18px">הדגמה: השאלון שזוג חדש מתחיל ממנו</button>';
  S.auto=()=>{ if(need()&&!lsGet('startSeen')) S.open() };

  document.addEventListener('click',e=>{ const q=s=>e.target.closest(s); let b;
    if(q('[data-sqo]')){ S.open(); return }
    if(q('[data-sqre]')){ openSheet('<h3>לחלק מחדש?</h3><p class="lead">סכומים ששיניתם ידנית יחזרו לחלוקה לפי השאלון. מה שסגרתם לא ישתנה.</p><button class="sbtn" data-sqre2>כן, לחלק מחדש</button><button class="sbtn s" data-close>ביטול</button>'); return }
    if(q('[data-sqre2]')){ closeSheet(); S.resplit(); toast('✓ התקציב חולק מחדש'); return }
    if(q('[data-sqai]')){ AI.split(); return }
    if(!D||!q('#stq')) return;
    if(q('[data-sqx]')){ keep(); close(); return }
    if(q('[data-sqbk]')){ step--; draw(); return }
    if((b=q('[data-sqw]'))){ D.without=+b.dataset.sqw; keep(); draw(); return }
    if((b=q('[data-sqk]'))){ const k=b.dataset.sqk, i=D.need.indexOf(k); if(i>=0) D.need.splice(i,1); else D.need.push(k); order(); keep(); b.classList.toggle('on',i<0); b.setAttribute('aria-pressed',i<0); live(); return }
    if((b=q('[data-sqd]'))){ const k=b.dataset.sqd, y=document.querySelector('.sqm').scrollTop; if(D.done[k]) delete D.done[k]; else D.done[k]={p:0,n:''}; order(); keep(); draw(); document.querySelector('.sqm').scrollTop=y; const i=document.querySelector(`[data-sqp="${k}"]`); if(i) i.focus(); return }
    if((b=q('[data-sqv]'))){ const [k,v]=b.dataset.sqv.split('|'); D.top=D.top.filter(x=>x!==k); D.save=D.save.filter(x=>x!==k); if(v==='1') D.top.push(k); if(v==='-1') D.save.push(k); delete D.fix[k]; keep(); b.parentNode.querySelectorAll('button').forEach(x=>{ x.classList.toggle('on',x===b); x.setAttribute('aria-pressed',x===b) }); return }
    if(q('[data-sqn]')){ const k=STEPS()[step], er=t=>{ document.getElementById('sqE').textContent=t };
      if(k==='bud'&&total()<=SPENT){ er(`הסכום לא מכסה את האולם (${fmt(SPENT)}). אם התכוונתם לסכום בלי האולם, בחרו "בלי האולם".`); return }
      if(k==='done'){ const m=D.need.find(x=>D.done[x]&&!amt(D.done[x].p)); if(m){ er('חסר מחיר: '+K[m].n); document.querySelector(`[data-sqp="${m}"]`).focus(); return } }
      if(k==='res'){ done(); return } step++; keep(); draw(); return }
  });
  document.addEventListener('input',e=>{ if(!D||!e.target.closest('#stq')) return; const t=e.target, d=t.dataset;
    if(t.id==='sqN'){ D.note=t.value; keep(); return }
    if(d.sqm){ if(D.done[d.sqm]) D.done[d.sqm].n=t.value; keep(); return }
    const v=val(t), end=t.value.length-t.selectionStart; t.value=v?num(v):''; try{ const c=Math.max(0,t.value.length-end); t.setSelectionRange(c,c) }catch(x){}
    if(t.id==='sqT'){ D.total=v; const er=document.getElementById('sqE'); if(er) er.textContent=''; live() }
    else if(d.sqp){ if(D.done[d.sqp]) D.done[d.sqp].p=v } keep() });
  /* שינוי סכום בתוצאה: לא יותר ממה שפנוי */
  document.addEventListener('change',e=>{ const k=e.target.dataset&&e.target.dataset.sqa; if(!D||!k) return; const p=draftP(), a=S.split(p); D.need.forEach(x=>{ if(!(x in p.closed)) D.fix[x]=a[x] }); const mx=a[k]+a.other, v=val(e.target); D.fix[k]=Math.min(v,mx); keep(); const y=document.querySelector('.sqm').scrollTop; draw(); document.querySelector('.sqm').scrollTop=y; if(v>mx) toast('זה הסכום המרבי שנשאר. אפשר להקטין סעיף אחר') });
  document.addEventListener('keydown',e=>{ if(!D||!el()) return; if(e.key==='Escape'){ keep(); close() } else if(e.key==='Enter'&&/INPUT/.test(e.target.tagName)) e.target.blur() });

  const c=document.createElement('style'); c.textContent=`
#stq{position:absolute;inset:0;z-index:25;background:var(--cream);display:flex;flex-direction:column;animation:fade .25s both}
.sqt{display:flex;align-items:center;gap:14px;padding:calc(12px + env(safe-area-inset-top,0px)) 18px 6px}
.sqx{width:44px;height:44px;border:0;background:none;display:grid;place-items:center;cursor:pointer;margin-inline-start:-10px}.sqx svg,.sqc svg,.sqd svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.sqg{flex:1;display:flex;gap:5px}.sqg i{flex:1;height:4px;border-radius:9px;background:var(--line)}.sqg i.on{background:var(--accent)}
.sqm{flex:1;overflow-y:auto;padding:14px 22px 24px}.sqm h1{font-size:1.7rem;line-height:1.25;margin:0 0 8px}.sql{margin:0 0 22px;color:var(--muted)}
.sqf{display:flex;gap:10px;padding:10px 22px calc(16px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--line)}.sqf .sbtn{margin:0;flex:2}.sqf .sbtn.s{flex:1}
.sqb{display:flex;align-items:center;gap:8px;direction:ltr;border-bottom:2px solid var(--accent);padding:4px 2px}.sqb i{font-style:normal;font-size:1.6rem;color:var(--muted)}.sqb input{flex:1;min-width:0;border:0;background:none;outline:0;font:700 2.5rem var(--sans);color:var(--ink);text-align:left}
.sqs{display:flex;gap:6px;margin:18px 0;padding:4px;border-radius:999px;background:var(--line)}.sqs button,.sqr button{flex:1;min-height:44px;border:0;border-radius:999px;background:none;font:600 .92rem var(--sans);color:var(--ink);cursor:pointer}.sqs .on,.sqr .on{background:var(--accent);color:#fff}
.sqk>div{display:flex;justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--line)}.sqk span{color:var(--muted)}
.sqe{color:#a2503d;font-weight:600;margin:14px 0 0}.sqe:empty{display:none}.sqn{color:var(--muted);font-size:.86rem;margin:16px 0 0}.sqw{background:#FBEBDD;color:#7A3E22;border-radius:14px;padding:12px 14px;margin:0 0 16px;font-size:.92rem}
.sqc{display:grid;grid-template-columns:1fr 1fr;gap:10px}.sqc button,.sqd .r{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:58px;padding:10px 14px;border:1.5px solid var(--line);border-radius:16px;background:#FFFCF6;font:600 .95rem var(--sans);color:var(--ink);text-align:start;cursor:pointer;width:100%;box-sizing:border-box}
.sqc small{display:block;font-weight:500;font-size:.76rem;color:var(--muted);margin-top:2px}.sqc i,.sqd .r i{flex:none;width:24px;height:24px;border-radius:50%;border:1.5px solid #B9AC98;display:grid;place-items:center;color:transparent;box-sizing:border-box}.sqc svg,.sqd .r svg{width:14px;height:14px;stroke-width:3}
.sqc .on,.sqd .on .r{border-color:var(--accent);background:var(--accent-soft)}.sqc .on i,.sqd .on .r i{background:var(--accent);border-color:var(--accent);color:#fff}.sqc button:disabled{opacity:.75;cursor:default}
.sqd{display:grid;gap:10px}.sqd .f{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.sqd input{min-width:0;width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:14px;padding:13px 14px;background:#fff;font:600 1rem var(--sans);color:var(--ink)}.sqd .r span{color:var(--muted);font-size:.88rem}
.sqr>div{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)}.sqr span{display:flex;background:var(--line);border-radius:999px;padding:3px;flex:none}.sqr button{padding:0 12px;font-size:.84rem}
.sqo>div{display:grid;grid-template-columns:1fr auto auto;align-items:center;gap:2px 10px;padding:10px 0;border-bottom:1px solid var(--line)}.sqo em{font-style:normal;font-size:.78rem;color:var(--muted)}.sqo span{font-weight:600}.sqo label{display:flex;align-items:center;gap:4px;direction:ltr;border:1px solid var(--line);border-radius:12px;background:#fff;padding:0 10px}.sqo label i{font-style:normal;color:var(--muted)}.sqo input{width:78px;min-height:42px;border:0;background:none;outline:0;font:600 1rem var(--sans);color:var(--ink);text-align:right}
.sqo u{grid-column:1/-1;height:4px;border-radius:9px;background:var(--line);text-decoration:none;overflow:hidden}.sqo s{display:block;height:100%;background:var(--accent);border-radius:9px}.sqo .t{border:0;font-size:1.08rem}
.sqcard{display:flex;align-items:center;gap:12px;width:100%;margin-top:14px;padding:16px;border:0;border-radius:20px;background:var(--accent);color:#fff;text-align:start;cursor:pointer;font:500 1rem var(--sans)}.sqcard .tx{flex:1}.sqcard b,.sqcard small{display:block;color:#fff}.sqcard small{opacity:.9;margin-top:2px}.sqcard svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.sqcard .ti2{flex:none;width:42px;height:42px;border-radius:13px;display:grid;place-items:center;background:rgba(255,255,255,.16);color:#fff}
.sqtl{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
#stq :focus-visible{outline:3px solid var(--accent);outline-offset:2px}#stq .sqb input:focus,#stq .sqo input:focus{outline:0}.sqo label:focus-within{border-color:var(--accent)}
@media (max-width:350px){.sqm{padding-inline:16px}.sqr button{padding:0 9px}.sqd .f{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){#stq{animation:none}}`; document.head.appendChild(c);
})();
