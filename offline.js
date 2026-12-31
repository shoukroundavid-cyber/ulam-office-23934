/* האתר נפתח גם כשאין אינטרנט, או כשהשרת שמגיש אותו לא עונה.
   כשהכול תקין, כל דף נטען מהרשת כמו תמיד, ולכן תמיד רואים את הגרסה האחרונה.
   כשהרשת נכשלת או נתקעת, אותו דף נטען מהעותק ששמור במכשיר. העותק הוא תמיד גרסה שלמה אחת, ומתחלף אחרי כל פרסום.
   נוגע רק בקבצים של האתר עצמו. לא נוגע בענן, בכניסה, בהתראות וב-AI, ולא שומר נתונים של לקוחות.
   ביטול בשעת הצורך: לפרסם עם OFF=true. העותקים נמחקים, והאתר חוזר להיטען רק מהרשת.
   VER ו-FILES מתמלאים ב-build-sites.ps1: שם של כל קובץ, וקוד קצר שמחושב מהתוכן שלו */
const OFF=false, VER='202612311506', FILES={"01-style.html":"f4e31c366b2e","02-menu.html":"2658f3c9739e","03-kashrut.html":"381353625364","04-hours.html":"23b078f2047f","05-specials.html":"434bd9a57295","06-date.html":"f0a2767e634b","07-guests.html":"59d4fca4bf8c","08-terms.html":"c3e1a1e3cf8d","09-couple-access.html":"1c0119535b79","11-notes.html":"f932b1c82e00","12-venue-home.html":"74e3db219112","15-venue-tasks.html":"ee65504ffe76","16-extras.html":"f7d56dfb4eb2","after.js":"5b28aed07a96","apple-touch-icon.png":"b8e8a07c5fad","cloud.js":"322a5fc35029","finance.css":"c296eee4a53e","finance.js":"c46fe87020dc","firebase.config.js":"466e652f4206","firebase-app-compat.js":"d14f9cccae50","firebase-auth-compat.js":"d3c9de3a45b9","firebase-firestore-compat.js":"b7595752fe56","flow.html":"9491ca925aaa","icon-192.png":"1d3425e50bb9","icon-512.png":"9cbb0459e4c5","img/candles-table.jpg":"16d19f61d936","img/champagne-bar.jpg":"ed5a8f6b8d39","img/chuppah-flowers.jpg":"845ebcdb3354","img/dish/dessert-1.jpg":"66d7ebfeb890","img/dish/dessert-2.jpg":"6e8d487e9cb6","img/dish/dessert-3.jpg":"b4bfc28e65e1","img/dish/dessert-4.jpg":"addcc6b059ae","img/dish/dessert-5.jpg":"4326ba046f80","img/dish/dessert-6.jpg":"9b72651c9429","img/dish/dessert-7.jpg":"48e198d194b6","img/dish/main-1.jpg":"d9ad7aa8595c","img/dish/main-2.jpg":"1e928d937247","img/dish/main-3.jpg":"085eed6768dd","img/dish/main-4.jpg":"ec56f19ff7e5","img/dish/main-5.jpg":"7569512951cd","img/dish/salad-1.jpg":"2710830b22b5","img/dish/salad-10.jpg":"c07f7badf6c9","img/dish/salad-2.jpg":"fbb379e478ef","img/dish/salad-3.jpg":"9905d5fb1c26","img/dish/salad-4.jpg":"9cdb5042e992","img/dish/salad-5.jpg":"1f865696bf2c","img/dish/salad-6.jpg":"4d96828ca843","img/dish/salad-7.jpg":"5cf1f830807d","img/dish/salad-8.jpg":"319a1c198df7","img/dish/salad-9.jpg":"0f0d8429f736","img/dish/side-1.jpg":"46c1a58067fb","img/dish/side-2.jpg":"3f1d564184bc","img/dish/side-3.jpg":"80ddfd72c8d7","img/dish/side-4.jpg":"86a48415fce4","img/dish/side-5.jpg":"98f72378ae33","img/dish/side-6.jpg":"5556a16630e7","img/dish/start-1.jpg":"5703b09f18b4","img/dish/start-2.jpg":"705ba95ce6f2","img/dish/start-3.jpg":"7b7d36db905c","img/dish/start-4.jpg":"18b43a0b8143","img/dish/start-5.jpg":"6d867d06e8a2","img/dish/start-6.jpg":"cf6049972daf","img/exterior-night.jpg":"4f1f23391aa6","img/garden-lights.jpg":"adb5c57858d9","img/gold-candelabra.jpg":"91fe3b86503e","img/grand-hall.jpg":"a4442491fe65","img/hall-chandeliers.jpg":"310c9d6f2c0b","img/pitch-couple.jpg":"51c3840c5816","img/pitch-eventfile.jpg":"976d30c2fbad","img/pitch-flow.jpg":"e8912709c252","img/pitch-office.jpg":"8befe23363a7","img/pitch-proposal.jpg":"3daf9f79c3ce","img/pitch-seating.jpg":"01b46d02bb10","index.html":"60f03409bf5b","keep.js":"6f378f7b20e5","manifest.webmanifest":"0ab6aefc12ae","offer.js":"cf1c64542bae","office.html":"6e969a5cf819","office-ai.css":"5ddf221a9593","office-ai.js":"1a7ee98c30d7","pages-venue.css":"b9c3259b53e9","pdf.min.mjs":"44ec6f011027","pdf.worker.min.mjs":"bd88805178a2","pitch.html":"64a7232fb64d","pro.css":"8de6bc1afabd","pro-office.js":"a49416c38904","qrcode.min.js":"164fc2c1c9ea","skin-lux.css":"dfb8f1b80c8b","skin-office.css":"8e495606433d","start.js":"e138f478e29a","sync.js":"5900722276b4","tasting.js":"328656fbfb6b","venue.config.js":"7542ee0fa90a"};
(()=>{
  const BASE=new URL('./',location).pathname, BOX='offline '+BASE, OFFICE='office.html' in FILES, MAIN=OFFICE?'office.html':'couple.html', WAIT=4000, REST=20000;
  const key=f=>new URL(f,location).href+'?h='+FILES[f], big=f=>/^img\/|^pdf\./.test(f), page=f=>/\.html$/.test(f); let bad=0, busy=null, full=false;
  const same=async(d,f)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',d)),x=>x.toString(16).padStart(2,'0')).join('').startsWith(FILES[f]);
  /* תשובה נקייה: בלי סימוני דחיסה, כי התוכן כבר פתוח. x-ok = התוכן תואם בדיוק לקוד שלו */
  const clean=(r,d,x)=>{ const h=new Headers(r.headers); for(const k of ['content-encoding','content-length','vary']) h.delete(k); for(const k in x||{}) h.set(k,x[k]); return new Response(d,{status:r.status,statusText:r.statusText,headers:h}) };
  const snap=async f=>{ try{ return await (await caches.open(BOX)).match(key(f)) }catch(e){} };

  /* מוריד קובץ לעותק ובודק אותו מול הקוד שלו. לא תואם = הפרסום עוד לא הגיע לכל השרתים, או רשת שמשנה קבצים (סינון תוכן).
     קובץ כזה נשמר רק למקרה שאין רשת, ומנסים להחליף אותו עוד פעמיים */
  async function take(b,f){ const k=key(f), old=await b.match(k), n=old?+old.headers.get('x-try')||0:0; if(old&&(old.headers.get('x-ok')||n>2)) return;
    const stop=new AbortController(), t=setTimeout(()=>stop.abort(),60000); /* קובץ אחד שלא נענה לא תוקע את השאר */
    try{ let r, d, ok; for(const cache of ['default','reload']){ r=await fetch(f+'?v='+VER,{cache,signal:stop.signal}); if(!r.ok) throw new Error(f+' '+r.status); d=await r.arrayBuffer(); if(ok=await same(d,f)) break }
    if(f===MAIN&&!ok&&!new TextDecoder().decode(d).includes('APPV="'+VER+'"')) throw new Error('old '+f); /* גרסה אחרת: מוותרים עד הפתיחה הבאה, ובינתיים נשאר העותק הקודם */
    await b.put(k,clean(r,d,ok?{'x-ok':'1'}:{'x-try':String(n+1)})) }finally{ clearTimeout(t) } }
  const all=async(b,L,n,lax)=>{ let ok=true; L=L.slice(); await Promise.all(Array.from({length:n},async()=>{ while(L.length) await take(b,L.shift()).catch(e=>{ if(!lax) throw e; ok=false }) })); return ok };
  /* ברקע, אחרי שהדף נפתח: משלים מה שחסר. תמונות הן רוב המשקל: במשרד יורדות כולן, ובטלפון של הזוג נשמרת רק תמונה שהזוג ראה. קובץ אחד שלא ירד לא עוצר את האחרים */
  const more=()=>full||OFF?null:busy||(busy=(async()=>{ try{ await new Promise(r=>setTimeout(r,5000)); full=await all(await caches.open(BOX),Object.keys(FILES).filter(f=>OFFICE||!big(f)),2,true) }catch(e){} busy=null })());

  /* בפעם הראשונה במכשיר ההתקנה מסתיימת תוך 8 שניות לכל היותר, גם אם העותק לא שלם או שאין לו מקום בטלפון: ההתראות של הזוג מחכות לה. מה שחסר מושלם אחר כך (more).
     בהחלפת גרסה זה הפוך: עותק חדש שלא ירד שלם לא מחליף את הקודם */
  addEventListener('install',e=>{ skipWaiting(); if(OFF||!FILES[MAIN]) return; const copy=(async()=>{ const b=await caches.open(BOX); await take(b,MAIN); await all(b,Object.keys(FILES).filter(f=>!big(f)),6) })();
    e.waitUntil(registration.active?copy:Promise.race([copy,new Promise(r=>setTimeout(r,8000))]).catch(()=>{})) });
  addEventListener('activate',e=>e.waitUntil((async()=>{ if(OFF){ await caches.delete(BOX); return } await clients.claim(); const b=await caches.open(BOX), L=new Set(Object.keys(FILES).map(key)); for(const q of await b.keys()) if(!L.has(q.url)) await b.delete(q) })()));
  addEventListener('message',e=>{ if(e.data==='more') e.waitUntil(more()) });

  /* קודם הרשת. אם היא נכשלת, או לא סיימה תוך 4 שניות, העותק השמור. אחרי תקלה לא מחכים שוב על כל קובץ.
     ask: לשאול את השרת אם הקובץ השתנה, ולא להסתפק בזיכרון של 10 דקות של הדפדפן. כך בכל דף, ולכן גרסה חדשה נראית מיד */
  async function get(q,f,ask){ if(Date.now()<bad){ const c=await snap(f); if(c) return c }
    const stop=new AbortController(), signal=stop.signal, net=(ask?fetch(q.url,{cache:'no-cache',redirect:'manual',signal}):fetch(q,{signal})).then(async r=>{ if(!r.ok) return r; const d=await r.arrayBuffer(); if(big(f)) keep(r,d,f); return clean(r,d,ask?{'cache-control':'no-cache'}:0) });
    let t, no; const late=new Promise(r=>{ t=setTimeout(r,WAIT) }), r=await Promise.race([net,late]).catch(e=>{ no=e }); clearTimeout(t);
    if(r&&(r.ok||r.type==='opaqueredirect')){ bad=0; return r } /* הפניה מ-/ לדף הראשי היא תשובה תקינה */
    const c=await snap(f); if(c){ net.catch(()=>{}); stop.abort(); bad=Date.now()+REST; return c } if(r) return r; if(no) throw no; return net }
  const keep=async(r,d,f)=>{ try{ const b=await caches.open(BOX); if(!await b.match(key(f))&&await same(d,f)) await b.put(key(f),clean(r,d,{'x-ok':'1'})) }catch(e){} };

  addEventListener('fetch',e=>{ const q=e.request, u=new URL(q.url); if(OFF||q.method!=='GET'||u.origin!==location.origin||!u.pathname.startsWith(BASE)) return;
    /* הדף בודק אם יש גרסה חדשה: תמיד מהרשת. אם הגיעה תשובה, הרשת חזרה */
    if(u.searchParams.has('n')){ e.waitUntil(more()); return e.respondWith(fetch(q).then(r=>{ if(r.ok) bad=0; return r })) } /* וגם הזדמנות להשלים עותק שלא ירד שלם */
    const f=decodeURIComponent(u.pathname.slice(BASE.length))||'index.html', v=u.searchParams.get('v'); if(q.headers.has('range')) return;
    /* קובץ שלא קיים באתר, כמו צילום של מנה שהאולם עוד לא הוסיף: כשהרשת תקועה לא מחכים לו */
    if(!(f in FILES)){ if(big(f)&&Date.now()<bad) e.respondWith(Response.error()); return }
    if(q.mode==='navigate') e.waitUntil(more());
    /* קובץ עם מספר הגרסה של העותק לא משתנה לעולם, ולכן אין סיבה לחכות לרשת. מספר אחר: רק מהרשת */
    if(v===VER&&!page(f)) e.respondWith(snap(f).then(c=>c&&c.headers.get('x-ok')?c:get(q,f,true))); else if(!v||page(f)) e.respondWith(get(q,f,page(f))) });
})();
