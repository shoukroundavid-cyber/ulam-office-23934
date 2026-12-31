/* סנכרון בין האולם לאפליקציה של הזוג.
   מקומי: localStorage + BroadcastChannel (אותו מכשיר).
   בין מכשירים: השרת שלנו ב-Cloudflare (תיקיית server). לכל זוג יש ערוץ סודי (cid), וההודעות מכילות רק סטטוס ונתונים בסיסיים.
   האזנה: חיבור WebSocket אחד פתוח בזמן אמת לכל הערוצים. ההודעות נשמרות בשרת 60 יום.
   מעבר לשרת אחר: משנים רק את הקובץ הזה.
   סטטוסים: none | proposal (הזוג בהצעה) | approved (הזוג אישר) | closed (האולם הפעיל את הכנת האירוע) */
(function(){
  const K='coupleStatus', RANK={none:0,proposal:1,approved:2,closed:3}, BASE='https://ulam-sync.ulam-app.workers.dev/', PFX='ulam-';
  let mem='none', role='', cid='', acked=false, sub=null; const cbs=[];
  /* באתר האמיתי הכול עובר דרך הענן (cloud.js). אם הוא לא נטען, לא פונים לשרת הישן: האולם לא קורא אותו, וההודעה הייתה נעלמת */
  const web=()=>location.protocol==='https:'||+window.APPV>0;
  try{ cid=localStorage.getItem('coupleCid')||'' }catch(e){}
  let bound=false;

  /* האזנה לכמה ערוצים בבת אחת. onMsg(cid, body). מתחבר מחדש לבד, בלי לאבד הודעות. */
  function listen(cids, onMsg){
    if(window.Cloud) return Cloud.ch.listen(cids,onMsg,role==='venue');
    if(web()) return { close(){}, key:(cids||[]).filter(Boolean).slice().sort().join(',') };
    cids=(cids||[]).filter(Boolean); let ws=null, last='all', closed=false, timer=null, beat=null, heard=0, fails=0; const seen=new Set();
    const got=m=>{ if(!m||m.event!=='message'||seen.has(m.id)) return; seen.add(m.id); if(m.time) last=String(m.time); let b={}; try{ b=clean(JSON.parse(m.message))||{} }catch(x){ return } try{ onMsg(String(m.topic||'').slice(PFX.length),b) }catch(x){} };
    const topics=()=>cids.map(c=>PFX+c);
    const retry=s=>{ if(ws!==s) return; ws=null; clearInterval(beat); try{ s.close() }catch(x){} if(closed) return; fails++; clearTimeout(timer); timer=setTimeout(open,Math.min(60000,2000*fails*fails)) };
    const open=()=>{ if(closed||!cids.length||ws) return; let s;
      try{ s=new WebSocket(BASE.replace('http','ws')+'ws') }catch(x){ return } ws=s;
      s.onopen=()=>{ fails=0; heard=Date.now(); s.send(JSON.stringify({topics:topics(),since:last}));
        /* דופק: אם השרת לא עונה (למשל הטלפון היה ברקע), מתחברים מחדש */
        clearInterval(beat); beat=setInterval(()=>{ if(Date.now()-heard>70000) return retry(s); try{ s.send('ping') }catch(x){} },30000) };
      s.onmessage=e=>{ heard=Date.now(); if(e.data==='pong') return; try{ got(JSON.parse(e.data)) }catch(x){} };
      s.onclose=s.onerror=()=>retry(s);
    };
    const vis=()=>{ if(document.visibilityState!=='visible'||closed) return; if(ws&&ws.readyState===1&&Date.now()-heard>40000) retry(ws); if(!ws){ clearTimeout(timer); fails=0; open() } };
    document.addEventListener('visibilitychange',vis); addEventListener('online',vis);
    open();
    return { close(){ closed=true; clearTimeout(timer); clearInterval(beat); const s=ws; ws=null; try{ s&&s.close() }catch(x){} document.removeEventListener('visibilitychange',vis); removeEventListener('online',vis) },
             key:cids.slice().sort().join(',') };
  }

  /* ניקוי כל מה שמגיע מהרשת: בלי תווים שיכולים להפוך לקוד, ובאורך סביר */
  const SWAP={'<':'‹','>':'›','"':'״','`':'׳'};
  function clean(v,n){ n=n||0; if(typeof v==='string') return v.slice(0,4000).replace(/[<>"`]/g,c=>SWAP[c]); if(typeof v==='number') return isFinite(v)?v:0; if(typeof v==='boolean'||v==null) return v; if(n>6||typeof v!=='object') return null;
    if(Array.isArray(v)) return v.slice(0,300).map(x=>clean(x,n+1)); const o={}; Object.keys(v).slice(0,100).forEach(k=>{ if(/^[\w\u05D0-\u05EA -]{1,60}$/.test(k)&&k!=='__proto__') o[k]=clean(v[k],n+1) }); return o }
  /* מפתח האולם: סוד שנשמר רק במחשב של האולם. השרת מקבל הודעות בשם האולם רק עם המפתח של הערוץ */
  let vs=''; async function venueKey(c){ if(!vs){ try{ vs=localStorage.getItem('venueSecret')||'' }catch(e){} if(!vs){ vs=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join(''); try{ localStorage.setItem('venueSecret',vs) }catch(e){} } }
    const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(vs+'|'+c)); return Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,'0')).join('') }

  /* בחירות מהטעימות, מהטלפון השני של אותו זוג. השינוי המאוחר בכל מנה קובע (ראו tasting.js) */
  function taste(L){ try{ const o=JSON.parse(localStorage.getItem('tasteV')||'{}')||{}; (Array.isArray(L)?L:[]).forEach(x=>{ if(Array.isArray(x)&&typeof x[0]==='string'&&x[0]!=='__proto__'&&+x[1]&&Math.abs(x[1])>Math.abs(o[x[0]]||0)) o[x[0]]=+x[1] }); localStorage.setItem('tasteV',JSON.stringify(o)) }catch(e){} }

  /* דירוג שנשלח מהטלפון השני. המאוחר קובע (ראו after.js) */
  function rate(r){ try{ if(r&&+r.at>((JSON.parse(localStorage.getItem('rateV')||'null')||{}).at||0)) localStorage.setItem('rateV',JSON.stringify(r)) }catch(e){} }

  /* אומר ל-ulam-push שהאולם שמר משהו, כדי שהזוג יקבל התראה גם כשהאפליקציה סגורה. בלי תוכן: הוא קורא בעצמו מהענן */
  const poke=c=>{ const F=window.FBCFG; if(F) try{ const go=u=>fetch(u+'/poke',{method:'POST',body:JSON.stringify({cid:c}),keepalive:true}); go(F.push||'https://ulam-push.ulam-app.workers.dev').catch(()=>F.push||go('https://ulam-push.ulam-app.workers.dev:8443')).catch(()=>{}) }catch(e){} };

  const H={ok:0,fail:0,n:0,code:0};
  const S={
    rank:RANK,
    health:H,
    role(r){ role=r },
    cid(){ return cid },
    get(){ try{ return localStorage.getItem(K)||mem }catch(e){ return mem } },
    setLocal(v){ mem=v; try{ localStorage.setItem(K,v) }catch(e){} try{ new BroadcastChannel('couple').postMessage(v) }catch(e){} cbs.forEach(f=>{ try{ f(v) }catch(e){} }) },
    set(v){ S.setLocal(v); if(cid&&role==='couple'){ if(v==='approved') S.sure('s',{s:v}); else S.pub(cid,{s:v,from:'couple'}) } },
    /* אישור תפריט, כמות סופית, הושבה ואישור הצעה נשלחים פעם אחת. לכן הם נשמרים בטלפון עד שהענן אישר שהגיעו, ונשלחים שוב גם אחרי סגירת האפליקציה.
       k = סוג ההודעה. הודעה חדשה מאותו סוג מחליפה את הקודמת */
    sure(k,b){ const o=boxR(); o[k]={c:cid,b,n:Date.now()+Math.random()}; boxW(o); boxT=0; return (boxBusy?boxBusy.then(flush):flush()).then(()=>!boxR()[k]) },
    setCid(c){ cid=c||''; try{ if(cid) localStorage.setItem('coupleCid',cid); else localStorage.removeItem('coupleCid') }catch(e){} if(sub){ sub.close(); sub=null } acked=false; if(cid) S.start() },
    on(cb){ cbs.push(cb); if(bound) return; bound=true;
      addEventListener('storage',e=>{ if(e.key===K) cbs.forEach(f=>f(e.newValue||'none')) });
      try{ const b=new BroadcastChannel('couple'); b.onmessage=e=>cbs.forEach(f=>f(e.data)) }catch(e){}
      setInterval(()=>cbs.forEach(f=>f(S.get())),2000); },
    listen,
    normPhone(p){ let d=String(p||'').replace(/\D/g,''); if(d.indexOf('972')===0) d='0'+d.slice(3); return d },
    clean,
    /* שליחה */
    pub(c,obj){ obj.ts=Date.now(); const done=(ok,code)=>{ if(ok){ H.ok=Date.now(); H.n=0; H.code=0 } else { H.fail=Date.now(); H.n++; H.code=code||0 } return ok };
      if(window.Cloud) return Promise.race([Cloud.ch.pub(c,obj).then(()=>{ if(obj.from==='venue'&&(obj.info||obj.mv||obj.off)) poke(c); return done(true) },e=>done(false,e&&e.code==='permission-denied'?403:0)),new Promise(r=>setTimeout(()=>r(false),20000))]);
      if(web()) return Promise.resolve(done(false,0));
      const send=o=>fetch(BASE+PFX+c,{method:'POST',body:JSON.stringify(o)});
      try{ return (obj.from==='venue'?venueKey(c).then(vk=>send(Object.assign({},obj,{vk}))):send(obj)).then(r=>done(r.ok,r.status)).catch(()=>done(false,0)) }catch(e){ return Promise.resolve(done(false,0)) } },
    /* בדיקה חד פעמית של ערוץ (למשל בהקלדת קוד הפעלה) */
    /* שליחה עם ניסיונות חוזרים, למשל כשהזוג סורק לפני שהמשרד הספיק לרשום את ההצעה */
    async pubTry(c,obj){ for(let i=0;i<8;i++){ if(i) await new Promise(r=>setTimeout(r,3000*i)); if(await S.pub(c,Object.assign({},obj))) return true } return false },
    /* ההודעות האחרונות של האולם, עד ההצעה או החלפת הקישור, גם אם אחריהן היו מאות הודעות */
    find(c){ return window.Cloud&&Cloud.ch.find?Cloud.ch.find(c):S.fetchMsgs(c) },
    async fetchMsgs(c){ if(window.Cloud) return Cloud.ch.fetchMsgs(c); if(web()) throw new Error('not loaded'); const r=await fetch(BASE+PFX+c+'/json?poll=1&since=all'); if(!r.ok) throw new Error('http '+r.status); const t=await r.text(); const out=[];
      t.split('\n').forEach(l=>{ if(!l.trim()) return; try{ const m=JSON.parse(l); if(m.event==='message'){ let b={}; try{ b=clean(JSON.parse(m.message))||{} }catch(e){} out.push(b) } }catch(e){} }); return out },
    /* בצד הזוג: האזנה לאולם. כשהאולם מפעיל, האפליקציה עוברת לבד. */
    start(){ if(sub||!cid||role!=='couple') return;
      sub=listen([cid],(c,b)=>{ if(c!==cid) return; if(b.from!=='venue'){ if(b.evt==='taste') taste(b.v); else if(b.evt==='rate') rate(b.r); return }
        if(b.ackEvt){ try{ localStorage.setItem('ack_'+b.ackEvt,'1') }catch(e){} return }
        /* האולם החליף קוד: עוברים לקוד החדש, או מסמנים שהקוד הזה כבר לא פעיל */
        if(typeof b.mv==='string'&&/^[a-z0-9]{8}$/.test(b.mv)){ try{ const o=JSON.parse(localStorage.getItem('venueInfo')||'null'); if(o&&o.cid===cid){ o.cid=b.mv; localStorage.setItem('venueInfo',JSON.stringify(o)) } }catch(e){} localStorage.setItem('mvFrom',cid); S.setCid(b.mv); return }
        if(b.off){ try{ localStorage.setItem('hallOff',cid) }catch(e){} return }
        if(b.info){ try{ /* מחשב באולם שפתוח בו עדיין משרד בגרסה ישנה לא מכיר נתונים חדשים (למשל הטעימות), ולכן מה שחסר אצלו לא נמחק כאן */
            const o=JSON.parse(localStorage.getItem('venueInfo')||'null')||{}, keep=o.cid===cid&&(+b.info.av||0)<(+o.av||0);
            localStorage.setItem('venueInfo',JSON.stringify(Object.assign({},keep?o:{},b.info,{ts:b.ts||Date.now(),cid},keep?{av:o.av}:{}))) }catch(e){} }
        if(b.s&&RANK[b.s]>RANK[S.get()]) S.setLocal(b.s);
        if(b.s==='closed'&&!acked){ acked=true; S.pub(cid,{ack:'closed',from:'couple'}) } }); }
  };
  /* הזוג חזר לאפליקציה אחרי שהייתה ברקע: מתחברים מחדש, כדי שמה שהאולם שינה בינתיים יופיע מיד */
  let hid=0; document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden'){ hid=Date.now(); return } if(role==='couple'&&cid&&hid&&Date.now()-hid>15000&&window.Cloud&&Cloud.ch.wake) Cloud.ch.wake().catch(()=>{}); hid=0 });
  let boxBusy=null, boxT=0, boxN=0; const boxR=()=>{ try{ return JSON.parse(localStorage.getItem('outbox')||'{}')||{} }catch(e){ return {} } }, boxW=o=>{ try{ localStorage.setItem('outbox',JSON.stringify(o)) }catch(e){} };
  const flush=()=>boxBusy||(boxBusy=flush1().catch(()=>{}).then(()=>{ boxBusy=null }));
  async function flush1(){ if(!cid||role!=='couple'||Date.now()<boxT) return; let bad=0;
    for(const k of Object.keys(boxR())){ const x=boxR()[k]; if(!x) continue; let was=''; try{ was=localStorage.getItem('mvFrom')||'' }catch(e){}
      /* נכתב לזוג אחר באותו מכשיר: לא שולחים אותו לזוג הזה */
      if(x.c&&(x.c===cid||x.c===was)&&!await S.pub(cid,Object.assign({},x.b,{from:'couple'}))){ bad=1; continue }
      const o=boxR(); if(o[k]&&o[k].n===x.n){ delete o[k]; boxW(o) } }
    if(bad){ boxT=Date.now()+Math.min(300000,15000*2**boxN); boxN=Math.min(5,boxN+1) } else boxN=0 }
  setInterval(flush,20000); setTimeout(flush,4000); addEventListener('online',()=>{ boxT=0; setTimeout(flush,1500) });
  window.CoupleSync=S;
})();
