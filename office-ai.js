/* עוזר ה-AI של המשרד: עמודה ליד כל מסך. עונה מכל הנתונים של האולם ומכין פעולות. נטען אחרי הקוד של office.html.
   שום פעולה לא נעשית בלי לחיצה על "אישור". כל פעולה נבדקת שוב ברגע האישור, מול הנתונים של אותו רגע.
   בלי שרת AI: תשובות לפי כללים קבועים, ישר מהנתונים, עם התווית "הדמיה". עם שרת AI (server-ai): אותן פעולות ואותם אישורים, רק ההבנה והניסוח של Claude.
   כסף, סגירת עסקה, ביטול אירוע ומחיקה: העוזר רק פותח את הטופס או המסך. */
(function(){
  const HOSTS=window.AI_URL?[].concat(window.AI_URL):['https://ulam-ai.ulam-app.workers.dev/','https://ulam-ai.ulam-app.workers.dev:8443/'];
  const SK='oaiLog', NB='\u00a0';
  let seq=0, open=false, log=[], busy=false, pend=null, lastId=null, on=false, sim=true, at=0, run=null;
  try{ const s=JSON.parse(sessionStorage.getItem(SK)||'null'); if(s){ open=!!s.open&&innerWidth>900; log=s.log||[]; lastId=s.last||null } }catch(e){}
  const keep=()=>{ try{ sessionStorage.setItem(SK,JSON.stringify({open,log:log.slice(-40),last:lastId})) }catch(e){} };

  /* ---------- עברית: תאריך, שעה, מספרים ---------- */
  const MON=['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'], DOW=['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'];
  const B='(^|[^א-ת])', E='(?![א-ת])', norm=s=>String(s||'').replace(/[׳’`]/g,"'").replace(/[״”“]/g,'"').replace(/[\u200e\u200f]/g,'').replace(/\s+/g,' ').trim();
  const mk=(y,m,d)=>{ const x=new Date(y,m,d); return x.getMonth()===m&&x.getDate()===d?dk(x):null };
  const soon=(m,d)=>{ const k=mk(T0.getFullYear(),m,d); return k&&k>=dk(T0)?k:mk(T0.getFullYear()+1,m,d) };
  /* מחזיר {date, month:'YYYY-MM', dow, rest} ומסיר מהמשפט את מה שזוהה */
  function when(t){ let r={date:null,month:null,dow:null,rest:t}, m; const cut=(x,o)=>{ Object.assign(r,o); r.rest=(r.rest.slice(0,x.index)+' '+r.rest.slice(x.index+x[0].length)).replace(/\s+/g,' ').trim(); return r };
    const yr=y=>y?(+y<100?2000+ +y:+y):0, P='(?:(?:ל|ב|ה|מ|עד )?-?)?';
    if((m=/\d{4}-\d{2}-\d{2}/.exec(t))) return cut(m,{date:m[0]});
    if((m=/(?:[לבהמ]-?)?(?<!\d)(\d{1,2})[./](\d{1,2})(?:[./](\d{4}|\d{2}))?(?!\d)/.exec(t))&&+m[2]>=1&&+m[2]<=12){ const d=m[3]?mk(yr(m[3]),m[2]-1,+m[1]):soon(m[2]-1,+m[1]); return cut(m,d?{date:d}:{bad:1}) }
    if((m=new RegExp('(?:[לבהמ]-?)?(?<!\\d)(\\d{1,2})\\s*[לב]?-?\\s*('+MON.join('|')+')'+E+'(?:\\s*,?\\s*(20\\d{2}))?').exec(t))){ const i=MON.indexOf(m[2]), d=m[3]?mk(+m[3],i,+m[1]):soon(i,+m[1]); return cut(m,d?{date:d}:{bad:1}) }
    const A=[['מחרתיים',2],['מחר',1],['היום',0],['הערב',0],['אתמול',-1],['בעוד שבועיים',14],['עוד שבועיים',14],['בעוד שבוע',7],['עוד שבוע',7]]; for(const [w,n] of A){ if((m=new RegExp(B+'ל?ב?-?'+w+E).exec(t))) return cut(m,{date:dk(addD(T0,n))}) }
    if((m=/(?:ב?עוד) (\d{1,3}) ימים/.exec(t))) return cut(m,{date:dk(addD(T0,+m[1]))});
    /* חודש בלי יום, ואז יום בשבוע בתוכו: "ימי חמישי פנויים במאי" */
    if((m=new RegExp(B+'[לבהמ]?-?('+MON.join('|')+')'+E+'(?:\\s*(20\\d{2}))?').exec(t))){ const i=MON.indexOf(m[2]); let y=+m[3]||T0.getFullYear(); if(!m[3]&&i<T0.getMonth()) y++; cut(m,{month:y+'-'+String(i+1).padStart(2,'0')}) }
    else if((m=/(?:ב|ל)?(?:ה)?חודש הבא/.exec(t))) cut(m,{month:mAdd(mKey(T0),1)}); else if((m=/(?:ב|ל)?(?:ה)?חודש(?: הזה| הנוכחי)?(?![א-ת])/.exec(t))) cut(m,{month:mKey(T0)});
    const D3={"א'":0,"ב'":1,"ג'":2,"ד'":3,"ה'":4,"ו'":5}; t=r.rest;
    if((m=new RegExp('(?:'+B+'(?:[לבה]{0,2}-?)?(?:יום|ימי) |'+B+'ב)('+DOW.join('|')+"|[אבגדהו]')"+E+'(?: (הקרוב|הבא))?').exec(t))||(m=new RegExp(B+'(?:ב|ל)?()(שבת)'+E).exec(t))){ const w=m[3] in D3?D3[m[3]]:DOW.indexOf(m[3]);
      if(r.month) cut(m,{dow:w}); else { let n=(w-T0.getDay()+7)%7||7, nw=/(?:ב|ל)?שבוע הבא/.exec(t); if(nw&&n<7-T0.getDay()) n+=7; cut(m,{dow:w,date:dk(addD(T0,n))}); if((nw=/(?:ב|ל)?שבוע הבא/.exec(r.rest))) cut(nw,{}) } }
    return r }
  function clock(t){ let m, h, mi; const cut=()=>t.replace(m[0],' ').replace(/\s+/g,' ').trim();
    if((m=/(?:בשעה |ל?ב?-?|שעה )(?<!\d)([01]?\d|2[0-3]):([0-5]\d)(?!\d)/.exec(t))){ h=+m[1]; mi=m[2] }
    else if((m=/(?:ב?שעה |ב-?)(\d{1,2})(?! ?(?:ימים|אורחים|מוזמנים|ש"ח|₪|%)|[\d.,/])( וחצי)?( בבוקר| בערב| אחר הצהריים| אחה"צ| בצהריים)?/.exec(t))&&+m[1]<24){ h=+m[1]; mi=m[2]?'30':'00' } else return {time:null,rest:t};
    if(h<8&&!/בבוקר/.test(m[0])&&!/^0/.test(m[1])) h+=12; if(/בערב|אחר|אחה/.test(m[3]||'')&&h<12) h+=12;
    return {time:String(h).padStart(2,'0')+':'+mi,rest:cut()} }

  /* ---------- מי הזוג? ---------- */
  const tok=l=>norm(l.names).replace(/^משפחת /,'').split(' ').map((w,i)=>i&&/^ו[א-ת]{2,}/.test(w)?w.slice(1):w).filter(w=>w.length>1||/\d/.test(w));
  const has=(t,w)=>new RegExp(B+'(?:[ולשבמה]{0,2}-?)?'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+(/\d$/.test(w)?'(?!\\d)':E)).test(t);
  const rank=l=>l.stage==='closed'?0:l.stage==='lost'?2:1;
  function who(t){ const S=D.leads.map(l=>{ const k=tok(l), n=k.filter(w=>has(t,w)).length; return {l,n,s:n?(n===k.length?100+n*10:n*10):0} }).filter(x=>x.s).sort((a,b)=>b.s-a.s||rank(a.l)-rank(b.l)); if(!S.length) return []; const top=S.filter(x=>x.s===S[0].s); const live=top.filter(x=>x.l.stage!=='lost'); return (live.length?live:top).map(x=>x.l) }
  const strip=(t,l)=>{ let r=t; const full=norm(l.names); [full].concat(tok(l)).forEach(w=>{ r=r.replace(new RegExp(B+'(?:[ולשבמה]{0,2}-?)?'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+E,'g'),'$1') }); return r.replace(/\s+/g,' ').trim() };
  const here=()=>view==='couple'&&lead(coupleId)||null;
  const evs=()=>closed().filter(l=>l.date>=dk(T0));

  /* ---------- קישורים ---------- */
  /* למי שמחובר לאפליקציה: שליחה לשם. לאחרים: וואטסאפ */
  const TL=(l,txt,n)=>canChat(l)?{t:n+' באפליקציה',a:'data-tell="'+l.id+'" data-tx="'+esc(txt)+'"'}:needApp(l)?{t:'חיבור לאפליקציה',a:'data-invite="'+l.id+'"'}:{t:n+' בוואטסאפ',h:waLink(l,txt)};
  const L={ couple:l=>({t:l.stage==='closed'?'לתיק של '+l.names:'לליד '+l.names,a:(l.stage==='closed'||l.ev?'data-couple':'data-open')+'="'+l.id+'"'}), day:k=>({t:'ליומן, '+fds(k),a:'data-oaday="'+k+'"'}), v:(v,t)=>({t,a:'data-oago="'+v+'"'}), chat:l=>({t:'מענה ל'+l.names,a:'data-chat="'+l.id+'"'}) };
  const say=(t,links,more)=>Object.assign({t:Array.isArray(t)?t.filter(Boolean).join('\n'):t,links:(links||[]).slice(0,4)},more), n1=(n,o,m)=>n===1?o:n+' '+m;
  const top=(a,f,n)=>a.slice(0,n||6).map(f).concat(a.length>(n||6)?['ועוד '+(a.length-(n||6))+'.']:[]);

  /* ---------- פעולות ----------
     כל פעולה היא נתונים בלבד: {do, lead, date, time, ...}. check בודקת ומציגה, run מבצעת. */
  const freeNear=(k,tm)=>{ const S=tourCfg().slots.filter(x=>slotInfo(k,x).k==='free'); return S.length?'פנוי באותו יום: '+S.join(', '):'אין שעות פנויות באותו יום. הפנוי הקרוב: '+nextFree(2).map(x=>tourWhen({date:x.k,time:x.tm})).join(', ') };
  const busyAt=(a,s)=>({e:tourWhen(a)+' לא פנוי'+(s.k==='booked'?': כבר קבוע סיור אחר':s.k==='past'?': השעה עברה':s.why?': '+s.why:'')+'.\n'+freeNear(a.date),need:'time'});
  const live=l=>['new','tour','quote'].includes(l.stage), past=k=>pd(k)<T0;
  const ACT={
    hold:{ n:'שמירת תאריך',ok:'שמירה ביומן',need:['lead','date'],
      check(a,l){ if(!live(l)) return {e:l.stage==='closed'?'ל'+l.names+' כבר יש אירוע סגור ב-'+fdl(l.date)+'. שינוי מועד עושים בתיק האירוע, בלשונית חוזה.':'הליד של '+l.names+' מסומן "לא נסגר". קודם מחזירים אותו לשלב פעיל.',l:[L.couple(l)]}; if(past(a.date)) return {e:'התאריך '+fdl(a.date)+' כבר עבר.'};
        const u=canUse(l,a.date); if(!u.ok) return {e:'אי אפשר לשמור: '+u.msg+'.',l:[L.day(a.date)]}; return {r:[['זוג',l.names],['תאריך',fdl(a.date)],['השמירה פגה',fds(dk(addD(T0,a.days||7)))]],w:l.date&&l.date!==a.date?'התאריך המבוקש של הזוג ישתנה מ-'+fds(l.date)+(l.q?', וההצעה שנשלחה כבר לא תתאים לתאריך':'')+'.':''} },
      run(a,l){ const old=l.date; l.date=a.date; if(!setHold(l.id,a.days||7)){ l.date=old; return null } if(old&&old!==a.date){ if(l.q) l.q.stale=true; hist(l,'שונה תאריך הליד: '+fds(old)+' ← '+fds(a.date)); save() } return say('שמרתי את '+fdl(a.date)+' ל'+l.names+'.',[L.day(a.date),L.couple(l)]) } },
    block:{ n:'חסימת תאריך ביומן',ok:'הוספה ליומן',need:['date'],
      check(a){ if(past(a.date)) return {e:'התאריך '+fdl(a.date)+' כבר עבר.'}; const c=D.cal[a.date]; if(c) return {e:'התאריך לא פנוי: '+dayTxt(a.date)+'.',l:[L.day(a.date)]}; return {r:[['תאריך',fdl(a.date)],['מה יהיה כתוב',a.text||'חסום']],w:'התאריך ייחסם, ולא יהיה אפשר למכור אותו.'} },
      run(a){ D.cal[a.date]={type:'blocked',label:(a.text||'חסום').slice(0,60)}; save(); return say('הוספתי ליומן: '+(a.text||'חסום')+', '+fdl(a.date)+'.',[L.day(a.date)]) } },
    release:{ n:'שחרור תאריך',ok:'שחרור',need:['date'],
      check(a){ const c=D.cal[a.date]; if(!c) return {e:fdl(a.date)+' כבר פנוי.'}; if(c.type==='booked') return {e:'ב-'+fdl(a.date)+' יש אירוע סגור. ביטול אירוע עושים רק בתיק האירוע.',l:[{t:'לתיק האירוע',a:'data-couple="'+c.lead+'"'}]}; return {r:[['תאריך',fdl(a.date)],['עכשיו',dayTxt(a.date)]]} },
      run(a){ const c=D.cal[a.date], l=c.type==='hold'&&lead(c.lead); if(l){ releaseHold(a.date); hist(l,'שוחררה השמירה של '+fds(a.date)); save() } else { delete D.cal[a.date]; save() } return say('התאריך '+fdl(a.date)+' פנוי.',[L.day(a.date)]) } },
    tour:{ n:'קביעת סיור',ok:'קביעת הסיור',need:['lead','date','time'],
      check(a,l){ if(!live(l)) return {e:'סיור קובעים רק לליד פעיל. '+(l.stage==='closed'?'ל'+l.names+' כבר יש אירוע סגור, אפשר להוסיף להם משימה עם תאריך.':'הליד של '+l.names+' מסומן "לא נסגר".')}; const s=slotInfo(a.date,a.time); if(s.k!=='free') return busyAt(a,s);
        const x=D.tours.find(t=>t.lead===l.id&&!t.done&&t.date>=dk(T0)); return {r:[['זוג',l.names],['מתי',fdl(a.date)+' בשעה '+a.time],a.text&&['הערה',a.text]],w:x?'כבר קבוע להם סיור '+tourWhen(x)+'. זה יהיה סיור נוסף.':''} },
      run(a,l){ const t=tourPut(l,a.date,a.time,(a.text||'').slice(0,200)); return say('הסיור נקבע: '+l.names+', '+tourWhen(t)+'.',[TL(l,tourMsg(l,t),'שליחת אישור'),L.v('tours','לסיורים')]) } },
    tour_move:{ n:'שינוי מועד סיור',ok:'שינוי המועד',need:['lead','date','time'],
      check(a,l){ const t=nextTour(l); if(!t) return {e:'לא מצאתי סיור עתידי של '+l.names+'.'}; const s=slotInfo(a.date,a.time,t.id); if(s.k!=='free') return busyAt(a,s); return {r:[['זוג',l.names],['היה',tourWhen(t)],['יהיה',fdl(a.date)+' בשעה '+a.time]]} },
      run(a,l){ const t=nextTour(l); tourPut(l,a.date,a.time,t.note,t); return say('הסיור של '+l.names+' עבר ל'+tourWhen(t)+'.',[TL(l,tourMsg(l,t),'עדכון'),L.v('tours','לסיורים')]) } },
    tour_cancel:{ n:'ביטול סיור',ok:'ביטול הסיור',need:['lead'],
      check(a,l){ const t=nextTour(l); return t?{r:[['זוג',l.names],['סיור',tourWhen(t)]],w:'הזוג לא מקבל הודעה אוטומטית.'}:{e:'לא מצאתי סיור עתידי של '+l.names+'.'} },
      run(a,l){ const t=nextTour(l), w=tourWhen(t); t.done=1; t.res='בוטל'; t.resAt=Date.now(); clearTourNext(l,t); hist(l,'תוצאת הסיור: בוטל'); touch(l,'בוטל סיור: '+w); save(); return say('הסיור של '+l.names+' ('+w+') בוטל.',[TL(l,'היי '+l.names+', הסיור שלנו '+w+' בוטל. נשמח לתאם מועד חדש.','עדכון')]) } },
    lead:{ n:'ליד חדש',ok:'הוספת הליד',need:['names'],
      check(a){ const p=normPh(a.phone); if(p&&!/^0\d{8,9}$/.test(p)) return {e:'מספר הטלפון '+a.phone+' לא נראה תקין. כתבו שוב עם מספר ישראלי, למשל 050-1234567.'}; if(a.date&&past(a.date)) return {e:'התאריך '+fdl(a.date)+' כבר עבר.'}; const d=p&&D.leads.find(x=>normPh(x.phone)===p);
        return {r:[['שם',a.names],['טלפון',p||'לא צוין'],['תאריך מבוקש',a.date?fdl(a.date)+(D.cal[a.date]?' (לא פנוי)':' (פנוי)'):'לא צוין'],['מוזמנים',a.guests||'לא צוין'],['מאיפה הגיעו',a.src||'לא צוין']],w:d?'המספר הזה כבר אצל '+d.names+' ('+stgName(d)+'). אישור ייצור ליד נוסף.':''} },
      run(a){ const l={id:newId('nid'),at:Date.now(),stage:'new',last:Date.now(),next:{txt:'ליצור קשר',due:dk(T0)},notes:[],app:'none',hold:false,names:a.names.slice(0,80),phone:normPh(a.phone),src:a.src||'לא ידוע',date:a.date||'',guests:+a.guests||0}; D.leads.push(l); lastId=l.id; save(); return say('הוספתי את '+l.names+' ללידים, עם תזכורת ליצור קשר היום.',[L.couple(l)]) } },
    guests:{ n:'עדכון כמות מוזמנים',ok:'עדכון',need:['lead','guests'],
      check(a,l){ return live(l)?{r:[['זוג',l.names],['היה',l.guests],['יהיה',a.guests]],w:l.q?'ההצעה שכבר נשלחה לא משתנה.':''}:{e:'באירוע סגור הכמות משפיעה על החיוב. מעדכנים אותה בתיק האירוע, בלשונית אורחים.',l:[L.couple(l)]} },
      run(a,l){ hist(l,'כמות מוזמנים: '+l.guests+' ← '+a.guests); l.guests=+a.guests; touch(l); save(); return say('עודכן: '+l.names+', '+a.guests+' מוזמנים.',[L.couple(l)]) } },
    task:{ n:'הוספת משימה',ok:'הוספה',need:['lead','text'],
      check(a,l){ const due=a.date||dk(addD(T0,l.ev?3:1)); if(l.stage==='lost') return {e:'הליד של '+l.names+' מסומן "לא נסגר".'}; return {r:[['זוג',l.names],['מה לעשות',a.text],['עד מתי',fdl(due)]],w:!l.ev&&l.next&&l.next.txt?'לליד יש צעד הבא אחד. זה יחליף את "'+l.next.txt+'".':''} },
      run(a,l){ const due=a.date||dk(addD(T0,l.ev?3:1)); if(l.ev){ const e=l.ev; e.tasks.push({id:e.nid++,n:a.text.slice(0,160),g:'הפקה',who:'מנהל אירוע',wait:'—',due,status:'open',auto:null,proof:'',at:0}); hist(l,'נוספה משימה: '+a.text.slice(0,80)) } else { l.next={txt:a.text.slice(0,160),due}; hist(l,'הצעד הבא: '+a.text.slice(0,80)) } save(); return say('הוספתי: '+a.text+', עד '+fdl(due)+'.',[L.couple(l)]) } },
    task_done:{ n:'סימון משימה שהושלמה',ok:'סימון כהושלמה',need:['lead','text'],
      check(a,l){ const k=findTask(l,a.text); if(!k) return {e:'לא מצאתי משימה פתוחה כזו אצל '+l.names+'.'+(l.ev?'\nפתוחות: '+openTasks(l).slice(0,5).map(x=>x.n).join(', ')+'.':''),l:[L.couple(l)]}; if(k.auto) return {e:'"'+k.n+'" נסגרת לבד כש'+(AUTO_WHY[k.auto]||'הנתונים מלאים')+'.',l:[L.couple(l)]}; return {r:[['זוג',l.names],['משימה',k.n]]} },
      run(a,l){ const k=findTask(l,a.text); k.status='done'; k.at=Date.now(); k.proof=k.proof||'סומן דרך העוזר'; hist(l,'הושלמה משימה: '+k.n); syncTasks(l); save(); return say('סימנתי כהושלמה: '+k.n+'.',[L.couple(l)]) } },
    note:{ n:'הוספת הערה',ok:'שמירת ההערה',need:['lead','text'], check:(a,l)=>({r:[['זוג',l.names],['הערה',a.text]]}), run(a,l){ touch(l,a.text.slice(0,600)); save(); return say('ההערה נשמרה אצל '+l.names+'.',[L.couple(l)]) } },
    message:{ n:'הודעה לזוג באפליקציה',ok:'שליחה לזוג',need:['lead','text'],
      check(a,l){ return canChat(l)?{r:[['אל',l.names],['הודעה',a.text]],w:'הזוג יקבל את ההודעה מיד, ואי אפשר לבטל אחרי השליחה.'+(chatOpen(l).length?' ההודעות הפתוחות שלהם יסומנו כנענו.':'')}:{e:l.names+' עוד לא מחוברים לאפליקציה.'+(needApp(l)?' אחרי החיבור אפשר לשלוח להם הודעות שם.':' אפשר לכתוב להם בוואטסאפ.'),l:[needApp(l)?{t:'חיבור לאפליקציה',a:'data-invite="'+l.id+'"'}:{t:'פתיחה בוואטסאפ',h:waLink(l,a.text)}]} },
      run(a,l){ chatPut(l,a.text); return say('ההודעה נשלחה ל'+l.names+'.',[{t:'לשיחה',a:'data-chat="'+l.id+'"'}]) } },
    /* כסף וטעימות: רק פותחים את הטופס הרגיל, ממולא. השמירה נעשית שם */
    payment:{ n:'רישום תשלום',form:1,need:['lead'],
      check(a,l){ return l.stage==='closed'?{}:{e:'תשלום רושמים באירוע סגור. '+l.names+' בשלב "'+stgName(l)+'".',l:[L.couple(l)]} },
      run(a,l){ const f=fN(l), ln=f.L.find(x=>!x.credit&&x.rem>0)||f.L[0]; evTab='fn'; go('couple',l.id); payForm(l,ln.key); if(a.amount) $('ak0').value=a.amount; if(a.date) $('ak1').value=a.date; if(a.method) $('ak2').value=a.method; return say('פתחתי את טופס התשלום של '+l.names+' ('+ln.n+'). בדקו את הפרטים ולחצו שם "שמירה".') } },
    tasting:{ n:'ערב טעימות',form:1,need:['lead'],
      check(a,l){ return l.stage==='closed'&&l.ev?{}:{e:'ערב טעימות קובעים באירוע סגור. '+l.names+' בשלב "'+stgName(l)+'".',l:[L.couple(l)]} },
      run(a,l){ evTab='mn'; go('couple',l.id); Tasting.edit(l); if(a.date) $('ak1').value=a.date; if(a.time) $('ak2').value=a.time; return say('פתחתי את טופס ערב הטעימות של '+l.names+'. בדקו את המועד ולחצו שם "שמירה". הזוג יראה אותו באפליקציה.') } },
    open:{ n:'פתיחה',form:1,need:[], check:()=>({}), run(a,l){ if(l){ if(l.ev||l.stage==='closed'){ evTab='ov'; go('couple',l.id) } else openLead(l.id); return say('פתחתי את '+l.names+'.') } if(a.date){ goDay(a.date); return say('פתחתי את היומן ב-'+fdl(a.date)+'.') } go(a.view||'dash'); return say('פתחתי את '+(VN[a.view]||'לוח הבקרה')+'.') } }
  };
  const VN={dash:'לוח הבקרה',leads:'הלידים',tours:'הסיורים',cal:'היומן',couples:'האירועים',fin:'הכספים',rep:'הדוחות'};
  const nextTour=l=>D.tours.filter(t=>t.lead===l.id&&!t.done&&(t.date>dk(T0)||(t.date===dk(T0)&&t.time>nowHM()))).sort((a,b)=>(a.date+a.time)<(b.date+b.time)?-1:1)[0];
  const words=s=>norm(s).split(/[ ,.:]+/).filter(w=>w.length>2);
  const findTask=(l,t)=>{ if(!l.ev) return null; syncTasks(l); const W=words(t), S=openTasks(l).map(k=>({k,n:W.filter(w=>norm(k.n).includes(w.replace(/^ו(?=[א-ת]{3})/,''))).length})).filter(x=>x.n).sort((a,b)=>b.n-a.n); return S.length&&(S.length===1||S[0].n>S[1].n)?S[0].k:null };
  const goDay=k=>{ const d=pd(k); calM=new Date(d.getFullYear(),d.getMonth(),1); go('cal'); openDay(k) };
  const dayTxt=k=>{ const c=D.cal[k]; if(!c) return 'פנוי'; const l=c.lead?lead(c.lead):null; return c.type==='booked'?'אירוע סגור של '+(l?l.names:'זוג'):c.type==='hold'?'שמור ל'+(l?l.names:'זוג')+' עד '+fds(c.exp):'חסום'+(c.label&&c.label!=='חסום'?' ('+c.label+')':'') };

  /* ---------- ניקוי והשלמת פעולה ---------- */
  const BAD='התאריך שכתבתם לא קיים. כתבו שוב, למשל 15.5.2027.';
  const ASKFOR={lead:a=>'לאיזה זוג?',date:a=>'לאיזה תאריך?',time:a=>'באיזו שעה?'+(a.date?' '+freeNear(a.date):''),text:a=>a.do==='message'?'מה לכתוב להם?':a.do==='note'?'מה לכתוב בהערה?':'מה צריך לעשות?',names:a=>'מה שם הזוג?',guests:a=>'כמה מוזמנים?'};
  function clean(a){ if(!a||!ACT[a.do]) return null; const o={do:a.do}, s=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u0009\u000b-\u001f]/g,' ').trim().slice(0,n):'';
    const id=Number(a.lead); if(a.lead&&lead(id)) o.lead=id; if(/^\d{4}-\d{2}-\d{2}$/.test(a.date||'')&&!isNaN(new Date(a.date+'T12:00:00'))&&mk(+a.date.slice(0,4),+a.date.slice(5,7)-1,+a.date.slice(8))) o.date=a.date; if(/^([01]\d|2[0-3]):[0-5]\d$/.test(a.time||'')) o.time=a.time;
    if(s(a.text,600)) o.text=s(a.text,600); if(s(a.names,80)) o.names=s(a.names,80); if(s(a.phone,20)) o.phone=s(a.phone,20); if(SRC.includes(a.src)) o.src=a.src; if(PAY_METHODS.includes(a.method)) o.method=a.method; if(VN[a.view]&&(a.view!=='fin'||Fin.ok())) o.view=a.view;
    ['guests','amount','days'].forEach(k=>{ const n=Math.round(+a[k]); if(n>0&&n<1e7) o[k]=n }); if(o.days>60) o.days=60; if(o.guests>5000) delete o.guests; return o }
  /* מה חסר? שואלים שאלה אחת. הכול יש? מציגים כרטיס לאישור */
  function propose(a,intro){ a=clean(a); if(!a) return say(intro||'לא הבנתי מה לעשות.'); const X=ACT[a.do], l=a.lead?lead(a.lead):null; if(l) lastId=l.id;
    const miss=X.need.find(k=>k==='lead'?!l:!a[k]);
    if(miss){ pend={a,need:miss}; return say((intro?intro+'\n':'')+ASKFOR[miss](a),[],{opts:miss==='lead'?pick(a.do):null}) }
    const r=X.check(a,l); if(r.e){ pend=r.need?{a:Object.assign({},a,{[r.need]:null}),need:r.need}:null; return say(r.e,r.l) } pend=null;
    if(X.form){ const o=X.run(a,l); return o } return say(intro||'',[],{act:a}) }
  const pick=d=>{ const P=['tour','hold','guests'].includes(d)?active():d==='tour_move'||d==='tour_cancel'?upcomingTours().map(t=>lead(t.lead)):['payment','tasting','message'].includes(d)?evs():active().slice(0,3).concat(evs()); return [...new Set(P)].slice(0,6).map(l=>({t:l.names,id:l.id})) };

  /* ---------- הבנה לפי כללים (בלי AI) ---------- */
  const V_ADD=/(^|[^א-ת])(ת?וסיפ[יו]?|ת?הוסיף|תוסיף|הוסף|הוסיפ[יו]|להוסיף|תקבע[יו]?|קבע[יו]?|לקבוע|תשמור|תשמרי|תשמרו|שמור|שמרי|שמרו|לשמור|תרשום|תרשמי|תרשמו|רשום|לרשום|תכניס[יו]?|להכניס|תכתוב|תכתבי|כתוב|לכתוב|תשלח[יו]?|שלח[יו]?|לשלוח|תזכיר[יו]?|להזכיר|תיצור|צור|ליצור|תפתח[יו]?|פתח[יו]?|לפתוח|תחסום|תחסמי|חסום|לחסום|תשחרר[יו]?|שחרר[יו]?|לשחרר|תבטל[יו]?|בטל[יו]?|לבטל|תזיז[יו]?|הזז|להזיז|תעביר[יו]?|להעביר|תשנה|תשני|שנה|לשנות|תעדכן|תעדכנ[יו]|עדכן|לעדכן|תסמן|תסמני|סמן|לסמן|תענה|תעני|לענות|תמחק|תמחקי|מחק|למחוק)(?![א-ת])/;
  const lead1=t=>{ const w=who(t); if(w.length===1) return {l:w[0]}; if(w.length>1) return {many:w}; const h=here(); if(h) return {l:h}; if(/(^|[^א-ת])(להם|שלהם|איתם|אליהם|אותם)(?![א-ת])/.test(t)&&lead(lastId)) return {l:lead(lastId)}; return {} };
  const chop=t=>t.replace(new RegExp(V_ADD.source,'g'),' ').replace(/(^|[^א-ת])(לי|נא|בבקשה|אפשר|אני רוצה|רוצה|תוכל|תוכלי|היי|שלום)(?![א-ת])/g,' ').replace(/\s+/g,' ').trim();
  const trimT=t=>t.replace(/^[\s:,.–-]+|[\s:,–-]+$/g,'').replace(/^(ש|את|על|עם|של|עד|ל|ב|כי|גם)(?= )/,'').replace(/ (עד|ל|ב|את|של|עם|אצל)$/,'').trim();
  /* הטקסט החופשי: אחרי נקודתיים אם יש, ואחרת מה שנשאר אחרי שמורידים פועל, שם ותאריך */
  function body(t,l,kw){ const c=/:\s+(.+)$/.exec(t)||/:([^\d].+)$/.exec(t); if(c) return c[1].trim(); let r=chop(t).replace(kw,' '); if(l) r=strip(r,l); r=when(r).rest; return trimT(r.replace(/\s+/g,' ')) }
  function write(t){ if(!V_ADD.test(t)&&!/^(ליד חדש|פנייה חדשה|משימה|תזכורת|הערה|סיור)|שילמו (לנו )?\d|תזכיר/.test(t)) return null;
    const head=t.split(/:\s/)[0], c=clock(when(head).rest), W=when(head), w=lead1(head), a={}, many=w.many; if(w.l) a.lead=w.l.id; if(W.date) a.date=W.date; if(c.time) a.time=c.time; if(W.bad) return say(BAD);
    const ask=(d,x)=>{ Object.assign(a,x,{do:d}); if(many&&!a.lead){ pend={a:clean(a),need:'lead'}; return say('יש כמה זוגות שמתאימים. למי הכוונה?',[],{opts:many.slice(0,6).map(l=>({t:l.names+(l.date?' · '+fds(l.date):''),id:l.id}))}) } return propose(a) };
    const cancel=/בטל|להסיר|תסיר|תמחק|למחוק|שחרר/.test(t), move=/זיז|העביר|תעביר|שנה|לשנות|תשני|דחות|תדחה/.test(t), H=k=>k.test(head);
    if(H(/אירוע/)&&cancel&&!H(/סיור|חסימ|שמיר/)) return say('ביטול אירוע משפיע על כסף ועל החוזה, ולכן עושים אותו רק בתיק האירוע, בלשונית חוזה.',w.l?[L.couple(w.l)]:[L.v('couples','לאירועים')]);
    if(H(/(^|[^א-ת])ת?מחקי?(?![א-ת])|למחוק/)) return say('אני לא מוחק נתונים. אפשר לעשות את זה במסך עצמו.',w.l?[L.couple(w.l)]:[]);
    if(H(/הנחה|מחיר/)&&move) return say('מחירים והנחות לא משנים דרכי. עושים את זה בהצעה או בתיק האירוע, בלשונית כספים.',w.l?[L.couple(w.l)]:[]);
    if(H(/טעימות/)) return ask('tasting');
    if(H(/סיור/)) return ask(cancel?'tour_cancel':move?'tour_move':'tour',{text:/:\s/.test(t)?body(t):''});
    if(H(/תשלום|מקדמה|תקבול|שילמו/)&&!H(/משימה|תזכיר|להזכיר|תזכורת|הודעה/)){ const m=/(\d[\d,]{2,})(?![\d./])/.exec(strip(W.rest,w.l||{names:''})); return ask('payment',{amount:m?+m[1].replace(/,/g,''):0,method:PAY_METHODS.find(x=>t.includes(x.split(' ')[0]))}) }
    if(H(/(^|[^א-ת])[הל]?(ליד|פנייה|פניה)(?![א-ת])|זוג חדש/)&&!H(/משימה|הערה|תזכיר/)){ let r=chop(W.rest).replace(/(ל?ליד|פנייה|פניה|זוג)( חדשה?)?|בשם/g,' '); const p=/(?:\+?972[\s-]?|0)\d{1,2}[\s-]?\d{3}[\s-]?\d{4}/.exec(r); if(p){ a.phone=p[0]; r=r.replace(p[0],' ') } const g=/(\d{2,4}) ?(אורחים|מוזמנים|איש|אנשים)/.exec(r); if(g){ a.guests=+g[1]; r=r.replace(g[0],' ') } const s=SRC.find(x=>r.includes(x)); if(s){ a.src=s; r=r.replace(new RegExp('[מב]?ה?'+s),' ') }
      delete a.lead; delete a.time; r=trimT(r.replace(/טלפון|נייד|תאריך|בערך|[,:]/g,' ').replace(/\s+/g,' ')); return propose(Object.assign(a,{do:'lead',names:r})) }
    if(H(/הודעה|תענה|תעני|לענות/)||(H(/תכתוב|תשלח|שלח|תכתבי|לכתוב ל/)&&w.l&&!H(/הערה/))) return ask('message',{text:body(t,w.l,/הודעה|לזוג|באפליקציה/g)});
    if(H(/הערה/)) return ask('note',{text:body(t,w.l,/הערה|לזוג|אצל/g)});
    if(/סמן|תסמני/.test(t)&&/בוצע|הושלמ|נעש|סיימ|משימה/.test(t)) return ask('task_done',{text:body(t,w.l,/ש?ה?משימה|שבוצעה?|בוצעה?|שהושלמה|כהושלמה|הושלמה|נעשתה/g)});
    if(H(/משימה|תזכיר|להזכיר|תזכורת/)){ const x=body(t,w.l,/משימה|תזכורת|לזוג/g), late=/:\s/.test(t)?when(t.split(/:\s(.+)/)[1]||''):null; if(late&&late.date){ a.date=late.date; return ask('task',{text:trimT(late.rest)}) } return ask('task',{text:x}) }
    if(H(/חסימ|שחרר/)&&cancel||H(/שחרר/)) { if(!a.date&&w.l){ const k=Object.keys(D.cal).find(k=>D.cal[k].type==='hold'&&D.cal[k].lead===w.l.id); if(k) a.date=k } return ask('release') }
    if(H(/חסום|חסמ/)) return propose(Object.assign(a,{do:'block',lead:null,text:body(t,null,/תאריך|היום של|יומן/g)}));
    const g=/(\d{2,4}) ?(אורחים|מוזמנים)/.exec(t)||(/אורחים|מוזמנים/.test(t)&&/ל-?(\d{2,4})(?!\d|[./])/.exec(t)); if(g&&!H(/יומן/)&&w.l) return ask('guests',{guests:+g[1]});
    if(H(/פתח/)){ const v=screen(t); if(v==='fin'&&!Fin.ok()) return say('עמוד הכספים פתוח רק למנהל האולם.'); if(v) return propose({do:'open',view:v}); if(a.lead||many) return ask('open'); if(a.date) return propose({do:'open',date:a.date}) }
    /* "תוסיף ליומן": שם של ליד ושעה = סיור, שם ותאריך = שמירה, אירוע סגור = משימה, בלי שם = חסימת היום עם מה שנכתב */
    const named=who(head).length>0||!/יומן/.test(head)&&w.l; if(H(/יומן|פגישה|ישיבה|תאריך|שמ[ור]|תפוס|אירוע/)){
      if(!w.l&&!H(/יומן|פגישה|ישיבה|אירוע/)) return ask('hold');
      if(named){ const l=w.l; if(l&&!live(l)) return ask('task',{text:(trimT(clock(body(t,l,/ל?ב?יומן|תאריך/g)).rest)||'פגישה')+(c.time?' בשעה '+c.time:'')}); return ask(c.time?'tour':'hold') }
      const x=trimT(clock(when(body(t,null,/ל?ב?יומן|תאריך|(^| )את(?= )/g)).rest).rest);
      if(H(/פגישה|ישיבה/)||(c.time&&!H(/אירוע/))) { pend={a:clean({do:'tour',date:a.date,time:c.time,text:x}),need:'lead'}; return say('ביומן האולם נשמרים ימים שלמים. לאיזה זוג הפגישה? לליד אקבע סיור בשעה הזו, ולאירוע סגור אוסיף משימה עם תאריך.',[],{opts:pick('task')}) }
      return propose({do:'block',date:a.date,text:x}) }
    return null }
  const screen=t=>/יומן/.test(t)?'cal':/סיורים/.test(t)?'tours':/לידים/.test(t)?'leads':/כספים/.test(t)?'fin':/דוח/.test(t)?'rep':/אירועים/.test(t)?'couples':/לוח ה?בקרה/.test(t)?'dash':null;

  /* ---------- תשובות מהנתונים ---------- */
  function coupleAns(l,t){ const e=l.ev, link=[L.couple(l)], f=l.stage==='closed'?fN(l):null, Q=r=>r.test(t); lastId=l.id;
    if(Q(/טלפון|מספר שלהם|להתקשר/)) return say('הטלפון של '+l.names+': '+(l.phone||'לא רשום')+'.',link);
    if(Q(/תשלו[םמ]|שילמו|יתרה|חייב|חוב|כסף|מקדמה|מחיר|עולה|סכום/)){ if(!f) return say(l.q?'ההצעה ל'+l.names+': '+fmt(l.q.total)+' ('+stgName(l)+').':'ל'+l.names+' עוד אין הצעת מחיר.',link); const b=finBal(l); return say([l.names+' שילמו '+fmt(f.paid)+' מתוך '+fmt(f.agreed)+'.',b.bal>0?'נשאר '+fmt(b.bal)+'.'+(f.nxt?' הבא בתור: '+f.nxt.n+', '+fmt(f.nxt.amt)+(f.nxt.due?' עד '+fdl(f.nxt.due)+(diff(f.nxt.due)<0?' (באיחור)':''):'')+'.':''):'אין יתרה פתוחה.'],link) }
    if(Q(/סיור/)){ const x=nextTour(l); return say(x?'הסיור של '+l.names+': '+tourWhen(x)+(x.note?'. '+x.note:'')+'.':'ל'+l.names+' אין סיור עתידי.',link) }
    if(Q(/הודע|כתבו|שאלו/)){ const o=chatOpen(l); return say(o.length?['הודעות של '+l.names+' שמחכות לתשובה:'].concat(top(o,m=>'"'+m.t+'"',4)):'אין הודעות של '+l.names+' שמחכות לתשובה.',o.length?[L.chat(l)]:link) }
    if(!e) return say([l.names+', '+stgName(l)+'.',l.date?'תאריך מבוקש: '+fdl(l.date)+' ('+(l.hold?'שמור להם':canUse(l,l.date).ok?'פנוי':'לא פנוי')+').':'עוד לא ציינו תאריך.',(l.guests||'לא צוין מספר')+' מוזמנים, הגיעו מ'+(l.src||'מקור לא ידוע')+'.',l.q?'הצעה: '+fmt(l.q.total)+(l.opens?', נפתחה '+l.opens.n+' פעמים':'')+'.':'',l.next?'הצעד הבא: '+l.next.txt+', עד '+fds(l.next.due)+'.':'',l.notes[0]?'הערה אחרונה: '+l.notes[0].t:''],link);
    syncTasks(l); const g=gN(l), T=openTasks(l), late=T.filter(tOver);
    if(Q(/משימ|לעשות|חסר|מוכן/)) return say(T.length?['אצל '+l.names+' פתוחות '+n1(T.length,'משימה אחת','משימות')+(late.length?', '+late.length+' באיחור':'')+':'].concat(top(T,k=>k.n+', עד '+fds(k.due)+(tOver(k)?' (באיחור)':''))):'אצל '+l.names+' אין משימות פתוחות.',link);
    if(Q(/ספק|צלם|די ?ג'?יי|תקליטן|פרחים/)){ const v=e.vendors.filter(x=>!x.na); return say(v.length?['הספקים של '+l.names+':'].concat(v.map(x=>x.c+': '+x.n+(x.arrive?', מגיע ב-'+x.arrive:', אין שעת הגעה')+(x.phone?', '+x.phone:''))):'אצל '+l.names+' עוד לא רשומים ספקים.',link) }
    if(Q(/אלרג|מיוחד|טבעונ|צמחונ|גלוטן/)) return say(['אלרגיות: '+(e.menu.alg.state==='none'?'נבדק, לא דווחו':e.menu.alg.state==='text'?e.menu.alg.text:'עוד לא נבדק')+'.',e.menu.special.length?'מנות מיוחדות: '+e.menu.special.map(x=>x.n+' '+x.c).join(', ')+'.':'לא רשומות מנות מיוחדות.'],link);
    if(Q(/טעימות/)){ const x=e.menu.tasting; return say(x.state==='done'?'הטעימות של '+l.names+' התקיימו'+(x.date?' ב-'+fdl(x.date):'')+'.':x.date?'הטעימות של '+l.names+': '+fdl(x.date)+(x.from?', '+x.from:'')+'.':'ל'+l.names+' עוד לא נקבע ערב טעימות.',link) }
    if(Q(/תפריט|אוכל|(^|[^א-ת])ה?בר(?![א-ת])/)) return say(['התפריט '+(menuOk(l)?'אושר':e.menu.approved?'השתנה אחרי האישור, וצריך לאשר שוב':'עוד לא אושר')+'.','בר: '+(e.menu.bar||'לא הוזן')+'.'],link);
    if(Q(/חוזה|חתמו|חתום/)) return say('החוזה של '+l.names+' '+(e.contract.signed?'חתום':'עוד לא חתום')+'.',link);
    if(Q(/שע(ה|ות)|מתחיל|נגמר|לו"?ז/)) return say(['האירוע של '+l.names+': '+e.contract.start+' עד '+e.contract.end+'.'].concat(e.sched.slice().sort((a,b)=>sk(a.t)<sk(b.t)?-1:1).map(s=>s.t+' '+s.n)),link);
    if(Q(/כמה.*(אורח|מוזמ)|אורחים|מוזמנים|כמות/)) return say(l.names+': התחייבות ל-'+g.commit+', '+(g.final?'כמות סופית '+g.final:'כמות סופית עוד לא אושרה (עד '+fds(finalDue(l))+')')+'.',link);
    const st=cState(l); return say([l.names+', '+fdl(l.date)+(diff(l.date)>=0?' (בעוד '+n1(diff(l.date),'יום אחד','ימים')+')':'')+'.',(g.final||g.commit)+' מוזמנים'+(g.final?'':', הכמות הסופית עוד לא אושרה')+'.',f?'שולמו '+fmt(f.paid)+' מתוך '+fmt(f.agreed)+'.':'','החוזה '+(e.contract.signed?'חתום':'לא חתום')+', התפריט '+(menuOk(l)?'אושר':'לא אושר')+'.',T.length?'הצעד הבא: '+T[0].n+', עד '+fds(T[0].due)+(late.length?'. '+n1(late.length,'משימה אחת','משימות')+' באיחור':'')+'.':'אין משימות פתוחות.','אפליקציה: '+st.t+'.'],link) }
  function read(t){ const W=when(t), Q=r=>r.test(t), names=who(t); if(W.bad) return say(BAD);
    if(Q(/מה אתה (יודע|יכול)|מה את (יודעת|יכולה)|עזרה|איך משתמשים/)) return hello();
    if(names.length>1&&names.length<=6&&!W.month) { pend={q:t}; return say('יש כמה זוגות שמתאימים. למי הכוונה?',[],{opts:names.map(l=>({t:l.names+(l.date?' · '+fds(l.date):''),id:l.id}))}) }
    if(names.length===1) return coupleAns(names[0],t);
    if(Q(/להם|שלהם|הזוג הזה|האירוע הזה/)&&(here()||lead(lastId))) return coupleAns(here()||lead(lastId),t);
    if(Q(/פנוי|פנויים|תפוס|זמינ/)&&!Q(/סיור/)){ if(W.date) return say(fdl(W.date)+': '+dayTxt(W.date)+'.',[L.day(W.date)]); const m=W.month||mKey(T0), out=[], y=+m.slice(0,4), mo=+m.slice(5)-1; for(let d=1;d<=new Date(y,mo+1,0).getDate();d++){ const x=new Date(y,mo,d); if(x>=T0&&!D.cal[dk(x)]&&(W.dow==null?[4,5,6].includes(x.getDay()):x.getDay()===W.dow)) out.push(dk(x)) }
      return say(out.length?[(W.dow==null?'חמישי, שישי ושבת פנויים':'ימי '+DOW[W.dow]+' פנויים')+' ב'+mLbl(m)+':',out.map(k=>pd(k).toLocaleDateString('he-IL',{weekday:'short',day:'numeric',month:'numeric'})).join(' | ')]:'אין תאריכים כאלה פנויים ב'+mLbl(m)+'.',[L.day(out[0]||m+'-01')]) }
    if(Q(/סיור/)){ if(Q(/פנוי|אפשר/)) return say(['הזמנים הפנויים הקרובים לסיור:'].concat(nextFree(5).map(x=>tourWhen({date:x.k,time:x.tm}))),[L.v('tours','לסיורים')]); const a=W.date?upcomingTours().filter(x=>x.date===W.date):upcomingTours(); return say(a.length?['סיורים '+(W.date?'ב-'+fdl(W.date):'קרובים')+':'].concat(top(a,x=>tourWhen(x)+' · '+lead(x.lead).names+(x.note?' ('+x.note+')':''),8)):'אין סיורים '+(W.date?'ב-'+fdl(W.date):'קרובים')+'.',[L.v('tours','לסיורים')]) }
    if(Q(/הודע|מחכ.*תשובה|לענות/)){ const o=openMsgs(), by=[...new Map(o.map(x=>[x.l.id,x])).values()]; return say(by.length?[n1(by.length,'זוג אחד מחכה','זוגות מחכים')+' לתשובה:'].concat(top(by,x=>x.l.names+': "'+String(x.m.t).slice(0,90)+'"')):'אין הודעות שמחכות לתשובה.',by.slice(0,3).map(x=>L.chat(x.l))) }
    if(Q(/רווח|הפסד|הוצאות|הוצאנו/)&&!Fin.ok()) return say('הוצאות ורווח פתוחים רק למנהל האולם.');
    if(Q(/רווח|הפסד|הוצאות|הוצאנו/)){ const m=W.month||mKey(T0), r=Fin.pl([m]), nd=!(D.exps||[]).length&&!Object.values(D.costs||{}).some(v=>+v>0), go_={t:'לכספים',a:'data-oafin="'+m+'"'}; return say([mLbl(m)+', לפי חודש האירוע'+(m>mKey(T0)?' (צפי)':'')+':','הכנסות: '+fmt(r.rev),'הוצאות: '+fmt(r.cost),nd?'עוד לא הוזנו הוצאות, ולכן אי אפשר לחשב רווח.':(r.profit<0?'הפסד: ':'רווח: ')+fmt(Math.abs(r.profit)),!nd&&r.noCost?'יש אירועים בלי עלויות ('+r.noCost+'), ולכן הרווח נראה גבוה מהאמיתי.':''],[go_]) }
    if(Q(/חייב|חוב|יתר|פיגור|לגבות|לא שילמ/)){ const O=owedList(), s=a=>a.reduce((x,y)=>x+y.amt,0); return say([O.late.length?'באיחור '+fmt(s(O.late))+':':'אין תשלומים באיחור.'].concat(top(O.late,x=>x.l.names+', '+fmt(x.amt)+', היה עד '+fds(x.due)),O.fut.length?['עוד לא הגיע הזמן '+fmt(s(O.fut))+':']:[],top(O.fut,x=>x.l.names+', '+fmt(x.amt)+', עד '+fds(x.due)),O.ref.length?['להחזיר לזוגות: '+fmt(s(O.ref))+'.']:[]),[Fin.ok()?L.v('fin','לכספים'):L.v('rep','לדוחות')].concat(O.late.slice(0,2).map(x=>L.couple(x.l)))) }
    if(Q(/הכנס|מכר|נסגרו|סגרנו|סיכום ה?חודש|כמה לידים/)){ const m=W.month||mKey(T0), r=repMonth(m); return say([mLbl(m)+':','לידים חדשים: '+r.nw.length,'סיורים שהתקיימו: '+r.tours,'הצעות שנשלחו: '+r.quotes,'אירועים שנסגרו: '+r.won.length+(r.won.length?', בסך '+fmt(r.rev):''),'לידים שלא נסגרו: '+r.lost.length],[L.v('rep','לדוחות')]) }
    if(Q(/לא (דיבר|יצר|ענינ|חזר)|בלי קשר|נשכח|לחזור אלי/)){ const a=active().filter(l=>Date.now()-l.last>=5*DAY).sort((x,y)=>x.last-y.last); return say(a.length?['לידים בלי קשר 5 ימים ומעלה:'].concat(top(a,l=>l.names+', קשר אחרון '+ago(l.last)+' ('+stgName(l)+')')):'עם כל הלידים הפעילים היה קשר ב-5 הימים האחרונים.',a.slice(0,3).map(L.couple)) }
    if(Q(/ליד|פני(י)?ות/)){ const a=active(), c=s=>a.filter(l=>l.stage===s).length; return say(['יש '+a.length+' לידים פעילים: '+c('new')+' חדשים, '+c('tour')+' בשלב סיור, '+c('quote')+' עם הצעה.'].concat(top(a.filter(l=>l.next&&diff(l.next.due)<=0),l=>'לטיפול: '+l.names+', '+l.next.txt)),[L.v('leads','ללידים')]) }
    if(Q(/איחור|מתעכב/)||Q(/משימ/)&&!Q(/היום/)){ const a=events().filter(l=>l.ev).flatMap(l=>{ syncTasks(l); return openTasks(l).filter(tOver).map(k=>({l,k})) }); return say(a.length?[n1(a.length,'משימה אחת','משימות')+' באיחור:'].concat(top(a,x=>x.l.names+': '+x.k.n+', היה עד '+fds(x.k.due),8)):'אין משימות באיחור.',[...new Set(a.map(x=>x.l))].slice(0,3).map(L.couple)) }
    if(Q(/אפליקציה/)){ const a=closed().filter(l=>diff(l.date)>=0&&l.app!=='prep'); return say(a.length?['עוד לא באפליקציה:'].concat(top(a,l=>l.names+' ('+cState(l).t+')')):'כל הזוגות עם אירוע קרוב מחוברים לאפליקציה.',a.slice(0,3).map(L.couple)) }
    if(Q(/מחירים|מחיר למנה|מחיר למוזמן|כמה עול/)){ const P=VENUE.prices.days; return say(['מחיר למוזמן לפי ההגדרות של האולם:'].concat(Object.values(P).map(p=>p.name+': '+fmt(p.pp)+', מינימום '+p.min+' מוזמנים'))) }
    if(W.date&&!Q(/לטפל|דחוף/)&&!(W.date===dk(T0)&&!Q(/אירוע/))) return say([fdl(W.date)+': '+dayTxt(W.date)+'.'].concat(upcomingTours().filter(x=>x.date===W.date).map(x=>'סיור ב-'+x.time+' · '+lead(x.lead).names)),[L.day(W.date)]);
    if(Q(/אירוע|חתונ|יומן/)){ let a=evs(); if(W.month) a=closed().filter(l=>l.date.slice(0,7)===W.month); else if(Q(/השבוע/)) a=a.filter(l=>diff(l.date)<=6-T0.getDay()); else if(Q(/שבוע הבא/)) a=a.filter(l=>{ const d=diff(l.date)-(7-T0.getDay()); return d>=0&&d<7 }); return say(a.length?['אירועים'+(W.month?' ב'+mLbl(W.month):' קרובים')+':'].concat(top(a,l=>fdl(l.date)+' · '+l.names+', '+(gN(l).final||gN(l).commit||l.guests)+' מוזמנים',8)):'אין אירועים סגורים בזמן הזה.',a.slice(0,2).map(L.couple).concat(L.v('cal','ליומן'))) }
    if(Q(/היום|דחוף|לטפל|על הפרק|מה חשוב|בוקר טוב|מה קורה|סיכום|מה יש/)){ const a=todayItems(); return say(a.length?[n1(a.length,'דבר אחד','דברים')+' לטיפול'+(a.length>6?'. הראשונים':'')+':'].concat(top(a,x=>x.who+': '+x.what)):'אין שום דבר פתוח להיום.',[...new Set(a.map(x=>x.lid).filter(Boolean))].map(lead).filter(Boolean).slice(0,3).map(L.couple)) }
    if(here()) return coupleAns(here(),t); return null }
  const hello=()=>say('אפשר לשאול אותי על כל מה שרשום במשרד: אירועים, לידים, סיורים, תשלומים, משימות והודעות.\nאפשר גם לבקש שאוסיף: תאריך ליומן, סיור, ליד, משימה, הערה או הודעה לזוג. תמיד אראה לכם לפני שמשהו נשמר.'+(on?'\nאני עונה בעזרת AI ויכול לטעות. סכומים ומועדים חשובים כדאי לבדוק גם במסך עצמו.':''));
  /* missed: ה-AI היה אמור לענות ולא ענה */
  let missed=false; const lost=()=>say(missed?'ה-AI לא ענה הפעם, ובלעדיו אני מבין רק שאלות פשוטות. נסו שוב בעוד רגע, או כתבו את שם הזוג ומה צריך.':'לא הבנתי את הבקשה. נסו לכתוב את שם הזוג ומה צריך, למשל "תקבע סיור למיכל ויובל ביום שלישי ב-16:00".');

  /* תשובה לשאלה ששאלתי: ממלאת את מה שחסר. אם זו בקשה חדשה, הקודמת נעזבת */
  function fill(t){ const p=pend; if(!p||!p.a) return null; if(/^(לא|עזוב|עזבי|ביטול|בטל|לא משנה)[.! ]*$/.test(t)){ pend=null; return say('בסדר, עזבתי את זה.') }
    const a=Object.assign({},p.a), k=p.need, W=when(t), c=clock(W.rest); if(W.bad&&k!=='text') return say(BAD); if(k!=='text'&&V_ADD.test(t)&&t.split(' ').length>2) return null;
    if(k==='lead'){ const w=who(t); if(!w.length) return null; if(w.length>1) return say('יש כמה זוגות שמתאימים. למי הכוונה?',[],{opts:w.slice(0,6).map(l=>({t:l.names,id:l.id}))}); a.lead=w[0].id }
    else if(k==='date'){ if(!W.date) return null; a.date=W.date; if(c.time) a.time=c.time } else if(k==='time'){ const n=c.time||(/^(\d{1,2})$/.test(t)?clock('בשעה '+t).time:null); if(!n&&!W.date) return null; if(n) a.time=n; if(W.date) a.date=W.date }
    else if(k==='guests'){ const m=/\d{2,4}/.exec(t); if(!m) return null; a.guests=+m[0] } else a[k]=t;
    pend=null; return finish(a) }
  /* מי שנבחר הוא אירוע סגור ולא ליד: פגישה הופכת למשימה */
  function finish(a){ const l=a.lead&&lead(a.lead); if(a.do==='tour'&&l&&l.stage==='closed') return propose({do:'task',lead:a.lead,date:a.date,text:(a.text||'פגישה')+(a.time?' בשעה '+a.time:'')}); return propose(a) }
  const local=t=>{ t=norm(t); return fill(t)||(pend=null,write(t))||read(t)||lost() };

  /* ---------- שרת AI ----------
     נשלחים: שמות, תאריכים, סכומים, משימות, הערות והודעות. הוצאות ורווח נשלחים רק כשמנהל שואל. לא נשלחים: מספרי טלפון, תעודות זהות וכרטיסים, חוזים, חתימות ותמונות.
     במקום מספר טלפון נשלח סימן כמו TEL3, ובמקום המזהה הארוך של זוג נשלח מספר קצר. כאן בדפדפן הם מוחלפים חזרה. */
  let TELS=[], IDS=[];
  const PH=/(?<!\d|\d-)(?:\+?972[ -]?|0)\d(?:[ -]?\d){7,8}(?!\d)/g, CARD=/(?<!\d)(?:\d{13,19}|\d{4}[ -]\d{4}[ -]\d{4}[ -]\d{4})(?!\d)/g, IDN=/(?<!\d)\d{9}(?!\d)/g;
  const hide=v=>typeof v==='string'?v.replace(CARD,'[מספר מוסתר]').replace(PH,x=>{ const p=normPh(x); let i=TELS.indexOf(p); if(i<0) i=TELS.push(p)-1; return 'TEL'+(i+1) }).replace(IDN,'[מספר מוסתר]'):Array.isArray(v)?v.map(hide):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,hide(x)])):v;
  const show=s=>String(s==null?'':s).replace(/TEL[ -]?(\d{1,3})(?!\d)/gi,(x,i)=>TELS[i-1]||'(המספר לא רשום)');
  const rid=id=>{ let i=IDS.indexOf(id); if(i<0) i=IDS.push(id)-1; return i+1 }, idOf=x=>IDS[Number(x)-1];
  const cut=(s,n)=>String(s==null?'':s).slice(0,n), dayOf=t=>t?dk(new Date(t)):undefined, wd=k=>k?DOW[pd(k).getDay()]:undefined, tot=a=>a.reduce((s,x)=>s+(+x.amt||0),0), mon=(m,n)=>Array.from({length:n},(_,i)=>mAdd(m,i));
  /* מה שהאולם הגדיר: מחירים, תפריט, חבילות, תנאים וספקים */
  function hallInfo(){ const V=VENUE, P=V.prices||{}, A=x=>Array.isArray(x)?x:[]; return {capacity:V.capacity,
    prices:{per_guest:Object.values(P.days||{}).map(p=>({day:p.name,price:p.pp,min_guests:p.min})),winter:P.winter&&{months:A(P.winter.months).map(i=>MON[i]),less_per_guest:P.winter.off},hours_included:P.hoursIncluded,extra_hour:P.hourExtraPrice,deposit_percent:P.depositPct},
    kashrut:A(V.kashrut).map(k=>({name:k.name,extra_per_guest:k.add})),menu:A(V.menu).map(x=>({what:x.name,included:x.base,extra_item_per_guest:x.unit,items:A(x.items)})),options:A(V.options).map(o=>({name:o.name,price:o.price})),
    packages:A(V.required).map(r=>({what:r.name,choices:A(r.packs).map(p=>({name:p.name,price:p.price,per_guest:p.pp,includes:p.desc}))})),terms:V.terms,cancellation:A(V.cancellation).map(c=>({before_event:c.label,cancel_percent:c.cancel,date_change_percent:c.change})),
    facilities:A(V.facilities).map(x=>x.name+': '+x.v+(x.note?' ('+x.note+')':'')),vendors:A((V.vendors||{}).categories).filter(c=>A(c.list).length).map(c=>({field:c.name,list:c.list.map(v=>v.name+', '+v.lo+' עד '+v.hi)}))} }
  /* כספים, למנהל בלבד. ברירת המחדל זהה לעמוד הכספים: לפי חודש האירוע */
  function money(m){ const X=D.exps||[], none=!X.length&&!Object.values(D.costs||{}).some(v=>+v>0), one=x=>({what:cut(x.n,80),type:x.cat,amount:x.amt,date:x.date,event:x.ev&&lead(x.ev)?lead(x.ev).names:undefined}), sumOf=ms=>{ const r=Fin.pl(ms); return {income:r.rev,costs:r.cost,profit:none?null:r.profit,events:r.n,events_without_costs:r.noCost||undefined} };
    return {no_expenses_entered:none||undefined,months:mon(mAdd(m,-5),12).map(k=>Object.assign({month:k},sumOf([k]))),this_year:sumOf(mon(m.slice(0,4)+'-01',12)),received_this_month:tot(Fin.moves([m])),spent_this_month:Fin.spent([m]),
      hall_must_pay:X.filter(x=>!x.rep&&!x.paid).slice(0,30).map(one),expenses:X.filter(x=>!x.rep).sort((a,b)=>a.date<b.date?1:-1).slice(0,40).map(one),every_month:X.filter(x=>x.rep&&(!x.to||x.to>=m)).slice(0,30).map(x=>({what:cut(x.n,80),type:x.cat,amount:x.amt})),estimated_cost:{food_per_guest:(D.costs||{}).food,bar_per_guest:(D.costs||{}).bar,staff_per_event:(D.costs||{}).staff}} }
  function facts(q){ const m=mKey(T0), fin=Fin.ok(), today=dk(T0), C0=closed();
    const brief=l=>{ const o={id:rid(l.id),names:l.names,stage:stgName(l),date:l.date||null,day:wd(l.date),guests:l.guests};
      if(l.stage==='closed'){ try{ const f=fN(l), b=finBal(l), g=gN(l); o.guests=g.final||g.commit||l.guests; o.agreed=f.agreed; o.paid=f.paid; o.balance=b.bal; if(f.nxt) o.next_payment={what:f.nxt.n,amount:f.nxt.amt,due:f.nxt.due}; if(l.ev){ syncTasks(l); const T=openTasks(l); o.open_tasks=T.length; o.late_tasks=T.filter(tOver).slice(0,5).map(k=>cut(k.n,80)); o.app=cState(l).t } }catch(e){} }
      else { o.source=l.src; o.last_contact_days=Math.floor((Date.now()-l.last)/DAY); if(l.q) o.quote=l.q.total; if(l.next) o.next=cut(l.next.txt,160)+' ('+l.next.due+')'; if(l.stage==='lost') o.lost=cut(l.lost,120) } return o };
    const deep=l=>{ const o=brief(l), e=l.ev, p=l.prog; o.phone=l.phone||null; o.source=l.src; o.first_contact=dayOf(l.at); o.notes=l.notes.slice(0,8).map(n=>(n.ts?dayOf(n.ts)+': ':'')+cut(n.t,300)); o.can_message=canChat(l);
      o.chat=(l.msgs||[]).slice(-8).map(x=>({from:x.v?'האולם':'הזוג',date:dayOf(x.at),text:cut(x.t,400),waiting:!x.v&&!x.done||undefined})); o.history=(l.hist||[]).slice(0,8).map(h=>dayOf(h.ts)+': '+cut(h.t,160));
      if(l.q) o.quote_details={total:l.q.total,deposit:l.q.dep,sent:dayOf(l.q.sentAt),opened_times:l.opens?l.opens.n:0,last_opened:l.opens?dayOf(l.opens.last):undefined,approved:l.q.state!=='sent',old_date:!!l.q.stale||undefined};
      if(p&&l.app==='prep') o.couple_app={tasks_done:p.done,tasks_total:p.tot,late:p.late,invited:p.rsvp.inv,coming:p.rsvp.yes,not_coming:p.rsvp.no,last_active:dayOf(p.active)};
      if(l.pay&&l.pay.rec) o.payments_received=l.pay.rec.slice(-12).map(r=>({amount:r.amt,date:dayOf(r.on),method:r.method}));
      if(e){ const g=gN(l); o.guests_agreed=g.commit; o.guests_final=g.final; o.final_count_due=finalDue(l); o.hours=[e.contract.start,e.contract.end]; o.contract_signed=!!e.contract.signed; o.menu_approved=menuOk(l); o.bar=e.menu.bar; o.allergies=e.menu.alg; o.special_meals=e.menu.special; o.tasting={state:e.menu.tasting.state,date:e.menu.tasting.date,from:e.menu.tasting.from};
        o.vendors=e.vendors.filter(v=>!v.na).map(v=>({field:v.c,name:v.n,arrives:v.arrive||null,phone:v.phone||undefined,needs:v.need||undefined})); o.schedule=e.sched.map(s=>s.t+' '+s.n); o.tasks=e.tasks.filter(k=>k.status==='open').map(k=>({task:k.n,due:k.due,automatic:!!k.auto})); o.payments=fN(l).L.map(x=>({what:x.n,amount:x.amt,paid:x.paid,due:x.due})); o.additions=(e.changes||[]).map(c=>({what:c.n,amount:c.amt})) }
      if(fin&&l.stage==='closed') try{ const c=Fin.evCost(l); o.event_profit={income:Fin.income(l),costs:c.any?c.sum:null} }catch(x){} return o };
    /* על מי מדובר: מי שהתיק שלו פתוח, מי שהוזכר בשאלה, ואם לא הוזכר אף אחד אז מי שדיברנו עליו קודם */
    const talk=()=>{ for(const x of log.slice(-9,-1).reverse()) if(x.me){ const w=who(norm(x.t)); if(w.length) return w } return [] }, W=who(norm(q));
    const F=[...new Set([here()].concat(W.length?W:[lead(lastId)].concat(talk())).filter(Boolean))].slice(0,4), O=owedList(), owe=x=>({id:rid(x.l.id),names:x.l.names,amount:x.amt,due:x.due}), by={}, free={}, part=[], cap=(k,a,n)=>{ if(a.length>n) part.push(k); return a.slice(0,n) };
    const A=active().sort((a,b)=>b.last-a.last), X=D.leads.filter(l=>l.stage==='lost').sort((a,b)=>b.last-a.last), TR=upcomingTours(), TD=todayItems(), M=openMsgs(), EV=C0.filter(l=>l.date>=today).sort((a,b)=>a.date<b.date?-1:1).concat(C0.filter(l=>l.date<today&&diff(l.date)>=-60).sort((a,b)=>a.date<b.date?1:-1)), stages={}; A.forEach(l=>{ const s=stgName(l); stages[s]=(stages[s]||0)+1 });
    C0.forEach(l=>{ const k=String(l.date).slice(0,7), g=gN(l), b=by[k]=by[k]||{events:0,guests:0,agreed:0}; b.events++; b.guests+=+(g.final||g.commit||l.guests)||0; try{ b.agreed+=fN(l).agreed }catch(e){} });
    mon(m,15).forEach(k=>{ const y=+k.slice(0,4), n=+k.slice(5)-1, o=free[k]={}; for(let d=1;d<=new Date(y,n+1,0).getDate();d++){ const x=new Date(y,n,d); if(x>=T0&&!D.cal[dk(x)]) (o[DOW[x.getDay()]]=o[DOW[x.getDay()]]||[]).push(d) } });
    const f={hall:VENUE.name,worker:fin?'מנהל':'מכירות',hall_info:{},next_days:Array.from({length:21},(_,i)=>{ const k=dk(addD(T0,i)); return k+' '+wd(k) }),free_days:free,
      counts:{upcoming_events:C0.filter(l=>l.date>=today).length,active_leads:A.length,active_leads_by_stage:stages,not_closed:X.length,upcoming_tours:TR.length,to_do_today:TD.length,messages_waiting:M.length},
      events_by_month:by,events:cap('events',EV,150).map(brief),leads:cap('leads',A,150).map(brief),not_closed:cap('not_closed',X,20).map(brief),
      calendar:[],tours:cap('tours',TR,60).map(t=>({lead:rid(t.lead),names:lead(t.lead).names,date:t.date,day:wd(t.date),time:t.time,note:cut(t.note,200)||undefined})),tour_free:nextFree(20).map(x=>x.k+' '+wd(x.k)+' '+x.tm),
      today:cap('today',TD,30).map(x=>x.who+': '+x.what),messages:cap('messages',M,30).map(x=>({lead:rid(x.l.id),names:x.l.names,text:cut(x.m.t,300)})),
      owed:{late_total:tot(O.late),late:cap('owed.late',O.late,40).map(owe),not_due_yet_total:tot(O.fut),to_refund_total:tot(O.ref)},
      months:mon(mAdd(m,-11),12).map(x=>{ const r=repMonth(x); return {month:x,new_leads:r.nw.length,tours_held:r.tours,quotes:r.quotes,closed:r.won.length,closed_value:r.rev,lost:r.lost.length} }),sources:SRC,payment_methods:PAY_METHODS};
    try{ f.hall_info=hallInfo() }catch(e){} if(fin) try{ f.finance=money(m) }catch(e){}
    /* לא יותר מדי: קודם מקצרים את מה שהכי פחות חשוב. מי ששואלים עליו נמצא תמיד במלואו ב-in_focus.
       הנתונים הכלליים לא תלויים בשאלה, ולכן Claude קורא אותם פעם אחת וזוכר לשאלות הבאות: מהיר יותר וזול יותר */
    const size=o=>new TextEncoder().encode(JSON.stringify(o)).length; for(const [k,n] of [['not_closed',5],['leads',60],['events',80],['leads',25],['events',40],['leads',10],['events',10]]) while(f[k].length>n&&size(f)>100000){ f[k]=f[k].slice(0,Math.max(n,Math.ceil(f[k].length*.75))); part.push(k) }
    /* יום של אירוע שכבר מופיע ב-events לא נכתב פעם שנייה ביומן */
    const shown=new Set(f.events.map(e=>e.date)); f.calendar=cap('calendar',Object.keys(D.cal).filter(k=>k>=today&&!(D.cal[k].type==='booked'&&shown.has(k))).sort(),120).map(k=>({date:k,status:dayTxt(k)})); if(part.length) f.shortened=[...new Set(part)];
    const near=F.map(deep); while(near.length>1&&size(near)>40000) near.pop(); f.screen=view==='couple'?'התיק של '+(here()||{names:''}).names:VN[view]; f.in_focus=near; return f }
  const user=()=>{ try{ return window.Cloud&&firebase.auth().currentUser||null }catch(e){ return null } };
  /* יש רשתות שחוסמות את הכתובת הרגילה, ולכן יש גם שנייה. אם הראשונה נכשלת או שותקת, מנסים גם את השנייה, ומי שענתה נשארת ראשונה.
     on = ה-AI מוכן. כל עוד הוא לא מוכן בודקים שוב, לכל היותר פעם בדקה, כך שמסך פתוח עובר לבד ל-AI ובחזרה. */
  const hit=(u,o,ms)=>{ const c=new AbortController(), t=setTimeout(()=>c.abort(),ms), end=()=>clearTimeout(t); return fetch(u,{...o,signal:c.signal}).then(x=>x.json()).then(j=>{ end(); return j },e=>{ end(); throw e }) };
  const first=u=>{ if(HOSTS[0]!==u) HOSTS.reverse() };
  const look=()=>new Promise((res,rej)=>{ const L=HOSTS.slice(); let i=0, left=L.length, t, done=false; const go=()=>{ clearTimeout(t); if(done||i>=L.length) return; const u=L[i++]; t=setTimeout(go,1200); hit(u,{},6000).then(j=>{ if(!j||!j.ok) throw new Error('bad'); if(!done){ done=true; clearTimeout(t); first(u); res(j) } }).catch(e=>{ if(!--left) rej(e); else go() }) }; go() });
  /* קישור לבדיקה: ‎?ai=1 מפעיל את ה-AI בדפדפן הזה גם לפני שהוא נפתח לכולם */
  const TRY=/[?&]ai=1(?!\d)/.test(location.search), stale=()=>!on&&!run&&!!user()&&Date.now()-at>=60000;
  const probe=()=>run||(stale()?run=look().then(j=>{ on=!!(j.office||(TRY&&j.key)); sim=!j.live },()=>{ on=false; sim=false }).then(()=>{ at=Date.now(); run=null }):Promise.resolve());
  const post=async(o,tk)=>{ let err; for(const u of HOSTS.slice()) try{ const j=await hit(u+'office',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tk},body:JSON.stringify(o)},50000); first(u); if(j&&j.e==='off'){ on=false; at=Date.now() } return j }catch(e){ err=e; if(e.name!=='TypeError') break } on=false; at=Date.now(); throw err };
  const ERR={month:'הגעתם למספר השאלות של החודש, ולכן עד סוף החודש אענה לפי כללים קבועים.',slow:'יותר מדי שאלות ברצף. נסו שוב בעוד חצי דקה.'}; let told=false;
  async function remote(q){ TELS=[]; IDS=D.leads.map(l=>l.id); const tk=await user().getIdToken(), f=hide(facts(q)), h=log.filter(m=>m.t).slice(-9,-1).map(m=>[m.me?0:1,hide(m.t.slice(0,1200))]);
    const r=await post({q:hide(q),h,f},tk); if(!r||r.e==='slow') return r&&say(ERR.slow); if(r.e==='month'&&!told){ told=true; return [say(ERR.month)].concat(local(q)) } if(r.e||!r.answer) return null;
    const t=show(r.answer), A=(r.actions||[]).map(a=>clean(Object.assign({},a,{lead:idOf(a.lead),text:show(a.text),names:show(a.names),phone:show(a.phone)}))).filter(Boolean).slice(0,5);
    const S=(r.show||[]).map(idOf).map(lead).filter(Boolean); if(S.length) lastId=S[0].id; if(!A.length) return say(t,S.map(L.couple)); return A.map((a,i)=>propose(a,i?'':t)) }

  /* ---------- תצוגה ---------- */
  const SPARK='<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9Z"/><path d="M19 16v4M17 18h4"/>', svg=p=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+p+'</svg>';
  const txt=t=>esc(String(t).replace(/\*\*/g,'').replace(/₪ /g,'₪'+NB)).replace(/\n+/g,'<br>');
  const lnk=x=>x.h?`<a class="oa-l" target="_blank" rel="noopener" href="${esc(x.h)}">${esc(x.t)}</a>`:`<button class="oa-l" ${x.a}>${esc(x.t)}</button>`;
  function card(m,i){ const a=m.act, X=ACT[a.do], l=a.lead?lead(a.lead):null; if(m.st) return `<div class="oa-c done"><b>${X.n}</b><span>${m.st}</span></div>`;
    const r=X.need.includes('lead')&&!l?{e:'הזוג כבר לא נמצא במערכת.'}:X.check(a,l); return `<div class="oa-c"><small>ממתין לאישור שלכם</small><b>${X.n}</b>${r.e?`<p class="oa-w">${txt(r.e)}</p>`:`<dl>${r.r.filter(Boolean).map(x=>`<div><dt>${esc(x[0])}</dt><dd>${txt(x[1])}</dd></div>`).join('')}</dl>${r.w?`<p class="oa-w">${txt(r.w)}</p>`:''}`}<div class="oa-b">${r.e?'':`<button class="btn h-dark" data-oaok="${i}">${X.ok}</button>`}<button class="btn" data-oano="${i}">${r.e?'סגירה':'ביטול'}</button></div></div>` }
  function bub(m,i){ if(m.me) return `<div class="oa-m me">${txt(m.t)}</div>`; const last=i===log.length-1; return `<div class="oa-m">${m.t?`<div class="oa-t">${txt(m.t)}</div>`:''}${m.act?card(m,i):''}${m.links&&m.links.length?`<div class="oa-ls">${m.links.map(lnk).join('')}</div>`:''}${m.opts&&m.opts.length&&last?`<div class="oa-ls">${m.opts.map(o=>`<button class="oa-l" data-oapick="${o.id}">${esc(o.t)}</button>`).join('')}</div>`:''}</div>` }
  const chips=()=>{ const h=here(), n=active()[0], e=evs()[0]; return h?['מה מצב התשלומים שלהם?','אילו משימות פתוחות להם?','תוסיף להם משימה: ']:['מה דחוף היום?','מי חייב לנו כסף?','אילו ימי חמישי פנויים ב'+MON[addD(T0,150).getMonth()]+'?',n?'תקבע סיור ל'+n.names:'תוסיף ליד חדש','תוסיף ליומן אירוע פרטי'] };
  const box=document.createElement('section'); box.id='oai'; box.setAttribute('aria-label','עוזר AI'); box.className='noprint';
  box.innerHTML=`<header>${svg(SPARK)}<b>עוזר AI</b><span id="oaTag" class="oa-tag" title="עונה לפי כללים קבועים מהנתונים שלכם. AI אמיתי עוד לא מחובר">הדמיה</span><button id="oaNew" title="שיחה חדשה">שיחה חדשה</button><button id="oaX" aria-label="סגירת העוזר">×</button></header><div id="oaLog" aria-live="polite"></div><div id="oaChips"></div><form id="oaF"><textarea id="oaT" rows="1" maxlength="600" placeholder="מה לבדוק או להוסיף?" aria-label="כתיבה לעוזר"></textarea><button class="btn h-dark" aria-label="שליחה">שליחה</button></form>`;
  document.body.appendChild(box);
  const fab=document.createElement('button'); fab.id='oaFab'; fab.className='noprint'; fab.innerHTML=svg(SPARK)+'עוזר AI'; fab.dataset.oai=''; document.body.appendChild(fab);
  let sig=''; function paint(force){ document.body.classList.toggle('oai-on',open); const b=document.querySelector('#nav [data-oai]'); if(b) b.setAttribute('aria-expanded',String(open)); if(!open||!D) return; $('oaTag').hidden=on; $('oaTag').textContent=sim?'הדמיה':'בלי AI כרגע'; $('oaTag').title='עונה לפי כללים קבועים מהנתונים שלכם. '+(sim?'AI אמיתי עוד לא מחובר':'ה-AI לא זמין כרגע, והוא יחזור לבד'); if(stale()) probe().then(()=>paint());
    const h=(log.length?log.map(bub).join(''):bub(hello(),-1))+(busy?'<div class="oa-m"><span class="oa-d" role="status" aria-label="העוזר כותב"><i></i><i></i><i></i></span></div>':''); if(h!==sig||force){ const el=$('oaLog'), grew=h.length>sig.length||force; sig=h; el.innerHTML=h; if(grew) el.scrollTop=el.scrollHeight }
    const c=log.length>2&&!here()?[]:chips(), ch=c.map(x=>`<button class="oa-l" data-oaq="${esc(x)}">${esc(x)}</button>`).join(''); if($('oaChips').innerHTML!==ch) $('oaChips').innerHTML=ch }
  const add=m=>{ (Array.isArray(m)?m:[m]).forEach(x=>{ log.push(x); seq++ }); if(log.length>60) log=log.slice(-40); keep() };
  async function ask(t){ t=String(t||'').trim().slice(0,600); if(!t||busy||!D) return; add({me:1,t}); busy=true; paint(true); let r=null;
    missed=false; try{ await probe(); if(on){ missed=true; r=await remote(t) } }catch(e){} if(!r){ try{ if(!on) await new Promise(z=>setTimeout(z,350)); r=local(t) }catch(e){ console.error(e); r=say('משהו השתבש ולא שיניתי דבר. נסו לכתוב את זה אחרת.') } }
    busy=false; add(r); paint(true) }
  function toggle(v){ open=v==null?!open:v; keep(); paint(true); if(open){ probe().then(()=>paint()); if(innerWidth>900) $('oaT').focus() } setTimeout(()=>{ try{ dispatchEvent(new Event('resize')) }catch(e){} },260) }
  /* בטלפון העוזר מכסה את המסך, ולכן נסגר כשעוברים למסך אחר */
  const aside_=()=>{ if(innerWidth<=900&&open) toggle(false) };
  document.addEventListener('click',e=>{ const q=s=>e.target.closest&&e.target.closest(s); let b;
    if(q('[data-oai]')) return toggle(); if(!box.contains(e.target)) return;
    if(q('#oaX')) return toggle(false); if(q('#oaNew')){ log=[]; pend=null; keep(); paint(true); $('oaT').focus(); return }
    if((b=q('[data-oaq]'))){ const t=b.dataset.oaq; if(/: $/.test(t)){ $('oaT').value=t; $('oaT').focus(); return } ask(t); return }
    if((b=q('[data-oapick]'))){ const l=lead(+b.dataset.oapick); if(!l||!pend) return; add({me:1,t:l.names}); if(pend.q){ const t=pend.q; pend=null; add(coupleAns(l,norm(t))) } else { const a=Object.assign({},pend.a,{lead:l.id}); pend=null; add(finish(a)) } paint(true); return }
    if((b=q('[data-oano]'))){ const m=log[+b.dataset.oano]; if(m) m.st='לא בוצע'; keep(); paint(true); return }
    if((b=q('[data-oaok]'))){ const m=log[+b.dataset.oaok]; if(!m||m.st||!m.act) return; const X=ACT[m.act.do], l=m.act.lead?lead(m.act.lead):null, r=X.need.includes('lead')&&!l?{e:1}:X.check(m.act,l); if(r.e){ paint(true); return } m.st='בוצע ✓'; let o=null; try{ o=X.run(m.act,l) }catch(x){ console.error(x) } if(!o) m.st='לא בוצע'; add(o||say('הפעולה לא הצליחה. בדקו את המסך המתאים.')); render(); paint(true); return }
    if((b=q('[data-oaday]'))){ aside_(); goDay(b.dataset.oaday); return } if((b=q('[data-oafin]'))){ aside_(); Fin.open(b.dataset.oafin,'pr'); return } if((b=q('[data-oago]'))){ aside_(); go(b.dataset.oago); return } if(q('[data-couple],[data-open],[data-chat]')) aside_() },true);
  $('oaF').addEventListener('submit',e=>{ e.preventDefault(); const i=$('oaT'), t=i.value; if(busy) return; i.value=''; i.style.height=''; ask(t) });
  $('oaT').addEventListener('input',e=>{ const i=e.target; i.style.height='auto'; i.style.height=Math.min(120,i.scrollHeight)+'px' });
  $('oaT').addEventListener('keydown',e=>{ if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){ e.preventDefault(); $('oaF').requestSubmit() } });
  box.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!$('sheet').classList.contains('on')){ e.stopPropagation(); toggle(false); const b=document.querySelector('#nav [data-oai]'); if(b) b.focus() } });
  const r0=render; render=function(){ const o=r0.apply(this,arguments); paint(); return o };
  window.OAI={ask,local,facts,clean,propose,when,clock,who,log:()=>log, count:()=>seq,set:x=>{ log=x||[]; pend=null },toggle,real:()=>on}; if(D){ nav(); paint(true) } if(open) probe().then(()=>paint());
})();
