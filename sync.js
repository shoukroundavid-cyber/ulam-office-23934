/* סנכרון מצב הזוג בין האולם לאפליקציה.
   בדמו: הכול נשמר באותו דפדפן (localStorage) ומתעדכן בין לשוניות ובין מסכים באותו מכשיר.
   בגרסה אמיתית מחליפים את get/set/on בקריאות לשרת, ושאר הקוד לא משתנה.
   ערכי מצב: 'none' (אין זוג מחובר) | 'proposal' (ההצעה נשלחה) | 'closed' (האולם סימן שסגרו) */
(function(){
  const K='coupleStatus';
  let mem='none';
  const S = {
    get(){ try{ return localStorage.getItem(K)||mem }catch(e){ return mem } },
    set(v){ mem=v; try{ localStorage.setItem(K,v) }catch(e){} try{ new BroadcastChannel('couple').postMessage(v) }catch(e){} },
    on(cb){
      addEventListener('storage',e=>{ if(e.key===K) cb(e.newValue||'none') });
      try{ const b=new BroadcastChannel('couple'); b.onmessage=e=>cb(e.data) }catch(e){}
      setInterval(()=>cb(S.get()),2000);
    }
  };
  window.CoupleSync=S;
})();
