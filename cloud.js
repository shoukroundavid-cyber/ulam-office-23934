/* הענן: התחברות האולם, שמירת הנתונים, גיבוי, וערוצים בין אולם לזוג (Google Firebase).
   פעיל רק אם יש פרטי חיבור ב-firebase.config.js. הרשאות: firebase/firestore.rules */
(function(){
  const CFG=window.FBCFG; if(!CFG||!CFG.projectId||!window.firebase||!firebase.firestore) return;
  firebase.initializeApp(CFG); const db=firebase.firestore(), auth=firebase.auth?firebase.auth():null;
  /* Safari וכל דפדפן באייפון: מגרסה 26.4 עדכון שמגיע בזרם אחד ארוך נתקע שם עד 30 שניות (firebase-js-sdk 9789). שם כל עדכון מגיע בבקשה קצרה משלו */
  if(/AppleWebKit/.test(navigator.userAgent)&&!/Chrome\//.test(navigator.userAgent)) try{ db.settings({experimentalForceLongPolling:true,experimentalAutoDetectLongPolling:false,useFetchStreams:false,merge:true}) }catch(e){ console.warn('settings',e.message) }
  if(CFG.emu){ db.useEmulator('127.0.0.1',8085); if(auth) auth.useEmulator('http://127.0.0.1:9099',{disableWarnings:true}) }
  const now=()=>firebase.firestore.FieldValue.serverTimestamp(), TS=firebase.firestore.Timestamp, ms=t=>t&&t.toMillis?t.toMillis():0;
  const lg=k=>{ try{ return localStorage.getItem(k) }catch(e){ return null } }, ls=(k,v)=>{ try{ localStorage.setItem(k,v) }catch(e){} }, ld=k=>{ try{ localStorage.removeItem(k) }catch(e){} };
  let VID='', USER=null, ROLE='manager', BLOCKED=false; const userReady=auth?new Promise(r=>{ const un=auth.onAuthStateChanged(u=>{ un(); r(u) }) }):Promise.resolve(null);
  async function venueId(){ if(VID) return VID; const u=USER||(auth&&auth.currentUser)||await userReady; if(!u) return ''; const d=await db.collection('users').doc(u.uid).get(); if(VID) return VID; /* המשרד כבר נפתח מהעותק שבמחשב. שינוי תפקיד או חסימה: watchMe */ const x=d.exists?d.data():{}; ROLE=roleOf(x); BLOCKED=!!x.off; VID=BLOCKED?'':x.venue||''; return VID }
  /* תפקיד: מנהל רואה הכול. איש מכירות לא מקבל מהשרת הוצאות, עלויות, פרסום וגיבויים. חשבון ישן בלי תפקיד הוא מנהל */
  const roleOf=x=>!x.role||x.role==='manager'?'manager':'sales', mgr=()=>ROLE==='manager', FINK=['mexps','mcosts','mads'], isFin=k=>FINK.includes(k);

  /* ---------- ערוצים בין אולם לזוג ---------- */
  const msgs=c=>db.collection('ch').doc(c).collection('msgs'), claimed=new Set();
  const write=(ref,o)=>db.runTransaction(async t=>{ t.set(ref,o) });
  let since={}; try{ since=JSON.parse(lg('chSince')||'{}') }catch(e){}
  async function claim(c){ if(claimed.has(c)) return; const v=await venueId(); if(!v) throw Object.assign(new Error('login'),{code:'permission-denied'});
    const ref=db.collection('ch').doc(c); try{ await write(ref,{v,at:now()}) }catch(e){ if(e.code!=='permission-denied') throw e; await ref.get({source:'server'}) /* כבר רשום על האולם הזה? אחרת נזרקת שגיאה */ } claimed.add(c) }
  /* הודעה אחת מהערוץ, עם הזמן של השרת */
  const one=(c,x,onMsg)=>{ const d=x.data(); let b; try{ b=CoupleSync.clean(JSON.parse(d.b)) }catch(e){ return } if(!b) return; b.from=d.from; b.at=ms(d.at); try{ onMsg(c,b) }catch(e){} };
  /* המשרד היה סגור וחיכו יותר מ-200 עדכונים: ההאזנה מביאה רק את 200 האחרונים, ולכן את הקודמים קוראים כאן, מהישן לחדש. בלי נקודת התחלה (מחשב חדש) עד 1,000 */
  async function older(c,from,before,onMsg){ let cur=null; for(let i=0;i<(from?25:5);i++){ let q=msgs(c).orderBy('at'); if(from) q=q.where('at','>',TS.fromMillis(from)); q=q.endBefore(before); if(cur) q=q.startAfter(cur); const s=await q.limit(200).get({source:'server'}); s.docs.forEach(x=>one(c,x,onMsg)); if(s.docs.length<200) return; cur=s.docs[s.docs.length-1] } }
  const isInfo=x=>{ const d=x.data(); return d.from==='venue'&&/"info":\{/.test(d.b) };
  async function back(c,cur,onMsg){ let L=[]; for(let i=0;i<10;i++){ const s=await msgs(c).orderBy('at').endBefore(cur).limitToLast(200).get({source:'server'}); L=s.docs.concat(L); if(s.docs.length<200||s.docs.some(isInfo)) break; cur=s.docs[0] } L.forEach(x=>{ if(x.data().from==='venue') one(c,x,onMsg) }) }
  const CH={
    /* עד איפה כבר טופל לפי התיק של הזוג, גם אם במחשב אחר */
    seen(c,at){ if(at>(since[c]||0)&&at<4e12) since[c]=at },
    listen(cids,onMsg,keep){ cids=(cids||[]).filter(Boolean); const subs={}, tm={}; let closed=false;
      const open=c=>{ let line=null; let q=msgs(c).orderBy('at'); if(keep&&since[c]) q=q.where('at','>',TS.fromMillis(since[c])); q=q.limitToLast(200);
        const take=s=>{ let top=0; s.docChanges().forEach(ch=>{ if(ch.type!=='added') return; const d=ch.doc.data(); let b; try{ b=CoupleSync.clean(JSON.parse(d.b)) }catch(e){ return } if(!b) return; b.from=d.from; if(keep) b.at=ms(d.at); /* שעון השרת. לפיו המשרד יודע מה כבר טופל, כי שעון של טלפון יכול לטעות */ try{ onMsg(c,b) }catch(e){} top=Math.max(top,ms(d.at)) });
          if(keep&&top>(since[c]||0)){ since[c]=top; ls('chSince',JSON.stringify(since)) } };
        const again=()=>{ if(!closed) tm[c]=setTimeout(()=>open(c),30000+Math.random()*30000) };
        /* כל 200 ההודעות שבחלון חדשות: אולי היו לפניהן עוד, למשל כשהמחשב היה סגור או ישן כל הלילה. קודם קוראים אותן, ורק אז את החלון.
           בצד הזוג: אם כולן של הזוג עצמו (למשל טלפון אחד הוסיף מאות מוזמנים והשני היה סגור), מחפשים לפניהן את העדכון האחרון של האולם */
        const gap=s=>s.docs.length>=200&&(keep?ms(s.docs[0].data().at)>(since[c]||0):!s.docs.some(isInfo)&&s.docChanges().filter(x=>x.type==='added').length>=200);
        subs[c]=q.onSnapshot(s=>{ if(!line&&!gap(s)) return take(s);
          const me=line=(line||Promise.resolve()).then(async()=>{ if(!closed&&gap(s)) await (keep?older(c,since[c]||0,s.docs[0],onMsg):back(c,s.docs[0],onMsg).catch(()=>{})); if(!closed) take(s) });
          me.then(()=>{ if(line===me) line=null },()=>{ if(subs[c]&&!closed){ subs[c](); delete subs[c]; again() } }) },again) };
      cids.forEach(open);
      return { close(){ closed=true; Object.values(subs).forEach(f=>f()); Object.values(tm).forEach(clearTimeout) }, key:cids.slice().sort().join(',') } },
    async find(c){ let q=msgs(c).orderBy('at','desc').limit(200), out=[]; for(let i=0;i<20;i++){ const s=await q.get({source:'server'}); const L=s.docs.map(x=>{ const d=x.data(); let b={}; try{ b=CoupleSync.clean(JSON.parse(d.b))||{} }catch(e){} b.from=d.from; return b }).reverse(); out=L.filter(x=>x.from==='venue').concat(out); if(s.docs.length<200||out.some(x=>x.pack||x.mv||x.off)) break; q=msgs(c).orderBy('at','desc').startAfter(s.docs[s.docs.length-1]).limit(200) } return out },
    /* חיבור מחדש לשרת אחרי שהדף היה ברקע */
    async wake(){ await db.disableNetwork(); await db.enableNetwork() },
    /* בדיקה חד פעמית של ערוץ שלא בהאזנה קבועה (אולם עם הרבה זוגות) */
    async poll(c,onMsg){ let q=msgs(c).orderBy('at'); if(since[c]) q=q.where('at','>',TS.fromMillis(since[c])); const from=since[c]||0, s=await q.limitToLast(200).get({source:'server'}); let top=0; if(s.docs.length>=200) await older(c,from,s.docs[0],onMsg);
      s.docs.forEach(x=>{ const d=x.data(); let b; try{ b=CoupleSync.clean(JSON.parse(d.b)) }catch(e){ return } if(!b) return; b.from=d.from; b.at=ms(d.at); try{ onMsg(c,b) }catch(e){} top=Math.max(top,ms(d.at)) });
      if(top>(since[c]||0)){ since[c]=top; ls('chSince',JSON.stringify(since)) } },
    async pub(c,obj){ if(obj.from==='venue') await claim(c); if(obj.claim) return; await write(msgs(c).doc(),{from:obj.from,b:JSON.stringify(obj),at:now()}) },
    async fetchMsgs(c){ const s=await msgs(c).orderBy('at').limitToLast(200).get({source:'server'}); return s.docs.map(x=>{ const d=x.data(); let b={}; try{ b=CoupleSync.clean(JSON.parse(d.b))||{} }catch(e){} b.from=d.from; return b }) }
  };

  /* ---------- חוזים לחתימה דיגיטלית ----------
     sig/{id}: {v, at, j (החוזה כטקסט JSON), h (SHA-256 של j), n (כמה חותמים), void}
     sig/{id}/p/{1|2}: {at, j (פרטי החותם), h (אותו h, כדי שהחתימה קשורה לנוסח הזה בדיוק), img (תמונת החתימה)} */
  const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
  const rid=()=>{ const A='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', r=crypto.getRandomValues(new Uint8Array(32)); return Array.from(r,x=>A[x%A.length]).join('') };
  const sig=id=>db.collection('sig').doc(id);
  const pid=i=>String(i+1).padStart(3,'0'), okImg=d=>/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d||'');
  /* קבצי החוזה של האולם: venues/{אולם}/files/{קובץ}/p/{עמוד}. רק האולם עצמו יכול לקרוא */
  const FILES={ col:async id=>{ const v=await venueId(); if(!v) throw Object.assign(new Error('login'),{code:'permission-denied'}); return db.collection('venues').doc(v).collection('files').doc(id).collection('p') },
    async put(pages,step){ const id=rid(), c=await FILES.col(id); for(let i=0;i<pages.length;i++){ if(step) step(i+1,pages.length); await write(c.doc(pid(i)),{at:now(),d:pages[i]}) } return id },
    async get(id){ const s=await (await FILES.col(id)).get({source:'server'}); return s.docs.slice().sort((a,b)=>a.id<b.id?-1:1).map(x=>x.data().d).filter(okImg) } };
  const SIG={
    sha,
    /* pages: עמודי החוזה כתמונות. הקוד של כל עמוד כתוב בתוך j, ולכן החתימה קשורה בדיוק לעמודים האלה */
    async create(doc,n,pages,step){ const v=await venueId(); if(!v) throw Object.assign(new Error('login'),{code:'permission-denied'}); const id=rid(), j=JSON.stringify(doc), h=await sha(j);
      await write(sig(id),{v,at:now(),j,h,n:n===1?1:2,void:false}); 
      try{ for(let i=0;i<(pages||[]).length;i++){ if(step) step(i+1,pages.length); await write(sig(id).collection('f').doc(pid(i)),{at:now(),d:pages[i]}) } }
      catch(e){ try{ await sig(id).update({void:true}) }catch(x){} throw e } /* שליחה שנקטעה באמצע לא נשארת פתוחה לחתימה */
      return {id,h} },
    /* קריאת העמודים ובדיקה שכל אחד הוא בדיוק העמוד שנשלח */
    async pages(id,hs){ const s=await sig(id).collection('f').get({source:'server'}), m={}; s.docs.forEach(x=>{ m[x.id]=x.data().d }); const out=[];
      for(let i=0;i<hs.length;i++){ const d=m[pid(i)]; if(!okImg(d)||await sha(d)!==hs[i]) throw Object.assign(new Error('page'),{code:'page'}); out.push(d) } return out },
    void(id){ return sig(id).update({void:true}) },
    /* קריאת חוזה ובדיקה שהנוסח לא שונה */
    async get(id){ const d=await sig(id).get({source:'server'}); if(!d.exists) return null; const x=d.data(); let doc=null; try{ doc=JSON.parse(x.j) }catch(e){}
      return {doc,h:x.h,n:x.n,void:!!x.void,at:ms(x.at),ok:!!doc&&await sha(x.j)===x.h} },
    /* רק המקומות 1 ו-2 הם חתימות. שם אחר, כמו 01, לא נספר */
    async signs(id){ const s=await sig(id).collection('p').get({source:'server'}); return s.docs.filter(x=>/^[12]$/.test(x.id)).map(x=>{ const d=x.data(); let p={}; try{ p=JSON.parse(d.j) }catch(e){} return {n:+x.id,at:ms(d.at),h:d.h,img:d.img,p} }).sort((a,b)=>a.n-b.n) },
    watch(id,cb){ return sig(id).collection('p').onSnapshot(s=>{ cb(s.docs.filter(x=>/^[12]$/.test(x.id)).map(x=>{ const d=x.data(); let p={}; try{ p=JSON.parse(d.j) }catch(e){} return {n:+x.id,at:ms(d.at),p} })) },()=>{}) },
    /* חתימה במקום הפנוי הראשון. אם מישהו חתם באותו רגע, עוברים למקום הבא.
       mine: החתימה שלי כבר שם. היא נשמרה והאישור לא חזר, כי הרשת נפלה באותו רגע. בלי הבדיקה הזו אותו אדם נרשם גם במקום של בן הזוג */
    async sign(id,h,p,img,max){ const mine=x=>{ try{ const q=JSON.parse(x.data().j); return q.tz===p.tz&&q.name===p.name }catch(e){ return false } };
      for(let n=1;n<=max;n++){ const ref=sig(id).collection('p').doc(String(n)); const ex=await ref.get({source:'server'}); if(ex.exists){ if(mine(ex)) return n; continue }
        try{ await ref.set({at:now(),j:JSON.stringify(p),h,img}); return n }catch(e){ if(e.code!=='permission-denied') throw e; const again=await ref.get({source:'server'}); if(!again.exists) throw e; if(mine(again)) return n } }
      throw Object.assign(new Error('full'),{code:'full'}) }
  };

  /* ---------- זיכרון מקומי (IndexedDB), כדי שהמשרד יעבוד גם כשאין רשת ---------- */
  const idb=new Promise(r=>{ try{ const q=indexedDB.open('ulam-office',1); q.onupgradeneeded=()=>q.result.createObjectStore('kv'); q.onsuccess=()=>r(q.result); q.onerror=()=>r(null) }catch(e){ r(null) } });
  const kv=async(mode,f)=>{ const d=await idb; if(!d) return null; return new Promise(r=>{ const t=d.transaction('kv',mode), q=f(t.objectStore('kv')); t.oncomplete=()=>r(q.result); t.onerror=t.onabort=()=>r(null) }) };

  /* ---------- תמונות של מנות: pic/{קוד}. קבועות, ולכן נשמרות במכשיר ולא נטענות שוב ---------- */
  const pdb=new Promise(r=>{ try{ const q=indexedDB.open('ulam-pics',1); q.onupgradeneeded=()=>q.result.createObjectStore('p'); q.onsuccess=()=>r(q.result); q.onerror=()=>r(null) }catch(e){ r(null) } });
  const pkv=async(mode,f)=>{ const d=await pdb; if(!d) return null; return new Promise(r=>{ const t=d.transaction('p',mode), q=f(t.objectStore('p')); t.oncomplete=()=>r(q.result); t.onerror=t.onabort=()=>r(null) }) };
  const PICS={ async save(d){ const v=await venueId(); if(!v) throw Object.assign(new Error('login'),{code:'permission-denied'}); const id=rid().slice(0,20); await write(db.collection('pic').doc(id),{v,at:now(),d}); return id },
    async get(id){ const c=await pkv('readonly',s=>s.get(id)); if(okImg(c)) return c; const s=await db.collection('pic').doc(id).get(), d=s.exists?s.data().d:''; if(!okImg(d)) return ''; pkv('readwrite',s=>s.put(d,id)); return d } };

  /* ---------- הנתונים כרשומות קטנות: ליד, יום ביומן, סיור ---------- */
  const EMPTY=()=>({leads:[],cal:{},tours:[],nid:1,tid:1});
  const noFin=o=>{ if(o) FINK.forEach(k=>{ delete o[k.slice(1)] }); return o };
  function flat(D){ const o={}; (D.leads||[]).forEach(l=>o['l'+l.id]=JSON.stringify(l)); Object.keys(D.cal||{}).forEach(k=>o['c'+k]=JSON.stringify(D.cal[k])); (D.tours||[]).forEach(t=>o['t'+t.id]=JSON.stringify(t));
    Object.keys(D).forEach(k=>{ if(!/^(leads|cal|tours|nid|tid|_.*)$/.test(k)&&D[k]!==undefined&&(mgr()||!isFin('m'+k))) o['m'+k]=JSON.stringify(D[k]) }); return o }
  const isO=x=>x&&typeof x==='object'&&!Array.isArray(x), eq=(a,b)=>{ if(a===b) return true; if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b)) return false; const ks=o=>Object.keys(o).filter(k=>o[k]!==undefined), A=ks(a); return A.length===ks(b).length&&A.every(k=>eq(a[k],b[k])) };
  /* עדכון במקום, כדי שחלון פתוח ימשיך לעבוד על אותו ליד.
     סדר השדות מועתק גם הוא: אחרת שני מחשבים עם אותם נתונים בסדר שונה כותבים זה על זה בלי סוף, והמסך קופץ */
  function patch(t,s){ if(Array.isArray(t)){ t.length=s.length; s.forEach((v,i)=>{ if(t[i]&&typeof t[i]==='object'&&v&&typeof v==='object'&&Array.isArray(t[i])===Array.isArray(v)) patch(t[i],v); else t[i]=v }); return t }
    Object.keys(t).forEach(k=>{ if(!(k in s)) delete t[k] }); Object.keys(s).forEach(k=>{ const a=t[k], v=s[k]; if(a&&typeof a==='object'&&v&&typeof v==='object'&&Array.isArray(a)===Array.isArray(v)) patch(a,v); else t[k]=v });
    const o=Object.keys(s); if(Object.keys(t).some((k,i)=>k!==o[i])) o.forEach(k=>{ const v=t[k]; delete t[k]; t[k]=v }); return t }
  /* רשומה מהענן נכתבת על ידי כל עובד של האולם. מזהים, תאריכים וסוגים נכנסים לקוד של הדף, ולכן מנוקים כאן מתווים שיכולים להפוך לקוד. טקסט חופשי לא משתנה */
  const IDK=/^(id|lead|ev|date|due|at|on|ts|stage|type|time|auto|msg|exp|holdExp|cid|start|end|chup|state|app|tel)$/;
  function safe(v,k){ if(typeof v==='string') return IDK.test(k||'')?v.replace(/[<>"`]/g,''):v; if(v&&typeof v==='object') Object.keys(v).forEach(x=>{ v[x]=safe(v[x],Array.isArray(v)?k:x) }); return v }
  /* רשומה שהמשרד לא היה כותב (לא JSON, לא במבנה הנכון, או בשם של רשימה שלמה) לא נכנסת. כך רשומה אחת לא מפילה את המשרד ולא מוחקת את הלידים */
  const J=s=>{ try{ return s?JSON.parse(s):undefined }catch(e){} }, sane=d=>!!isO(d)&&Array.isArray(d.leads)&&(d.tours===undefined||Array.isArray(d.tours))&&(d.cal===undefined||!!isO(d.cal));
  const fits=(k,id,v)=>k[0]==='c'?isO(v)&&/^\d{4}-\d\d-\d\d$/.test(id):/[<>"'`]/.test(id)?false:k[0]==='l'||k[0]==='t'?isO(v)&&String(v.id)===id:!/^(leads|cal|tours|nid|tid|_.*|constructor|prototype)$/.test(id);
  function put(D,k,j){ const id=k.slice(1); let v; if(j!==undefined){ v=J(j); if(v===undefined||!fits(k,id,v=safe(v))) return }
    if(k[0]==='l'||k[0]==='t'){ const a=k[0]==='l'?D.leads:D.tours, i=a.findIndex(x=>String(x.id)===id); if(v===undefined){ if(i>=0) a.splice(i,1) } else if(i>=0) patch(a[i],v); else { let n=a.length; while(n&&a[n-1].id>v.id) n--; a.splice(n,0,v) } }
    else { const o=k[0]==='c'?D.cal:D; if(v===undefined) delete o[id]; else if(isO(o[id])&&isO(v)) patch(o[id],v); else o[id]=v } }
  /* מיזוג כששני מחשבים שינו את אותה רשומה: כל שינוי נשמר, ורק באותו שדה בדיוק המחשב הזה קובע */
  /* כששני עובדים שינו את אותו שדה לערכים שונים, המחשב הזה קובע (כמו קודם), אבל השדה נרשם ב-CONF והעובד רואה את שתי הגרסאות ויכול להחליט */
  const CONF=[]; let confT=null;
  /* שדות שהמערכת כותבת לבד (זמני עדכון וסימוני שליחה): אין מה להחליט, לוקחים את המאוחר */
  const AUTO=new Set(['last','mts','mta','infoAt','pubAt','infoSig','infoS','chOk','vkOk','vsig','active']);
  function m3(b,l,r,P,K){ if(eq(l,b)||eq(l,r)) return r; if(eq(r,b)) return l;
    if(P&&P.length&&AUTO.has(P[P.length-1])) return typeof l==='number'&&typeof r==='number'?Math.max(l,r):r;
    if(P&&P.indexOf('tv')>=0&&typeof l==='number'&&typeof r==='number') return Math.abs(l)>=Math.abs(r)?l:r; /* בחירות מהטעימות: השינוי המאוחר קובע */
    if(isO(l)&&isO(r)){ const B=isO(b)?b:{}, o={}; new Set(Object.keys(r).concat(Object.keys(l))).forEach(k=>{ const v=m3(B[k],l[k],r[k],P===undefined?undefined:P.concat([k]),K); if(v!==undefined) o[k]=v }); return o }
    if(Array.isArray(l)&&Array.isArray(r)){ const id=x=>x&&typeof x==='object'&&x.id!==undefined?'#'+x.id:JSON.stringify(x), mp=a=>new Map((Array.isArray(a)?a:[]).map(x=>[id(x),x])), B=mp(b), L=mp(l), R=mp(r), o=[];
      /* רשומה בתוך מערך מזוהה לפי מזהה יציב (#id), כך שהתנגשות בשדה שלה נרשמת עם הנתיב המלא. מחיקה מול שינוי נרשמת גם היא */
      const sub=k=>P===undefined?undefined:P.concat([k]), note=(k,x,del)=>{ if(K&&P&&k[0]==='#'&&!CONF.some(c=>c.k===K&&c.p.join('.')===sub(k).join('.'))) CONF.push({k:K,p:sub(k),mine:del==='mine'?'נמחק':'שונה',theirs:del==='mine'?'שונה':'נמחק',del,item:x}) };
      l.forEach(x=>{ const k=id(x); if(R.has(k)) o.push(m3(B.get(k),x,R.get(k),sub(k),K)); else if(!B.has(k)||!eq(B.get(k),x)){ o.push(x); if(B.has(k)) note(k,x,'theirs') } }); r.forEach(x=>{ const k=id(x); if(!L.has(k)&&!B.has(k)) o.push(x); else if(!L.has(k)&&B.has(k)&&!eq(B.get(k),x)) note(k,x,'mine') });
      if(o.length&&o.every(x=>x&&x.ts)) o.sort((x,y)=>y.ts-x.ts); return o }
    if(K&&P&&P.length&&!eq(l,r)&&!eq(b,l)&&!eq(b,r)&&typeof l!=='object'&&typeof r!=='object'&&!CONF.some(c=>c.k===K&&c.p.join('.')===P.join('.'))) CONF.push({k:K,p:P,mine:l,theirs:r});
    return l }

  /* ---------- שמירה בענן ---------- */
  const ST={state:'load',err:'',base:{},last:0,lastF:0,mig:0,busy:false,again:false,tries:0,backup:0}; let APP=null, D=null, un=null, pT=null, lT=null;
  /* fin: רק מנהל קורא וכותב. נפרד מ-rec, כי שם כל עובד של האולם רואה הכול */
  const fins=()=>db.collection('venues').doc(VID).collection('fin'), refOf=k=>(isFin(k)?fins():recs()).doc(k);
  const recs=()=>db.collection('venues').doc(VID).collection('rec'), baks=()=>db.collection('venues').doc(VID).collection('backups');
  const setState=(s,e)=>{ if(s==='ok'&&ST.bad){ s='off'; e='invalid-argument' } /* יש רשומה שהענן דחה: לא מראים שהכול נשמר */ ST.state=s; ST.err=e||''; const b=document.getElementById('acct'); if(b){ b.innerHTML=acctBtn(); b.title=SAY[s] } };
  const keepNow=()=>kv('readwrite',s=>s.put({uid:USER.uid,mail:USER.email||'',vid:VID,D:JSON.parse(JSON.stringify(D)),base:ST.base,last:ST.last,lastF:ST.lastF,mig:ST.mig,role:ROLE},'office'));
  const keepLocal=()=>{ clearTimeout(lT); lT=setTimeout(()=>{ lT=null; if(D) keepNow() },400) };
  const dirtyKeys=()=>{ const f=flat(D), ks=[]; Object.keys(f).forEach(k=>{ if(f[k]!==ST.base[k]) ks.push(k) }); Object.keys(ST.base).forEach(k=>{ if(!(k in f)) ks.push(k) }); return {f,ks} };
  /* מעצור: אותה רשומה שנכתבת שוב ושוב (מעל 10 פעמים בדקה) נשמרת לאט יותר, עד פעם בחצי דקה. מגן על המסך ועל מכסת הענן */
  const HOT={}, slow=()=>{ const t=Date.now()-60000; let n=0; Object.keys(HOT).forEach(k=>{ HOT[k]=HOT[k].filter(x=>x>t); if(!HOT[k].length) delete HOT[k]; else n=Math.max(n,HOT[k].length) }); return n<=10?700:Math.min(30000,1000*Math.pow(2,n-10)) };
  /* פיזור אקראי: אחרי תקלה, כל האולמות לא חוזרים לענן באותה שנייה */
  const jit=n=>Math.round(n*(.7+Math.random()*.6));
  function dirty(){ if(!D) return; D._t=Date.now(); keepLocal(); if(ST.state==='ok'||ST.state==='wait') setState('wait'); clearTimeout(pT); pT=setTimeout(push,slow()) }
  const dateHe=k=>k.split('-').reverse().join('.');
  async function push(){ if(ST.busy){ ST.again=true; return } const {f,ks}=dirtyKeys(); if(!ks.length){ if(ST.state!=='off'||ST.bad){ ST.bad=0; setState('ok') } return }
    ST.busy=true; setState('save'); const mute=setTimeout(()=>{ if(ST.busy&&ST.state==='save') setState('off','slow'); heal() },12000); let clash=[]; const B0=Object.assign({},ST.base); /* הבסיס של אותו רגע: אם עדכון מגיע תוך כדי, הוא ממוזג ולא נדרס */
    ks.forEach(k=>{ const h=HOT[k]=(HOT[k]||[]).filter(t=>t>Date.now()-60000); h.push(Date.now()) });
    /* רשומה שהענן דוחה (למשל גדולה מדי) לא עוצרת את כל השאר: מחלקים לחצאים עד שהיא נשארת לבד, ורק היא מחכה */
    const Q=[]; let bad=null, nb=0, good=0; for(let i=0;i<ks.length;i+=100) Q.push(ks.slice(i,i+100));
    try{ while(Q.length){ const part=Q.shift(); let done;
        try{ await db.runTransaction(async t=>{ done=[]; const ds=await Promise.all(part.map(k=>t.get(refOf(k))));
          ds.forEach((d,n)=>{ const k=part[n], mine=f[k], b=B0[k], srv=d.exists&&!d.data().del?d.data().j:undefined; let v=mine;
            if(srv!==b&&srv!==mine){ /* מחשב אחר שינה בינתיים */
              if(k[0]==='c'&&srv!==undefined){ done.push({k,v:srv,mine,clash:(J(srv)||{}).lead!==(J(mine)||{}).lead}); return }
              if(mine===undefined) v=srv; else if(srv!==undefined) v=JSON.stringify(m3(J(b),J(mine),J(srv),[],k)) }
            if(v!==srv) t.set(d.ref,{j:v===undefined?'':v,del:v===undefined,at:now()}); done.push({k,v,mine}) }) }) }
        catch(e){ if(!/^(invalid-argument|permission-denied)$/.test(e.code)||(++nb>30&&!good)) throw e; bad=e; if(part.length>1){ const h=part.length>>1; Q.unshift(part.slice(0,h),part.slice(h)) } continue }
        good++;
        const cur=flat(D); done.forEach(x=>{ if(x.v===undefined) delete ST.base[x.k]; else ST.base[x.k]=x.v;
          if(x.v!==x.mine){ const c=cur[x.k]; if(c===x.mine) put(D,x.k,x.v); else if(c!==undefined&&x.v!==undefined) put(D,x.k,JSON.stringify(m3(x.mine&&JSON.parse(x.mine),JSON.parse(c),JSON.parse(x.v),[],x.k))); APP.changed() }
          if(x.clash&&x.mine!==undefined){ clash.push(dateHe(x.k.slice(1))); try{ if(APP.dateClash) APP.dateClash(JSON.parse(x.mine).lead,x.k.slice(1),JSON.parse(x.v).lead) }catch(e){} } }) }
      ST.bad=bad?1:0; if(bad) throw bad;
      ST.tries=0; setState(ST.again?'wait':'ok'); showConf() }
    catch(e){ ST.tries++; setState(e.code==='permission-denied'?'denied':'off',e.code||e.message); clearTimeout(pT); pT=setTimeout(push,jit(Math.min(60000,3000*ST.tries))); heal() }
    ST.busy=false; clearTimeout(mute); keepLocal(); if(ST.again){ ST.again=false; clearTimeout(pT); pT=setTimeout(push,Math.max(100,slow()-600)) }
    if(clash.length) APP.sheet('<h3>התאריך כבר נתפס</h3><p class="lead2">במחשב אחר של האולם כבר תפסו את '+clash.join(', ')+'. היומן מציג את הרישום הראשון. כדאי לבדוק את הליד ולתאם מועד אחר.</p><div class="acts"><button class="btn" data-close>הבנתי</button></div>') }
  /* פעם אחת לכל אולם: הוצאות ופרסום שנשמרו במקום הישן עוברים למקום של המנהל, ונמחקים מהישן באותה פעולה */
  /* תקלה פנימית של ספריית הענן (INTERNAL ASSERTION FAILED) עוצרת אותה לגמרי, ושום שמירה לא תצליח עד שהדף נטען מחדש. halted בודק את זה בלי לפנות לרשת.
     קודם נשמר במחשב כל מה שעל המסך, והדף נטען מחדש לבד כשיש רשת, אין חלון פתוח ולא כותבים. לא יותר מפעם ב-10 דקות. אם אי אפשר עכשיו, מופיע פס עם כפתור */
  let hurt=false, kept=true; const halted=()=>{ try{ db.waitForPendingWrites().catch(()=>{}); return false }catch(e){ return true } };
  async function fresh(byHand){ if(!D) return; clearTimeout(lT); clearTimeout(pT); kept=!!await Promise.race([keepNow(),new Promise(r=>setTimeout(r,5000))])||!dirtyKeys().ks.length; if(!kept&&!byHand) return;
    try{ sessionStorage.setItem('healAt',Date.now()); sessionStorage.setItem('vBack',JSON.stringify([view,coupleId,evTab])) }catch(e){} D=null; location.reload() }
  function healBar(){ if(document.getElementById('oldtab')) return; const b=document.createElement('div'); b.id='oldtab'; b.setAttribute('role','status'); b.style.cssText='position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:95;width:max-content;max-width:92vw;box-sizing:border-box;background:#14263d;color:#fff;font:500 .9rem/1.4 var(--sans);padding:10px 16px;border-radius:14px;display:flex;gap:12px;align-items:center;box-shadow:0 10px 30px rgba(0,0,0,.25)';
    b.innerHTML='<span>'+(kept?'השמירה בענן נעצרה. הכול שמור במחשב הזה, וצריך לרענן את הדף.':'השמירה בענן נעצרה, וגם במחשב הזה אי אפשר לשמור. כתבו בצד את השינויים האחרונים, ואז רעננו.')+'</span><button class="btn s" type="button">רענון</button>'; b.querySelector('button').onclick=()=>fresh(true); document.body.appendChild(b) }
  function heal(){ if(hurt||!halted()) return; hurt=true; let n=0, k=0; const el=i=>document.getElementById(i);
    setTimeout(async function go(){ if(!un){ setTimeout(go,3000); return } if(!D) return; setState('off','halt'); let last=0; try{ last=+sessionStorage.getItem('healAt')||0 }catch(e){}
      const free=()=>!!D&&!sheetOpen()&&!el('gate')&&!(typeof typing==='function'&&typing())&&Date.now()-last>6e5;
      const up=await within(fetch(location.pathname,{method:'HEAD',cache:'no-store'}),5000).then(r=>r.ok,()=>false); if(up&&free()) await fresh();
      if(!D) return; if(up&&++n>3&&!el('gate')) healBar(); setTimeout(go,++k>5?10000:3000) },1000) }
  addEventListener('unhandledrejection',e=>{ if(/INTERNAL ASSERTION/.test(String(e.reason&&e.reason.message||e.reason))) heal() });
  async function migrate(){ for(const k of FINK) await db.runTransaction(async t=>{ const a=await t.get(recs().doc(k)), b=await t.get(fins().doc(k)); if(!a.exists||a.data().del) return; const x=JSON.parse(a.data().j), y=b.exists&&!b.data().del?JSON.parse(b.data().j):undefined;
      t.set(fins().doc(k),{j:JSON.stringify(y===undefined?x:m3(undefined,x,y)),del:false,at:now()}); t.set(recs().doc(k),{j:'',del:true,at:now()}) }) }
  const uns={}; function pull(){ un=()=>Object.values(uns).forEach(f=>f()); return Promise.all([listen(false)].concat(mgr()?[listen(true)]:[])) }
  function listen(F){ const LK=F?'lastF':'last'; return new Promise((ok,no)=>{ let first=true; let q=(F?fins():recs()).orderBy('at'); if(ST[LK]) q=q.where('at','>',TS.fromMillis(ST[LK]-120000));
    uns[LK]=q.onSnapshot({includeMetadataChanges:true},s=>{ if(s.metadata.fromCache||!D){ return } let ch=false; const cur=flat(D);
      s.docChanges().forEach(c=>{ try{ if(c.type==='removed') return; const d=c.doc.data(), k=c.doc.id, v=d.del?undefined:d.j, b=ST.base[k], mine=cur[k]; ST[LK]=Math.max(ST[LK],ms(d.at)); if(isFin(k)!==F||v===b) return; ST.base[k]=v; if(v===undefined) delete ST.base[k];
        if(mine===v) return; ch=true; if(mine===b) put(D,k,v); else if(k[0]==='c'){ put(D,k,v); try{ const m=JSON.parse(mine), n=JSON.parse(v); if(m&&n&&m.lead!==n.lead&&APP.dateClash) APP.dateClash(m.lead,k.slice(1),n.lead) }catch(e){} } else if(mine!==undefined&&v!==undefined) put(D,k,JSON.stringify(m3(J(b),J(mine),J(v),[],k))) }catch(e){ console.warn('rec',c.doc.id) } });
      keepLocal(); if(first){ first=false; ok() } else if(ch){ APP.changed(); showConf() } if(ST.state==='off'||ST.state==='load') setState(ST.busy?'save':'ok') },
      e=>{ setState(e.code==='permission-denied'?'denied':'off',e.code); if(first) no(e); else setTimeout(()=>listen(F).catch(()=>{}),jit(30000)) }) }) }

  /* ---------- גיבוי יומי בענן. נשמר 30 יום, ואי אפשר לשנות אותו ---------- */
  const two=n=>String(n).padStart(2,'0'), dayId=d=>d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate());
  async function backup(why){ const d=new Date(), day=dayId(d), id=day+'-'+two(d.getHours())+two(d.getMinutes())+two(d.getSeconds()), ref=baks().doc(id), F=firebase.firestore.FieldPath.documentId();
    if(why==='day'&&(await baks().where(F,'>=',day).where(F,'<=',day+'-999999').get()).docs.some(x=>x.data().why==='day')) return; const c=JSON.parse(JSON.stringify(D)); delete c._t; const s=JSON.stringify(c), P=[]; for(let i=0;i<s.length;i+=250000) P.push(s.slice(i,i+250000));
    const all=P.map((j,i)=>[ref.collection('parts').doc(String(i)),{j,at:now()}]); /* קודם החלקים, ובסוף הרשומה הראשית: גיבוי שנקטע לא מופיע ברשימה */
    for(const [r,o] of all) await write(r,o); await write(ref,{at:now(),parts:P.length,leads:D.leads.length,why}) }
  async function daily(){ if(!mgr()) return; try{ if(D.leads.length) await backup('day'); ST.bakErr=''; ST.bakOk=Date.now(); const old=await baks().where('at','<',TS.fromMillis(Date.now()-31*864e5)).limit(10).get();
      for(const x of old.docs){ const ps=await x.ref.collection('parts').get(); const b=db.batch(); ps.forEach(y=>b.delete(y.ref)); b.delete(x.ref); await b.commit() } }catch(e){ ST.bakErr=e.code||e.message||'שגיאה'; console.warn('backup',e.code||e.message) } }
  async function restore(id){ const m=await baks().doc(id).get(); let s=''; for(let i=0;i<m.data().parts;i++) s+=(await baks().doc(id).collection('parts').doc(String(i)).get()).data().j; const R=JSON.parse(s);
    await backup('restore'); const a=flat(D), b=flat(R); Object.keys(a).forEach(k=>{ if(!(k in b)) put(D,k,undefined) }); Object.keys(b).forEach(k=>{ if(a[k]!==b[k]) put(D,k,b[k]) }); APP.changed(); dirty() }

  /* ---------- מסך הכניסה ---------- */
  const ERR={'auth/invalid-credential':'המייל או הסיסמה לא נכונים.','auth/wrong-password':'המייל או הסיסמה לא נכונים.','auth/user-not-found':'המייל או הסיסמה לא נכונים.','auth/invalid-email':'כתובת המייל לא תקינה.','auth/too-many-requests':'יותר מדי ניסיונות. חכו כמה דקות, או אפסו את הסיסמה.','auth/network-request-failed':'אין חיבור לאינטרנט. בדקו ונסו שוב.','auth/user-disabled':'החשבון הזה נחסם. פנו אלינו.'};
  const H=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  function gate(html){ let g=document.getElementById('gate'); if(!g){ g=document.createElement('div'); g.id='gate'; document.body.appendChild(g) } g.innerHTML='<div class="gbox">'+html+'</div>'; return g }
  function login(msg){ return new Promise(res=>{ const g=gate('<h1>'+H((window.VENUE&&VENUE.name)||'האולם')+'</h1><p>כניסה לצוות האולם</p><form novalidate><label for="g_m">מייל</label><input id="g_m" type="email" dir="ltr" autocomplete="username" required><label for="g_p">סיסמה</label><input id="g_p" type="password" dir="ltr" autocomplete="current-password" required><p class="gerr" id="g_e" role="alert">'+H(msg||'')+'</p><button class="btn pri" id="g_b" type="submit">כניסה</button><button class="glink" id="g_f" type="button">שכחתי סיסמה</button></form>');
    const $=i=>document.getElementById(i), say=(t,ok)=>{ $('g_e').textContent=t; $('g_e').classList.toggle('ok',!!ok) }; $('g_m').focus();
    g.querySelector('form').onsubmit=async e=>{ e.preventDefault(); const m=$('g_m').value.trim(), p=$('g_p').value; if(!m||!p){ say('צריך למלא מייל וסיסמה.'); return } $('g_b').disabled=true; say('');
      try{ res((await auth.signInWithEmailAndPassword(m,p)).user) }catch(x){ say(ERR[x.code]||'הכניסה לא הצליחה. נסו שוב.'); $('g_b').disabled=false; $('g_p').value=''; $('g_p').focus() } };
    $('g_f').onclick=async()=>{ const m=$('g_m').value.trim(); if(!m){ say('כתבו את המייל למעלה, ולחצו שוב.'); $('g_m').focus(); return } try{ auth.languageCode='he'; await auth.sendPasswordResetEmail(m) }catch(x){ if(x.code!=='auth/user-not-found'){ say(ERR[x.code]||'השליחה לא הצליחה. נסו שוב.'); return } } say('אם המייל רשום אצלנו, נשלח אליו קישור לבחירת סיסמה חדשה.',1) } }) }
  function pick(local){ return new Promise(res=>{ const g=gate('<h1>הענן של האולם עוד ריק</h1><p>'+(local?'במחשב הזה שמורים '+local.leads.length+' לידים. מה להעלות?':'איך להתחיל?')+'</p>'+(local?'<button class="btn pri" data-g="local">להעלות את הלידים מהמחשב הזה</button>':'')+'<button class="btn" data-g="empty">להתחיל ריק</button><button class="btn" data-g="demo">לטעון נתוני דוגמה</button>'); g.onclick=e=>{ const b=e.target.closest('[data-g]'); if(b){ g.onclick=null; res(b.dataset.g) } } }) }
  async function wipe(){ clearTimeout(lT); clearTimeout(pT); try{ if(un) un() }catch(e){} await kv('readwrite',s=>s.clear()); try{ ['oaiLog','oaiWho','vBack'].forEach(k=>sessionStorage.removeItem(k)) }catch(e){} ['officeData4','officePending','flowDraft','chSince','cloudUid','offerState','venueSecret'].concat(window.Offer&&Offer.KEY||[]).forEach(ld) }
  async function logout(force){ await push(); if(!force&&dirtyKeys().ks.length){ APP.sheet('<h3>יש שינויים שעוד לא נשמרו בענן</h3><p class="lead2">אין כרגע חיבור. אם תצאו עכשיו, השינויים האחרונים יימחקו מהמחשב הזה.</p><div class="acts"><button class="btn" data-close>להישאר</button><button class="btn s" data-acct="force">לצאת בכל זאת</button></div>'); return } D=null; await wipe(); if(!auth.currentUser) gate('<p>יוצאים…</p>'); await auth.signOut(); location.reload() }

  /* ---------- חשבון, מצב שמירה וגיבויים ---------- */
  const SAY={load:'טוען…',wait:'ממתין לשמירה',save:'שומר…',ok:'נשמר בענן',off:'אין חיבור. נשמר במחשב',denied:'השמירה בענן נחסמה'};
  const acctBtn=()=>'<span class="ai"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><i class="'+ST.state+'"></i></span><span class="at">'+(ST.state==='off'||ST.state==='denied'?'לא נשמר בענן':'חשבון')+'</span><span class="sr">, '+SAY[ST.state]+'</span>';
  async function acctSheet(){ if(!mgr()){ APP.sheet('<h3>חשבון</h3><p class="lead2">מחוברים בתור <bdi>'+H(USER.email)+'</bdi> · מכירות<br>'+SAY[ST.state]+'</p><div class="acts"><button class="btn s" data-acct="pass">החלפת סיסמה</button><button class="btn s" data-acct="out">יציאה</button></div>'); return }
    APP.sheet('<h3>חשבון וגיבוי</h3><p class="lead2">מחוברים בתור <bdi>'+H(USER.email)+'</bdi><br>'+SAY[ST.state]+(ST.bakErr?'<br><b style="color:#9A3B2C">הגיבוי האוטומטי האחרון נכשל ('+H(ST.bakErr)+'). שמרו גיבוי ידני.</b>':'')+'</p><div id="bk"><p class="lead2">טוען את רשימת הגיבויים…</p></div><div class="acts"><button class="btn" data-acct="team">עובדים והרשאות</button><button class="btn s" data-acct="file">הורדת גיבוי למחשב</button><button class="btn s" data-acct="pass">החלפת סיסמה</button><button class="btn s" data-acct="out">יציאה</button></div>');
    let h='<p class="lead2">אין חיבור, אי אפשר להציג גיבויים כרגע.</p>'; try{ const s=await baks().orderBy('at','desc').limit(40).get({source:'server'}); h=s.empty?'<p class="lead2">הגיבוי הראשון ייווצר אחרי שיהיו לידים.</p>':'<p class="lead2">הגיבוי המוצלח האחרון: '+(()=>{ const t=new Date(ms(s.docs[0].data().at)); return t.toLocaleDateString('he-IL')+' '+two(t.getHours())+':'+two(t.getMinutes()) })()+'. גיבוי אוטומטי כל יום, נשמר 30 יום.</p><ul class="bkl">'+s.docs.map(x=>{ const d=x.data(), t=new Date(ms(d.at)); return '<li><span>'+t.toLocaleDateString('he-IL')+' '+two(t.getHours())+':'+two(t.getMinutes())+' · '+(+d.leads||0)+' לידים'+(d.why==='restore'?' · לפני שחזור':'')+'</span><button class="btn s" data-acct="ask" data-id="'+H(x.id)+'">שחזור</button></li>' }).join('')+'</ul>' }catch(e){}
    const b=document.getElementById('bk'); if(b) b.innerHTML=h }
  /* ---------- עובדים והרשאות (מנהל בלבד, וגם השרת אוכף) ---------- */
  const users=()=>db.collection('users'), RN={manager:'מנהל',sales:'מכירות'};
  const TEAM={ async list(){ const s=await users().where('venue','==',VID).get({source:'server'}); return s.docs.map(x=>Object.assign({uid:x.id},x.data())) },
    /* חשבון חדש נוצר דרך חיבור נפרד, כדי שהמנהל יישאר מחובר. הסיסמה אקראית ואף אחד לא רואה אותה: העובד בוחר סיסמה מהקישור שבמייל */
    async add(name,mail,role){ mail=mail.toLowerCase(); const a=firebase.initializeApp(CFG,'mk'+Date.now()), au=a.auth(); try{ if(CFG.emu) au.useEmulator('http://127.0.0.1:9099',{disableWarnings:true}); await au.setPersistence('none'); const u=(await au.createUserWithEmailAndPassword(mail,rid())).user;
        try{ await users().doc(u.uid).set({venue:VID,role,name,mail,off:false,at:now()}) }catch(e){ await u.delete().catch(()=>{}); throw e } await au.signOut() }finally{ a.delete().catch(()=>{}) } },
    link(mail){ auth.languageCode='he'; return auth.sendPasswordResetEmail(mail) }, set:(uid,o)=>users().doc(uid).update(o) };
  const TERR={'auth/email-already-in-use':'כבר יש חשבון עם המייל הזה. צריך מייל אחר.','auth/invalid-email':'כתובת המייל לא תקינה.','auth/network-request-failed':'אין חיבור לאינטרנט. נסו שוב.','permission-denied':'רק מנהל יכול לשנות הרשאות.','auth/operation-not-allowed':'פתיחת חשבונות חדשים חסומה בהגדרות המערכת. פנו אלינו.','auth/admin-restricted-operation':'פתיחת חשבונות חדשים חסומה בהגדרות המערכת. פנו אלינו.'};
  let TL=[];
  async function teamSheet(){ if(!mgr()) return; APP.sheet('<h3>עובדים והרשאות</h3><p class="lead2">טוען…</p>'); try{ TL=await TEAM.list() }catch(e){ APP.sheet('<h3>עובדים והרשאות</h3><p class="lead2">לא הצלחנו לטעון את הרשימה. בדקו חיבור ונסו שוב.</p><div class="acts"><button class="btn s" data-close>סגירה</button></div>'); return }
    TL.sort((a,b)=>(b.uid===USER.uid)-(a.uid===USER.uid)||(!!a.off-!!b.off)||String(a.name||a.mail).localeCompare(String(b.name||b.mail),'he'));
    APP.sheet('<h3>עובדים והרשאות</h3><p class="lead2"><b>מנהל</b> רואה הכול. <b>מכירות</b> לא רואה את עמוד הכספים, הוצאות, עלויות, רווח וגיבויים. את המחיר והתשלומים של כל זוג הוא כן רואה.</p>'+TL.map(u=>{ const me=u.uid===USER.uid, r=roleOf(u); return '<div class="row" style="flex-wrap:wrap"><div class="tx"><b>'+H(u.name||(me?'החשבון שלכם':'חשבון בלי שם'))+(me&&u.name?' (אתם)':'')+'</b><small><bdi>'+H(u.mail||(me?USER.email:'המייל יופיע אחרי הכניסה הבאה'))+'</bdi></small></div><span class="tag '+(u.off?'b':r==='sales'?'w':'')+'">'+(u.off?'חסום':RN[r])+'</span>'+(me?'':'<button class="btn s" data-acct="tedit" data-id="'+H(u.uid)+'">שינוי</button>')+'</div>' }).join('')+
      '<div class="acts"><button class="btn" data-acct="tnew">הוספת עובד</button><button class="btn s" data-close>סגירה</button></div><p class="lead2" style="margin-top:14px">כמה אנשים נכנסים עם אותו חשבון? פתחו לכל אחד כניסה משלו, ואז החליפו את הסיסמה של החשבון המשותף. עד אז הוא נשאר מנהל.</p>') }
  const roleSel=r=>'<label class="fld"><span>תפקיד</span><select id="tm_r">'+['sales','manager'].map(k=>'<option value="'+k+'"'+(k===r?' selected':'')+'>'+RN[k]+'</option>').join('')+'</select></label>';
  const teamNew=()=>APP.sheet('<h3>הוספת עובד</h3><p class="lead2">העובד יקבל מייל עם קישור לבחירת סיסמה.</p><label class="fld"><span>שם *</span><input id="tm_n" maxlength="60"></label><label class="fld"><span>מייל *</span><input id="tm_m" type="email" dir="ltr" autocomplete="off"></label>'+roleSel('sales')+'<small class="ferr" id="tm_e" role="alert"></small><div class="acts"><button class="btn" data-acct="tadd">פתיחת חשבון ושליחת מייל</button><button class="btn s" data-acct="team">חזרה</button></div>');
  const teamEdit=u=>APP.sheet('<h3>'+H(u.name||u.mail||'חשבון')+'</h3><p class="lead2"><bdi>'+H(u.mail||'')+'</bdi></p>'+(u.off?'<p class="lead2">החשבון חסום ואין לו גישה לנתונים.</p>':roleSel(roleOf(u)))+'<small class="ferr" id="tm_e" role="alert"></small><div class="acts">'+(u.off?'<button class="btn" data-acct="ton" data-id="'+H(u.uid)+'">ביטול החסימה</button>':'<button class="btn" data-acct="trole" data-id="'+H(u.uid)+'">שמירה</button><button class="btn d" data-acct="toff" data-id="'+H(u.uid)+'">חסימת הגישה</button>')+(u.mail&&!u.off?'<button class="btn s" data-acct="tlink" data-id="'+H(u.uid)+'">שליחת קישור לסיסמה</button>':'')+'<button class="btn s" data-acct="team">חזרה</button></div>');
  async function teamAct(a,t){ const $=i=>document.getElementById(i), u=TL.find(x=>x.uid===t.dataset.id), err=x=>{ t.disabled=false; const e=$('tm_e'), s=TERR[x&&x.code]||'זה לא הצליח. בדקו חיבור ונסו שוב.'; if(e) e.textContent=s; else APP.toast(s) }; if(!mgr()) return;
    if(a==='team') return teamSheet(); if(a==='tnew') return teamNew(); if(a==='tedit') return u&&teamEdit(u);
    if(a==='tadd'){ const n=$('tm_n').value.trim(), m=$('tm_m').value.trim(), r=$('tm_r').value; if(!n||!/^\S+@\S+\.\S+$/.test(m)){ $('tm_e').textContent='צריך שם ומייל תקין.'; return } t.disabled=true; $('tm_e').textContent='';
      try{ await TEAM.add(n,m,r) }catch(x){ return err(x) } let sent=true; try{ await TEAM.link(m) }catch(x){ sent=false } APP.toast(sent?'✓ החשבון נפתח, והמייל נשלח':'החשבון נפתח, אבל המייל לא נשלח. אפשר לשלוח שוב מהכפתור "שינוי"'); return teamSheet() }
    if(!u) return; t.disabled=true; try{ if(a==='trole') await TEAM.set(u.uid,{role:$('tm_r').value}); else if(a==='toff') await TEAM.set(u.uid,{off:true}); else if(a==='ton') await TEAM.set(u.uid,{off:false,role:roleOf(u)}); else if(a==='tlink') await TEAM.link(u.mail) }catch(x){ return err(x) }
    APP.toast(a==='tlink'?'✓ המייל נשלח':a==='toff'?'✓ הגישה נחסמה':'✓ נשמר'); teamSheet() }
  /* המנהל שינה לי תפקיד או חסם אותי: המשרד נטען מחדש, ומה שאסור לראות נמחק מהמחשב */
  function watchMe(){ users().doc(USER.uid).onSnapshot({includeMetadataChanges:true},async s=>{ if(!D||s.metadata.fromCache||s.metadata.hasPendingWrites||!s.exists) return; const x=s.data();
      if(x.off||x.venue!==VID){ D=null; await wipe(); await auth.signOut(); location.reload(); return }
      if(roleOf(x)!==ROLE){ try{ await push() }catch(e){} D=null; location.reload(); return }
      if(!x.mail&&USER.email) users().doc(USER.uid).update({mail:USER.email}).catch(()=>{}) },()=>{}) }
  /* שני עובדים שינו את אותו שדה: מציגים את שתי הגרסאות. הגרסה של המחשב הזה נשמרה, ואפשר להחזיר את השנייה */
  let CONF_SHOWN=[];
  /* לא מחליפים חלונית פתוחה (אולי יש בה עריכה שלא נשמרה), ולא מאבדים התנגשויות: מציגים עד 8 והשאר נשארות בתור */
  const sheetOpen=()=>{ const s=document.getElementById('sheet'); return !!(s&&s.classList.contains('on')) };
  function showConf(){ if(!CONF.length||!APP||!D) return; clearTimeout(confT); confT=setTimeout(function go(){ if(!CONF.length) return; if(sheetOpen()){ confT=setTimeout(go,3000); return } const L=CONF.splice(0,8); CONF_SHOWN=L;
      const nm=c=>{ const id=c.k.slice(1), l=c.k[0]==='l'?(D.leads||[]).find(x=>String(x.id)===id):null; return l?l.names:(c.k[0]==='c'?'יומן '+id:c.k) }, fv=v=>H(v===undefined||v===''?'ריק':String(v)), pth=c=>c.p.map(s=>s[0]==='#'?'פריט '+s.slice(1):s).join(' › ');
      APP.sheet('<h3>שני עובדים שינו את אותו פרט</h3><p class="lead2">נשמרה הגרסה מהמחשב הזה. אפשר להחזיר את הגרסה השנייה בכל שורה.'+(CONF.length?' יש עוד '+CONF.length+' פרטים, הם יוצגו אחרי הסגירה.':'')+'</p>'+L.map((c,i)=>'<div class="row"><div class="tx"><b>'+H(nm(c))+' · '+H(pth(c))+'</b><small>הגרסה שלכם: '+fv(c.mine)+'</small><small>הגרסה השנייה: '+fv(c.theirs)+'</small></div><button class="btn s" data-conf="'+i+'">להחזיר את השנייה</button></div>').join('')+'<div class="acts"><button class="btn" data-close>הבנתי</button></div>'); if(CONF.length) confT=setTimeout(go,4000) },400) }
  document.addEventListener('click',e=>{ const t=e.target.closest&&e.target.closest('[data-conf]'); if(!t||!D) return; const c=CONF_SHOWN[+t.dataset.conf]; if(!c) return;
    const id=c.k.slice(1), rec=c.k[0]==='l'?(D.leads||[]).find(x=>String(x.id)===id):c.k[0]==='t'?(D.tours||[]).find(x=>String(x.id)===id):c.k[0]==='c'?D.cal[id]:null; if(!rec) return;
    const step=(o,k)=>o==null?o:(Array.isArray(o)&&typeof k==='string'&&k[0]==='#'?o.find(x=>x&&('#'+x.id)===k):o[k]);
    if(c.del){ const arr=c.p.slice(0,-1).reduce(step,rec), key=c.p[c.p.length-1]; if(!Array.isArray(arr)) return;
      if(c.del==='mine'){ if(!arr.some(x=>x&&('#'+x.id)===key)) arr.push(c.item) } else { const i=arr.findIndex(x=>x&&('#'+x.id)===key); if(i>=0) arr.splice(i,1) } }
    else { const o=c.p.slice(0,-1).reduce(step,rec); if(!o) return; o[c.p[c.p.length-1]]=c.theirs }
    t.disabled=true; t.textContent='הוחזרה'; APP.changed(); dirty() });
  document.addEventListener('click',async e=>{ const t=e.target.closest&&e.target.closest('[data-acct]'); if(!t||!D) return; const a=t.dataset.acct, id=t.dataset.id; if(/^t(eam|new|add|edit|role|off|on|link)$/.test(a)){ teamAct(a,t); return } if(!mgr()&&/^(file|ask|do)$/.test(a)) return;
    if(a==='open') acctSheet(); else if(a==='out') logout(); else if(a==='force') logout(true);
    else if(a==='pass'){ try{ auth.languageCode='he'; await auth.sendPasswordResetEmail(USER.email); APP.toast('נשלח אליכם מייל עם קישור להחלפת סיסמה') }catch(x){ APP.toast(ERR[x.code]||'השליחה לא הצליחה') } }
    else if(a==='file'){ const c=JSON.parse(JSON.stringify(D)); delete c._t; const l=document.createElement('a'); l.href=URL.createObjectURL(new Blob([JSON.stringify(c)],{type:'application/json'})); l.download='backup-'+dayId(new Date())+'.json'; l.click(); setTimeout(()=>URL.revokeObjectURL(l.href),5000); APP.toast('✓ הקובץ ירד. יש בו פרטי לקוחות, שמרו אותו במקום בטוח') }
    else if(a==='ask') APP.sheet('<h3>לחזור לגיבוי הזה?</h3><p class="lead2">הלידים, היומן והסיורים יחזרו למצב שהיה בגיבוי. לפני השחזור נשמר גיבוי של המצב הנוכחי, כך שאפשר לחזור ממנו.</p><div class="acts"><button class="btn" data-acct="do" data-id="'+H(id)+'">שחזור</button><button class="btn s" data-close>ביטול</button></div>');
    else if(a==='do'){ t.disabled=true; try{ await restore(id); APP.closeSheet(); APP.toast('✓ הנתונים שוחזרו') }catch(x){ t.disabled=false; APP.toast('השחזור לא הצליח. בדקו חיבור ונסו שוב') } } });

  /* ---------- הפעלת המשרד ---------- */
  /* רשת מחוברת שלא מעבירה כלום (קורה ב-WiFi של אולמות): בדיקת הכניסה של Google מחכה חצי דקה, והענן עוד עשר שניות.
     מי שנכנס במחשב הזה ולא יצא לא מחכה: המשרד נפתח מהעותק שבמחשב, כמו כשאין אינטרנט, והכול מתעדכן לבד כשהרשת עונה */
  const within=(p,n)=>Promise.race([p,new Promise((_,x)=>setTimeout(()=>x(new Error('slow')),n))]);
  async function office(app){ APP=app; gate('<p>טוען…</p>'); let msg='', stuck=false;
    try{ USER=await within(userReady,2500) }catch(e){ const L=await kv('readonly',s=>s.get('office')); if(!L||!L.D||L.uid!==lg('cloudUid')) USER=await userReady;
      else { stuck=true; USER={uid:L.uid,email:L.mail||''}; userReady.then(u=>{ if(u&&u.uid===L.uid) USER=u; else setTimeout(()=>{ D=null; location.reload() },600) }) } } /* התברר שהכניסה כבר לא בתוקף: חוזרים למסך הכניסה */
    for(;;){ if(!USER) USER=await login(msg); gate('<p>טוען את נתוני האולם…</p>');
      let L=await kv('readonly',s=>s.get('office')); if(L&&!sane(L.D)) L=null; /* עותק מקומי פגום לא נפתח. טוענים מהענן */ const mine=L&&L.D&&L.uid===USER.uid?L:null; let off=false;
      try{ await (mine?within(venueId(),stuck?300:4000):venueId()) }catch(e){ off=true; if(mine){ VID=mine.vid; ROLE=mine.role||'manager' } }
      if(!VID){ if(BLOCKED) await wipe(); if(!off) await auth.signOut(); USER=off?USER:null; msg=off?'':BLOCKED?'הגישה של החשבון הזה נחסמה. פנו למנהל האולם.':'החשבון הזה עוד לא מחובר לאולם. פנו אלינו.'; if(off){ gate('<h1>אין חיבור</h1><p>בדקו את האינטרנט ונסו שוב.</p><button class="btn pri" onclick="location.reload()">ניסיון נוסף</button>'); return } continue }
      /* השיחה עם העוזר שייכת למי שניהל אותה. משתמש אחר, או מנהל שהפך למכירות, מתחיל שיחה ריקה */
      try{ const w=USER.uid+'|'+ROLE; if(sessionStorage.getItem('oaiWho')!==w){ sessionStorage.removeItem('oaiLog'); if(window.OAI) OAI.set([]); sessionStorage.setItem('oaiWho',w) } }catch(e){}
      let old=null; try{ old=JSON.parse(lg('officeData4')||'null') }catch(e){} if(old&&!sane(old)) old=null;
      if(mine&&mine.vid===VID){ D=old&&lg('cloudUid')===USER.uid&&(old._t||0)>(mine.D._t||0)?old:mine.D; ST.base=mine.base; ST.last=mine.last; ST.lastF=mine.lastF||0; ST.mig=mine.mig||0; old=null } else { D=EMPTY(); if(lg('cloudUid')) old=null }
      if(!mgr()){ noFin(D); noFin(old); FINK.forEach(k=>{ delete ST.base[k] }); ST.lastF=0; ST.mig=0; ld('officeData4') }
      else if(!ST.mig&&!off) try{ await Promise.race([migrate(),new Promise((_,n)=>setTimeout(()=>n(new Error('slow')),8000))]); const f=flat(D); FINK.forEach(k=>{ if(f[k]===ST.base[k]) delete D[k.slice(1)]; delete ST.base[k] }); ST.mig=1 }catch(e){ console.warn('migrate',e.code||e.message) }
      ls('cloudUid',USER.uid);
      const p=pull(); p.catch(()=>{}); if(mine) await Promise.race([p.catch(()=>{}),new Promise(r=>setTimeout(r,off?300:4000))]); else try{ await Promise.race([p,new Promise((_,n)=>setTimeout(()=>n(new Error('slow')),25000))]) }catch(e){ ld('cloudUid'); gate('<h1>לא הצלחנו לטעון את הנתונים</h1><p>בדקו את האינטרנט ונסו שוב.</p><button class="btn pri" onclick="location.reload()">ניסיון נוסף</button>'); return }
      if(!mine&&!ST.last){ const w=await pick(old&&old.leads&&old.leads.length?old:null); const s=w==='local'?old:w==='demo'?APP.seed():EMPTY(); if(!mgr()) noFin(s); const f=flat(s); Object.keys(f).forEach(k=>put(D,k,f[k])) }
      else if(old){ /* היו כאן נתונים מלפני ההתחברות: לא נזרקים */ await kv('readwrite',s=>s.put(old,'before-login-'+Date.now())) }
      break }
    const b=document.createElement('button'); b.id='acct'; b.type='button'; b.dataset.acct='open'; b.innerHTML=acctBtn(); document.querySelector('aside').appendChild(b);
    document.getElementById('gate').remove(); APP.start(D); dirty(); watchMe(); addEventListener('offline',()=>setState('off')); addEventListener('online',()=>{ clearTimeout(pT); pT=setTimeout(push,300+Math.random()*3000) });
    addEventListener('beforeunload',e=>{ if(D&&(ST.state==='save'||ST.state==='wait')) e.preventDefault() }); document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden'&&D&&(ST.state==='wait'||ST.state==='off')){ clearTimeout(pT); push() } }); setTimeout(daily,5000); setInterval(()=>{ if(D) daily() },6*3600e3) }

  /* ---------- מה שהזוג ממלא באפליקציה: cp/{קוד הזוג} = {j, at}. {x:1} = הקישור הוחלף, והנתונים עברו לקישור החדש ---------- */
  const cpr=c=>db.collection('cp').doc(c);
  const KEEP={
    watch(c,cb){ let u=null, t=null, off=false; const go=()=>{ if(off) return; u=cpr(c).onSnapshot({includeMetadataChanges:true},s=>{ if(s.metadata.fromCache||s.metadata.hasPendingWrites) return; cb(s.exists?s.data().j:null) },()=>{ t=setTimeout(go,jit(60000)) }) }; go(); return ()=>{ off=true; clearTimeout(t); if(u) u() } },
    /* f(מה שבענן) מחזיר מה לכתוב, או כלום כשאין מה לשנות */
    async save(c,f){ let out; await db.runTransaction(async t=>{ const s=await t.get(cpr(c)); out=f(s.exists?s.data().j:null); if(out) t.set(cpr(c),{j:out,at:now()}) }); return out },
    /* האולם החליף קישור: הנתונים עוברים לקישור החדש, ונמחקים מהישן כדי שמי שמחזיק בו לא יראה אותם */
    async move(a,b){ if(!a||!b||a===b) return; const s=await cpr(a).get({source:'server'}); if(!s.exists) return; const j=s.data().j; if(j==='{"x":1}') return; await claim(b);
      await db.runTransaction(async t=>{ const n=await t.get(cpr(b)); if(!n.exists) t.set(cpr(b),{j,at:now()}) }); await write(cpr(a),{j:'{"x":1}',at:now()}) }
  };

  window.Cloud={ role:()=>ROLE, team:TEAM, keep:KEEP, ch:CH, sig:SIG, files:FILES, pics:PICS, office, dirty, who:()=>USER&&USER.email||'', conf:CONF, claim, st:ST, newId:()=>Date.now()*1000+Math.floor(Math.random()*1000), _:{m3,eq,flat,backup,restore,daily,push} };
})();
