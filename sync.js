/* סנכרון בין האולם לאפליקציה של הזוג.
   מקומי: localStorage + BroadcastChannel (אותו מכשיר).
   בין מכשירים: ערוץ הודעות ציבורי וחינמי (ntfy.sh). לכל זוג יש ערוץ סודי (cid), וההודעות מכילות רק סטטוס ונתונים בסיסיים.
   האזנה: חיבור אחד פתוח בזמן אמת (SSE) לכל הערוצים, במקום בדיקה כל כמה שניות.
   חשוב: ל-ntfy.sh יש מגבלה של 60 בקשות ואז בקשה אחת כל 5 שניות לכל כתובת IP, ו-250 הודעות ביום. בדיקה חוזרת הייתה חוסמת את הסנכרון.
   זה פתרון לדמו. בגרסה אמיתית מחליפים את pub/listen/fetchMsgs בשרת עם הרשאות, ושאר הקוד לא משתנה.
   סטטוסים: none | proposal (הזוג בהצעה) | approved (הזוג אישר) | closed (האולם הפעיל את הכנת האירוע) */
(function(){
  const K='coupleStatus', RANK={none:0,proposal:1,approved:2,closed:3}, BASE='https://ntfy.sh/', PFX='ulam-';
  let mem='none', role='', cid='', acked=false, sub=null; const cbs=[];
  try{ cid=localStorage.getItem('coupleCid')||'' }catch(e){}
  let bound=false;

  /* האזנה לכמה ערוצים בבת אחת. onMsg(cid, body). מתחבר מחדש לבד, בלי לאבד הודעות. */
  function listen(cids, onMsg){
    cids=(cids||[]).filter(Boolean); let es=null, last='all', closed=false, timer=null, fails=0, pollT=null; const seen=new Set();
    const got=m=>{ if(!m||m.event!=='message'||seen.has(m.id)) return; seen.add(m.id); if(m.time) last=String(m.time); let b={}; try{ b=JSON.parse(m.message) }catch(x){ return } try{ onMsg(String(m.topic||'').slice(PFX.length),b) }catch(x){} };
    const topics=()=>cids.map(c=>PFX+c).join(',');
    const poll=async()=>{ try{ const r=await fetch(BASE+topics()+'/json?poll=1&since='+last); if(r.ok){ (await r.text()).split('\n').forEach(l=>{ if(l.trim()) try{ got(JSON.parse(l)) }catch(x){} }) } }catch(x){} };
    const open=()=>{ if(closed||!cids.length||es) return;
      if(!window.EventSource){ if(!pollT){ poll(); pollT=setInterval(poll,20000) } return }
      try{ es=new EventSource(BASE+topics()+'/sse?since='+last) }catch(x){ es=null; return }
      es.onopen=()=>{ fails=0 };
      es.onmessage=e=>{ fails=0; try{ got(JSON.parse(e.data)) }catch(x){} };
      es.onerror=()=>{ try{ es.close() }catch(x){} es=null; if(closed) return; fails++; clearTimeout(timer); timer=setTimeout(open,Math.min(60000,2000*fails*fails)) };
    };
    const vis=()=>{ if(document.visibilityState==='visible'&&!es&&!closed){ clearTimeout(timer); fails=0; open() } };
    document.addEventListener('visibilitychange',vis); addEventListener('online',vis);
    open();
    return { close(){ closed=true; clearTimeout(timer); clearInterval(pollT); try{ es&&es.close() }catch(x){} es=null; document.removeEventListener('visibilitychange',vis) },
             key:cids.slice().sort().join(',') };
  }

  const H={ok:0,fail:0,n:0,code:0};
  const S={
    rank:RANK,
    health:H,
    role(r){ role=r },
    cid(){ return cid },
    get(){ try{ return localStorage.getItem(K)||mem }catch(e){ return mem } },
    setLocal(v){ mem=v; try{ localStorage.setItem(K,v) }catch(e){} try{ new BroadcastChannel('couple').postMessage(v) }catch(e){} cbs.forEach(f=>{ try{ f(v) }catch(e){} }) },
    set(v){ S.setLocal(v); if(cid&&role==='couple') S.pub(cid,{s:v,from:'couple'}) },
    setCid(c){ cid=c||''; try{ if(cid) localStorage.setItem('coupleCid',cid); else localStorage.removeItem('coupleCid') }catch(e){} if(sub){ sub.close(); sub=null } acked=false; if(cid) S.start() },
    on(cb){ cbs.push(cb); if(bound) return; bound=true;
      addEventListener('storage',e=>{ if(e.key===K) cbs.forEach(f=>f(e.newValue||'none')) });
      try{ const b=new BroadcastChannel('couple'); b.onmessage=e=>cbs.forEach(f=>f(e.data)) }catch(e){}
      setInterval(()=>cbs.forEach(f=>f(S.get())),2000); },
    listen,
    /* חיבור מחדש: ערוץ שנגזר מטביעת אצבע (SHA-256) של שם האולם + הטלפון. הטלפון עצמו לא נשלח.
       בדמו: מי שיודע טלפון + שם יכול להתחבר. בשרת אמיתי מוסיפים קוד אימות ב-SMS. */
    normPhone(p){ let d=String(p||'').replace(/\D/g,''); if(d.indexOf('972')===0) d='0'+d.slice(3); return d },
    async recTopic(p){ const d=S.normPhone(p); if(d.length<9||!(window.crypto&&crypto.subtle)) return ''; const key=((window.VENUE&&(VENUE.slug||VENUE.name))||'venue')+'|'+d; const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)); return 'r'+Array.from(new Uint8Array(h)).slice(0,12).map(b=>b.toString(16).padStart(2,'0')).join('') },
    namesMatch(a,b){ const tk=x=>String(x||'').replace(/משפחת\s+/g,'').split(/[\s,&+\-]+/).map(w=>w.replace(/^ו(?=[\u05D0-\u05EA]{2,})/,'')).filter(w=>w.length>=2); const B=tk(b); return tk(a).some(w=>B.indexOf(w)>=0) },
    /* שליחה */
    pub(c,obj){ obj.ts=Date.now(); const done=(ok,code)=>{ if(ok){ H.ok=Date.now(); H.n=0; H.code=0 } else { H.fail=Date.now(); H.n++; H.code=code||0 } return ok };
      try{ return fetch(BASE+PFX+c,{method:'POST',body:JSON.stringify(obj)}).then(r=>done(r.ok,r.status)).catch(()=>done(false,0)) }catch(e){ return Promise.resolve(done(false,0)) } },
    /* בדיקה חד פעמית של ערוץ (למשל בהקלדת קוד הפעלה) */
    async fetchMsgs(c){ const r=await fetch(BASE+PFX+c+'/json?poll=1&since=all'); if(!r.ok) throw new Error('http '+r.status); const t=await r.text(); const out=[];
      t.split('\n').forEach(l=>{ if(!l.trim()) return; try{ const m=JSON.parse(l); if(m.event==='message'){ let b={}; try{ b=JSON.parse(m.message) }catch(e){} out.push(b) } }catch(e){} }); return out },
    /* בצד הזוג: האזנה לאולם. כשהאולם מפעיל, האפליקציה עוברת לבד. */
    start(){ if(sub||!cid||role!=='couple') return;
      sub=listen([cid],(c,b)=>{ if(b.from!=='venue') return;
        if(b.ackEvt){ try{ localStorage.setItem('ack_'+b.ackEvt,'1') }catch(e){} return }
        if(b.info){ try{ localStorage.setItem('venueInfo',JSON.stringify(Object.assign({},b.info,{ts:b.ts||Date.now()}))) }catch(e){} }
        if(b.s&&RANK[b.s]>RANK[S.get()]) S.setLocal(b.s);
        if(b.s==='closed'&&!acked){ acked=true; S.pub(cid,{ack:'closed',from:'couple'}) } }); }
  };
  window.CoupleSync=S;
})();
