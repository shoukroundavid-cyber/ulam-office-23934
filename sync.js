/* סנכרון בין האולם לאפליקציה של הזוג.
   מקומי: localStorage + BroadcastChannel (אותו מכשיר).
   בין מכשירים: ערוץ הודעות ציבורי וחינמי (ntfy.sh). לכל זוג יש ערוץ סודי אקראי (cid), וההודעות מכילות רק סטטוס.
   זה פתרון לדמו. בגרסה אמיתית מחליפים את pub/fetchMsgs בשרת עם הרשאות, ושאר הקוד לא משתנה.
   סטטוסים: none | proposal (הזוג בהצעה) | approved (הזוג אישר) | closed (האולם הפעיל את הכנת האירוע) */
(function(){
  const K='coupleStatus', RANK={none:0,proposal:1,approved:2,closed:3}, HOST='https://ntfy.sh/ulam-';
  let mem='none', role='', cid='', timer=null, acked=false; const cbs=[], since={};
  try{ cid=localStorage.getItem('coupleCid')||'' }catch(e){}
  let bound=false;
  const S={
    rank:RANK,
    role(r){ role=r },
    cid(){ return cid },
    get(){ try{ return localStorage.getItem(K)||mem }catch(e){ return mem } },
    setLocal(v){ mem=v; try{ localStorage.setItem(K,v) }catch(e){} try{ new BroadcastChannel('couple').postMessage(v) }catch(e){} cbs.forEach(f=>{ try{ f(v) }catch(e){} }) },
    set(v){ S.setLocal(v); if(cid&&role==='couple') S.pub(cid,{s:v,from:'couple'}) },
    setCid(c){ cid=c||''; try{ if(cid) localStorage.setItem('coupleCid',cid); else localStorage.removeItem('coupleCid') }catch(e){} if(timer){ clearInterval(timer); timer=null } acked=false; if(cid) S.start() },
    on(cb){ cbs.push(cb); if(bound) return; bound=true;
      addEventListener('storage',e=>{ if(e.key===K) cbs.forEach(f=>f(e.newValue||'none')) });
      try{ const b=new BroadcastChannel('couple'); b.onmessage=e=>cbs.forEach(f=>f(e.data)) }catch(e){}
      setInterval(()=>cbs.forEach(f=>f(S.get())),2000); },
    /* שליחה וקבלה בין מכשירים */
    pub(c,obj){ obj.ts=Date.now(); try{ return fetch(HOST+c,{method:'POST',body:JSON.stringify(obj)}).catch(()=>{}) }catch(e){ return Promise.resolve() } },
    async fetchMsgs(c){ const r=await fetch(HOST+c+'/json?poll=1&since='+(since[c]||'all')); const t=await r.text(); const out=[];
      t.split('\n').forEach(l=>{ if(!l.trim()) return; try{ const m=JSON.parse(l); if(m.event==='message'){ since[c]=m.id; let b={}; try{ b=JSON.parse(m.message) }catch(e){} out.push(b) } }catch(e){} }); return out },
    /* בצד הזוג: האזנה לאולם. כשהאולם מפעיל, האפליקציה עוברת לבד. */
    start(){ if(timer||!cid||role!=='couple') return;
      const tick=async()=>{ try{ const ms=await S.fetchMsgs(cid);
        ms.forEach(b=>{ if(b.from!=='venue') return; if(b.ackEvt){ try{ localStorage.setItem('ack_'+b.ackEvt,'1') }catch(e){} return } if(RANK[b.s]>RANK[S.get()]) S.setLocal(b.s);
          if(b.s==='closed'&&!acked){ acked=true; S.pub(cid,{ack:'closed',from:'couple'}) } }) }catch(e){} };
      tick(); timer=setInterval(tick,3000); }
  };
  window.CoupleSync=S;
})();
