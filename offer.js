/* ===== ליבה משותפת: נתוני ההצעה, חישוב מחיר, שמירה וקידוד ל-QR ===== */
window.Offer = (function(){
  const KEY = 'offerState';
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ----- הגדרות האולם: ברירות מחדל, ו-venue.config.js דורס אותן ----- */
  const V = window.VENUE || {};
  let CATS = {
    mid:  {name:'אמצע שבוע', pp:360, min:120},
    thu:  {name:'חמישי',     pp:400, min:150},
    wknd: {name:'שישי ושבת', pp:440, min:200},
    hol:  {name:'חג',        pp:480, min:220}
  };
  const HOLIDAYS = [];
  let WINTER = {months:[10,11,0,1,2], off:40};
  let KASH = [{id:'a',name:'רבנות',add:0},{id:'b',name:'מהדרין',add:20},{id:'c',name:'בד"ץ',add:55}];
  let MENU = [
    {id:'salad', name:'סלטים',  plural:'סוגי סלטים',    base:5, unit:6,  items:['סלט ירקות קצוץ','טאבולה','חציל בטחינה','סלק וגבינת עיזים','כרוב סגול','קינואה וירקות','עלים ופירות','גזר מרוקאי','בטטה צלויה','פטה ואבטיח']},
    {id:'start', name:'ראשונות',plural:'מנות ראשונות',  base:2, unit:14, items:["קרפצ'יו דג","פוקצ'ה ממולאת","סיגרים ג'בנה","בלינצ'ס",'מרק עונתי','קציצות דג']},
    {id:'main',  name:'עיקריות',plural:'מנות עיקריות',  base:2, unit:28, items:['סינטה בגריל','פילה לברק','חזה עוף במילוי','אסאדו','ניוקי כמהין (צמחוני)']},
    {id:'side',  name:'תוספות', plural:'תוספות',        base:3, unit:9,  items:['תפוחי אדמה בתנור','אורז בסמטי','ירקות צלויים','פירה כמהין','קוסקוס','פולנטה']},
    {id:'dessert',name:'קינוחים',plural:'קינוחים',      base:3, unit:12, items:['פונדנט שוקולד','פבלובה פירות יער','גלידה ביתית','טארט לימון','סורבה','קרם ברולה','פירות העונה']}
  ];
  let INCL_H = 5, HOUR_PRICE = 3000, DEP_PCT = 20;
  let OPTS = [
    {id:'after', name:'אפטר',               price:4200, desc:'שעה נוספת של מסיבה אחרי הסיום, בלאונג\' נפרד עם בר ופינוקים.'},
    {id:'recep', name:'קבלת פנים מורחבת',   price:1800, desc:'עוד שעה של קבלת פנים לפני החופה, עם עמדות אוכל ושתייה.'},
    {id:'late',  name:'קפה ועוגות לסיום',   price:1200, desc:'עמדת קפה, עוגות ופינוקים לאורחים בסוף הערב.'}
  ];
  let UPS = [
    {id:'u1', tag:'שדרוג חבילה', name:'מעבר לתפריט שף',         desc:'הזוג מקבל תפריט שף במחיר הרגיל.',            value:16200},
    {id:'u2', tag:'שדרוג כשרות', name:'בד"ץ במחיר מהדרין',      desc:'כשרות בד"ץ בלי תוספת על המחיר שנקבע.',        value:6300},
    {id:'u3', tag:'שדרוג בר',    name:'בר פרימיום',             desc:'משקאות פרימיום בבר הפתוח, באותו מחיר.',       value:5400}
  ];
  let CANCEL = [{from:12,label:'מעל 12 חודשים',cancel:20,change:0},{from:6,label:'6 עד 12 חודשים',cancel:30,change:5},{from:3,label:'3 עד 6 חודשים',cancel:50,change:10},{from:1,label:'1 עד 3 חודשים',cancel:75,change:15},{from:0,label:'פחות מחודש',cancel:100,change:25}];
  /* דריסה מהקובץ של האולם */
  if(V.prices){ if(V.prices.days) CATS=V.prices.days; if(V.prices.winter) WINTER=V.prices.winter; if(V.prices.hoursIncluded) INCL_H=V.prices.hoursIncluded; if(V.prices.hourExtraPrice) HOUR_PRICE=V.prices.hourExtraPrice; if(V.prices.depositPct!=null) DEP_PCT=V.prices.depositPct; }
  if(V.kashrut) KASH=V.kashrut; if(V.menu) MENU=V.menu; if(V.options) OPTS=V.options; if(V.upgrades) UPS=V.upgrades;
  if(V.cancellation) CANCEL=V.cancellation;
  /* תוספות חובה (הגברה ותאורה, בר): כל זוג מקבל חבילה אחת מכל סוג, ברירת מחדל = הראשונה */
  const REQ = Array.isArray(V.required)?V.required.filter(r=>r&&r.id&&Array.isArray(r.packs)&&r.packs.length):[];
  const MAX_FEE = 50000;
  const FAC = Array.isArray(V.facilities)?V.facilities:[];
  const DEF = {
    couple:{names:'נועה ואורי', phone:''},
    date:'2027-05-27', guests:180, reserve:10,
    menu:{salad:{n:5,mode:null},start:{n:2,mode:null},main:{n:2,mode:null},side:{n:3,mode:null},dessert:{n:3,mode:null}},
    kashrut:null,
    hours:{start:'19:30',chup:'20:15',end:'00:30',extraMode:null},
    opts:{after:null,recep:null,late:null},
    ups:[],
    req:{}, reqPrice:{},   /* reqPrice: דמי מזיגה שנקבעו להצעה הזאת, כשהזוג מביא אלכוהול מהבית */
    meta:null
  };

  /* ----- שמירה וטעינה ----- */
  function merge(a,b){ const o=clone(a); for(const k in b){ if(b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])&&o[k]&&typeof o[k]==='object') o[k]=merge(o[k],b[k]); else o[k]=b[k]; } return o; }
  const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const unb64 = s => decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/'))));
  /* מנות נוספות בתפריט: הכול במתנה (g), הכול בתשלום (p), או חלק במתנה ('split'): התו הוא מספר המנות שבמתנה */
  const mn2c = st => st&&st.mode==='split' ? (st.free<10?String(st.free):String.fromCharCode(55+st.free)) : m2c((st||{}).mode);
  function c2mn(n,c){ if(/^[1-9A-Z]$/.test(c||'')) return {n,mode:'split',free:c<='9'?+c:c.charCodeAt(0)-55}; return {n,mode:c2m(c)}; }
  const m2c = v => v==='gift'?'g':v==='paid'?'p':'-', c2m = c => c==='g'?'gift':c==='p'?'paid':null;
  /* פרטי הצעה: מספר ייחודי, גרסה, תאריך הפקה. נוצרים פעם אחת וקבועים אחר כך */
  function meta(S){ if(!S.meta||!S.meta.no){ const d=new Date(); S.meta={no:'Q'+String(d.getFullYear()).slice(2)+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')+'-'+Math.floor(100+Math.random()*900),ver:1,at:d.getTime()}; } return [S.meta.no,S.meta.ver,S.meta.at]; }
  function pack(S){
    return b64(JSON.stringify([S.couple.names,S.date,S.guests,S.reserve,
      MENU.map(m=>(S.menu[m.id]||{}).n||m.base), MENU.map(m=>mn2c(S.menu[m.id])).join(''),
      S.kashrut||'', S.hours.start,S.hours.chup,S.hours.end, m2c(S.hours.extraMode),
      OPTS.map(o=>m2c(S.opts[o.id])).join(''), UPS.map(u=>S.ups.includes(u.id)?'1':'0').join(''), REQ.map(r=>(S.req||{})[r.id]||r.packs[0].id), meta(S), REQ.map(r=>reqPrice(S,r))]));
  }
  /* הקישור מגיע מבחוץ: כל שדה נבדק, ומה שלא תקין חוזר לברירת המחדל */
  const txt = v => String(v==null?'':v).slice(0,80).replace(/[<>"`]/g,c=>({'<':'‹','>':'›','"':'״','`':'׳'}[c]));
  const num = (v,lo,hi,df) => { const n=Math.round(Number(v)); return (typeof v==='number'||typeof v==='string')&&isFinite(n)?Math.min(hi,Math.max(lo,n)):df };
  const hm = (v,df) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(v)?String(v):df;
  function unpack(str){
    const a=JSON.parse(unb64(str)); if(!Array.isArray(a)) throw new Error('bad offer'); const S=clone(DEF);
    S.couple.names=txt(a[0]); if(/^\d{4}-\d{2}-\d{2}$/.test(a[1])) S.date=String(a[1]); S.guests=num(a[2],1,5000,DEF.guests); S.reserve=num(a[3],0,1000,DEF.reserve);
    const n=Array.isArray(a[4])?a[4]:[], md=String(a[5]||''), od=String(a[11]||''), ud=String(a[12]||'');
    MENU.forEach((m,i)=>{ S.menu[m.id]=c2mn(num(n[i],0,50,m.base),md[i]); });
    S.kashrut=KASH.some(k=>k.id===a[6])?a[6]:null; S.hours={start:hm(a[7],DEF.hours.start),chup:hm(a[8],DEF.hours.chup),end:hm(a[9],DEF.hours.end),extraMode:c2m(a[10])};
    OPTS.forEach((o,i)=>{ S.opts[o.id]=c2m(od[i]); }); S.ups=UPS.filter((u,i)=>ud[i]==='1').map(u=>u.id);
    const rq=Array.isArray(a[13])?a[13]:[]; S.req={}; REQ.forEach((r,i)=>{ if(r.packs.some(p=>p.id===rq[i])) S.req[r.id]=rq[i]; });
    const rp=Array.isArray(a[15])?a[15]:[]; REQ.forEach((r,i)=>{ if(rp[i]) S.reqPrice[r.id]=num(rp[i],0,MAX_FEE,0); });
    const mt=Array.isArray(a[14])?a[14]:null; if(mt&&/^Q[0-9]{6}-[0-9]{3}$/.test(String(mt[0]))) S.meta={no:String(mt[0]),ver:num(mt[1],1,99,1),at:num(mt[2],0,4102444800000,Date.now())};
    return S;
  }
  /* אחסון: localStorage, ואם הוא חסום (קובץ בודד שנפתח מוואטסאפ) נשמר בזיכרון של דף הזרימה */
  const store = {
    get(){ try{ const v=localStorage.getItem(KEY); if(v) return v; }catch(e){} try{ return (parent.__FLOW&&parent.__FLOW.mem[KEY])||null }catch(e){ return null } },
    set(v){ try{ localStorage.setItem(KEY,v); }catch(e){} try{ if(parent.__FLOW) parent.__FLOW.mem[KEY]=v }catch(e){} }
  };
  let S = (function(){
    try{ const h=location.hash.slice(1); if(h.indexOf('o=')===0) return unpack(h.slice(2)); }catch(e){}
    try{ const s=store.get(); if(s) return merge(DEF,JSON.parse(s)); }catch(e){}
    return clone(DEF);
  })();
  /* בהצעה חדשה ההגברה והבר נכנסים למחיר רק אחרי שהגיעו לשלב שלהם. בהצעות קיימות הכול נשאר כמו שהיה */
  function newOffer(){ const o=clone(DEF); o.reqNew=1; return o; }
  function save(){ store.set(JSON.stringify(S)); }
  let fresh=false; try{ fresh = window.parent!==window && !!parent.__FLOW && parent.__FLOW.consumeFresh(); }catch(e){}
  if(fresh || /[?&]new=1/.test(location.search)){ S=newOffer(); save();
    /* הצעה שנפתחת מכרטיס ליד במשרד: ממלאים מראש שם, טלפון, תאריך ומוזמנים */
    try{ const p=parent.__FLOW&&parent.__FLOW.preset; if(p){ if(p.names) S.couple.names=p.names; if(p.phone) S.couple.phone=p.phone; if(p.date) S.date=p.date; if(p.guests) S.guests=p.guests; save() } }catch(e){} }
  function set(fn){ fn(S); save(); }
  function reset(){ S=newOffer(); save(); }

  /* ----- חישוב ----- */
  const parseDate = s => { const p=String(s).split('-').map(Number); return new Date(p[0],p[1]-1,p[2]); };
  const dateKey = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const catKey = d => HOLIDAYS.indexOf(dateKey(d))>=0 ? 'hol' : d.getDay()>=5 ? 'wknd' : d.getDay()===4 ? 'thu' : 'mid';
  const toMin = v => { const p=String(v).split(':').map(Number); return p[0]*60+p[1]; };
  const isWinter = d => WINTER.months.indexOf(d.getMonth())>=0;
  function reqPack(r){ const id=(S.req||{})[r.id]; return r.packs.find(p=>p.id===id)||r.packs[0]; }
  const reqOn = r => !S.reqNew || !!(S.req||{})[r.id];
  const reqMissing = () => REQ.some(r=>!reqOn(r));
  /* המחיר הקבוע שנקבע להצעה הזאת, או 0 כשמשתמשים במחיר של האולם */
  function reqPrice(s,r){ const p=r.packs.find(x=>x.id===(s.req||{})[r.id]), v=Number((s.reqPrice||{})[r.id]); return p&&p.own&&v>0?Math.min(MAX_FEE,Math.round(v)):0; }
  /* כמה מהמנות הנוספות במתנה וכמה בתשלום */
  function menuSplit(m){ const st=S.menu[m.id]||{n:m.base,mode:null}, extra=Math.max(0,st.n-m.base);
    const free=!extra||!st.mode?0:st.mode==='gift'?extra:st.mode==='split'?Math.min(extra,Math.max(0,st.free||0)):0;
    return {extra,free,paid:extra&&st.mode?extra-free:0}; }
  /* סכום תוספות החובה לפי ברירת המחדל, למשרד (הערכה לפני שנשלחה הצעה) */
  function reqDefault(billable){ return REQ.reduce((t,r)=>{ const p=r.packs[0]; return t+(p.pp?p.pp*billable:(p.price||0)) },0); }
  function reqSplit(){ let pp=0,fixed=0; REQ.forEach(r=>{ const p=r.packs[0]; if(p.pp) pp+=p.pp; else fixed+=p.price||0 }); return {pp,fixed}; }
  function calc(){
    const d=parseDate(S.date), key=catKey(d), c=CATS[key], win=isWinter(d);
    const ppBase=c.pp-(win?WINTER.off:0), kash=KASH.find(k=>k.id===S.kashrut)||null, ppFinal=ppBase+(kash?kash.add:0);
    const billable=Math.max(S.guests,c.min), food=billable*ppFinal;
    const adj=[];
    MENU.forEach(m=>{ const x=menuSplit(m), nm=k=>'+'+k+' '+(k===1&&m.one?m.one:m.plural);
      if(x.paid) adj.push({id:'m_'+m.id,group:'תפריט',name:nm(x.paid),sub:'לכל אורח',value:x.paid*m.unit*billable,mode:'paid'});
      if(x.free) adj.push({id:'m_'+m.id+(x.paid?'_g':''),group:'תפריט',name:nm(x.free),sub:'לכל אורח',value:x.free*m.unit*billable,mode:'gift'}); });
    const h=S.hours, sm=toMin(h.start), em=((toMin(h.end)-sm)+1440)%1440, dur=Math.max(180,em), extraH=Math.max(0,Math.ceil((dur-INCL_H*60)/60));
    if(extraH&&h.extraMode) adj.push({id:'hours',group:'שעות',name:extraH===1?'שעה נוספת':extraH+' שעות נוספות',sub:'סיום ב-'+h.end,value:extraH*HOUR_PRICE,mode:h.extraMode});
    OPTS.forEach(o=>{ const m=S.opts[o.id]; if(m) adj.push({id:'o_'+o.id,group:'אפשרויות',name:o.name,sub:'תוספת לערב',value:o.price,mode:m}); });
    UPS.forEach(u=>{ if(S.ups.indexOf(u.id)>=0) adj.push({id:'u_'+u.id,group:'שדרוגים',name:u.name,sub:u.tag,value:u.value,mode:'gift'}); });
    const req=REQ.filter(reqOn).map(r=>{ const p=reqPack(r), pr=reqPrice(S,r)||p.price||0;
      return {id:'r_'+r.id,rid:r.id,group:'חובה',name:r.name,sub:r.packs.length===1?'מחיר קבוע לאירוע':p.name+(p.pp?' · '+fmt(p.pp)+' לאדם':''),value:p.pp?p.pp*billable:pr,mode:'paid',req:true,pack:p}; });
    req.forEach(a=>adj.push(a));
    let paid=0,gift=0; adj.forEach(a=>{ if(a.mode==='paid') paid+=a.value; else gift+=a.value; });
    const total=food+paid, dep=Math.round(total*DEP_PCT/100);
    const eventD=d, finDate=new Date(d.getFullYear(),d.getMonth(),d.getDate()-7); /* לפי ימים ולא לפי שעות, כי ביום של מעבר שעון יש 23 שעות */
    return {d,key,cat:c,win,ppBase,kash,ppFinal,minG:c.min,billable,food,adj,paid,gift,total,original:total+gift,dep,fin:total-dep,finDate,
            extraH,dur,eventD,req};
  }

  /* ----- ניווט ----- */
  const STEPS = [['06-date.html','תאריך'],['07-guests.html','מוזמנים'],['02-menu.html','תפריט'],['03-kashrut.html','כשרות'],['04-hours.html','שעות'],['16-extras.html','הגברה ובר'],['05-specials.html','הטבות'],['08-terms.html','תשלום'],['09-couple-access.html','כניסת הזוג']];
  function go(file){
    /* אי אפשר לדלג על ההגברה והבר: בלי בחירה המחיר לא מלא */
    const at=n=>STEPS.findIndex(x=>x[0]===n); if(at(file)>at('16-extras.html')&&reqMissing()) file='16-extras.html';
    try{ if(window.parent!==window && parent.__FLOW){ parent.__FLOW.go(file); return } }catch(e){} location.href = file; }
  function wireSteps(){ document.querySelectorAll('.steps span').forEach(sp=>{ const t=sp.textContent.trim(); const s=STEPS.find(x=>x[1]===t); if(!s) return; sp.style.cursor='pointer'; sp.onclick=()=>go(s[0]); }); }
  if(typeof document!=='undefined') document.addEventListener('DOMContentLoaded',wireSteps);

  /* ----- מיתוג: צבעים, גופנים ושם האולם ----- */
  (function brand(){
    const t=V.theme||{}, r=document.documentElement.style;
    const map={accent:'--accent',accentDeep:'--accent-deep',accentSoft:'--accent-soft',cream:'--cream',ink:'--ink'};
    Object.keys(map).forEach(k=>{ if(t[k]) r.setProperty(map[k],t[k]); });
    function font(name,varName,fallback){ if(!name||typeof document==='undefined') return; r.setProperty(varName,"'"+name+"',"+fallback);
      const l=document.createElement('link'); l.rel='stylesheet'; l.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(name).replace(/%20/g,'+')+':wght@300;400;500;600;700&display=swap'; document.head.appendChild(l); }
    font(t.serifFont,'--serif','Georgia,serif'); font(t.sansFont,'--sans','system-ui,sans-serif');
    if(typeof document!=='undefined') document.addEventListener('DOMContentLoaded',()=>{ if(V.name) document.querySelectorAll('.vn').forEach(e=>e.textContent=V.name); });
  })();

  /* ----- קישור לטלפון ----- */
  function phoneLink(base){ base=(base||'').replace(/\/+$/,''); return (base?base+'/':'')+'couple.html#o='+pack(S); }

  const fmt = n => '₪ '+Math.round(n).toLocaleString('he-IL');
  const fd = (d,o) => new Date(d).toLocaleDateString('he-IL',o||{day:'numeric',month:'long',year:'numeric'});
  return {V,CATS,KASH,MENU,OPTS,UPS,REQ,FAC,reqDefault,reqSplit,reqMissing,menuSplit,WINTER,INCL_H,HOUR_PRICE,DEP_PCT,CANCEL,STEPS,
    state:()=>S, defaults:()=>clone(DEF), set, reset, calc, pack, unpack, phoneLink, go, parseDate, dateKey, catKey, isWinter, toMin, fmt, fd};
})();
