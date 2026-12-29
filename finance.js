/* כספים: תשלומים, חובות, הוצאות ורווחיות. נטען אחרי הקוד של office.html ומשתמש באותם חישובים (fN, finBal, owedList).
   D.exps = הוצאות [{id,n,cat,amt,date,ev,paid,rep,to}]. ev = מזהה אירוע (0 = כללי). rep = קבועה כל חודש, מהחודש של date עד to.
   D.costs = עלות משוערת {food (לאורח), bar (לאורח), staff (לאירוע)}. הוצאה אמיתית באותה קטגוריה מחליפה את ההערכה.
   ההוצאות נשמרות בנפרד מהלידים, ולכן אף פעם לא נשלחות לאפליקציה של הזוג. */
const Fin=(()=>{
  let per=null, year=false, tab='ov';
  /* איש מכירות לא רואה את העמוד. הנתונים עצמם חסומים לו בשרת (firestore.rules, fin) */
  const ok=()=>!(window.Cloud&&Cloud.role&&Cloud.role()==='sales');
  const FOOD='אוכל ומטבח', BAR='בר ואלכוהול', STAFF='צוות ומלצרים', NOEV='כללי, לא לאירוע מסוים', ONCE='חד פעמית', MON='קבועה, כל חודש';
  const CATS=[FOOD,BAR,STAFF,'עיצוב ופרחים','שכירות וארנונה','חשמל, מים וגז','משכורות','תחזוקה וציוד','ביטוח ורישוי','אחר'];
  const TABS=[['ov','סקירה'],['in','תשלומים'],['debt','חובות'],['out','הוצאות'],['pr','רווחיות']];
  const sum=(a,f)=>a.reduce((s,x)=>s+(+(f?f(x):x)||0),0), X=()=>D.exps||[], C=()=>D.costs||{}, cur=()=>mKey(T0), M=()=>per||cur();
  const months=()=>year?Array.from({length:12},(_,i)=>M().slice(0,4)+'-'+String(i+1).padStart(2,'0')):[M()];
  const lblP=()=>year?'שנת '+M().slice(0,4):mLbl(M()), sg=n=>Math.round(n)<0?'₪ \u200e-'+Math.round(-n).toLocaleString('he-IL'):fmt(n||0), dNum=k=>k.split('-').reverse().map(Number).join('.');
  const day=t=>dk(new Date(t)), mOf=k=>String(k||'').slice(0,7), pc=(a,b)=>b>0?Math.round(a/b*100)+'%':'—';

  /* ---------- חישובים ---------- */
  const evsIn=m=>closed().filter(l=>mOf(l.date)===m);
  /* הכנסה מאירוע: אחרי גמר חשבון מאומת הסכום הסופי, ולפני כן מה שסוכם כולל שינויים */
  const income=l=>{ const b=finBal(l); return b.src==='settle'?b.st.total:b.f.agreed };
  function evCost(l){ const own=X().filter(x=>!x.rep&&x.ev===l.id), c=C(), g=gN(l).bill, est=[];
    [[FOOD,(+c.food||0)*g,g+' אורחים × '+fmt(c.food||0)],[BAR,(+c.bar||0)*g,g+' אורחים × '+fmt(c.bar||0)],[STAFF,+c.staff||0,'לאירוע']].forEach(([cat,amt,how])=>{ if(amt>0&&!own.some(x=>x.cat===cat)) est.push({cat,amt:Math.round(amt),how}) });
    return {own,est,sum:sum(own,x=>x.amt)+sum(est,x=>x.amt),any:!!(own.length+est.length)} }
  const repIn=(x,m)=>!!x.rep&&mOf(x.date)<=m&&(!x.to||m<=x.to);
  const isEv=x=>{ const l=x.ev&&lead(x.ev); return !!(l&&l.stage==='closed') };
  const fixedIn=m=>X().filter(x=>repIn(x,m)), genIn=m=>X().filter(x=>!x.rep&&!isEv(x)&&mOf(x.date)===m), adsIn=m=>sum(Object.values((D.ads||{})[m]||{}));
  /* אירוע שבוטל: מה שנשאר אצל האולם אחרי ההתחשבנות */
  const kept=l=>(+l.cx.paid||0)+(l.cx.dir==='refund'?-1:1)*cxAmt(l);
  function pl(ms){ const o={inc:0,cx:0,ev:0,fix:0,gen:0,ads:0,n:0,noCost:0,est:0,fut:0}; ms.forEach(m=>{ evsIn(m).forEach(l=>{ const c=evCost(l); o.n++; o.inc+=income(l); o.ev+=c.sum; if(!c.any) o.noCost++; if(c.est.length) o.est++; if(l.date>dk(T0)) o.fut++ });
      D.leads.forEach(l=>{ if(l.cx&&mKey(new Date(l.cx.at))===m) o.cx+=kept(l) }); o.fix+=sum(fixedIn(m),x=>x.amt); o.gen+=sum(genIn(m),x=>x.amt); o.ads+=adsIn(m) });
    o.rev=o.inc+o.cx; o.cost=o.ev+o.fix+o.gen+o.ads; o.profit=o.rev-o.cost; return o }
  /* תנועות כסף בפועל, לפי תאריך התשלום */
  function moves(ms){ const S=new Set(ms), r=[]; D.leads.forEach(l=>{ const nm={}; const recs=(l.pay&&l.pay.rec)||[]; if(recs.some(x=>x.on&&S.has(mKey(new Date(x.on))))) try{ payLines(l).forEach(x=>{ nm[x.key]=x.n }) }catch(e){}
      recs.forEach(x=>{ if(x.on&&S.has(mKey(new Date(x.on)))) r.push({l,on:x.on,amt:+x.amt||0,what:nm[x.key]||'תשלום',method:x.method||'',ref:x.ref||''}) });
      if(l.cx) (l.cx.recs||[]).forEach(x=>{ if(x.on&&S.has(mKey(new Date(x.on)))) r.push({l,on:x.on,amt:(l.cx.dir==='refund'?-1:1)*(+x.amt||0),what:l.cx.dir==='refund'?'החזר אחרי ביטול':'גבייה אחרי ביטול',method:x.method||'',ref:x.ref||''}) }) });
    return r.sort((a,b)=>b.on-a.on) }
  /* מה שכבר יצא בפועל. חודש עתידי לא נספר, והוצאה שסומנה "עוד לא שולם" לא נספרת */
  const spent=ms=>sum(ms.filter(m=>m<=cur()),m=>sum(fixedIn(m),x=>x.amt)+adsIn(m))+sum(X().filter(x=>!x.rep&&x.paid&&ms.includes(mOf(x.date))),x=>x.amt);
  const unpaid=()=>X().filter(x=>!x.rep&&!x.paid).sort((a,b)=>a.date<b.date?-1:1);
  const noData=()=>!X().length&&!Object.values(C()).some(v=>+v>0);

  /* ---------- חלקי מסך ---------- */
  const kpi=(t,v,d,to,cls)=>`<button class="fact fn-k" data-ftab="${to}"><small>${t}</small><b class="${cls||''}">${v}</b><span>${d}</span></button>`;
  const kv=(t,v,cls)=>`<div class="${cls||''}"><span>${t}</span><b>${v}</b></div>`;
  const head=(t,x)=>`<div class="sec-h" style="margin-top:0"><h2>${t}</h2>${x||''}</div>`;
  function plCard(P){ return `<div class="card">${head('איך נוצר הרווח','<small>'+lblP()+'</small>')}<div class="kv">${kv(P.n===1?'הכנסות מאירוע אחד':P.n?'הכנסות מ-'+P.n+' אירועים':'הכנסות מאירועים',fmt(P.inc))}${P.cx?kv('נשאר מאירועים שבוטלו',sg(P.cx)):''}${kv('עלויות האירועים'+(P.est?' (חלק לפי הערכה)':''),sg(-P.ev))}${kv('הוצאות קבועות',sg(-P.fix))}${kv('הוצאות כלליות',sg(-P.gen))}${kv('פרסום',sg(-P.ads))}${kv(!noData()&&P.profit<0?'הפסד':'רווח',noData()?'—':sg(P.profit),'fn-tot')}</div>${warn(P)}</div>` }
  function warn(P){ if(noData()) return `<div class="fn-w"><span>עוד לא הוזנו הוצאות, ולכן אי אפשר לחשב רווח.</span><button class="link" data-fcost>הזנת עלות לאורח</button></div>`;
    return P.noCost?`<div class="fn-w"><span>${P.noCost===1?'לאירוע אחד':'ל-'+P.noCost+' אירועים'} אין עלויות, ולכן הרווח נראה גבוה מהאמיתי.</span><button class="link" data-fcost>הזנת עלות לאורח</button></div>`:'' }
  function chart(){ const s=mAdd(M(),year?-(+M().slice(5)-1):-5), ms=Array.from({length:12},(_,i)=>mAdd(s,i)), R=ms.map(m=>Object.assign({m},pl([m]))), mx=Math.max(1,...R.map(r=>Math.max(r.rev,r.cost))), h=v=>v>0?Math.max(2,Math.round(v/mx*150)):0;
    return `<div class="card">${head('הכנסות מול הוצאות','<div class="fn-lg"><span><i class="a"></i>הכנסות</span><span><i class="b"></i>הוצאות</span></div>')}<p class="hint">לפי חודש האירוע. חודשים שעוד לא הגיעו הם צפי לפי מה שכבר נסגר. לחיצה על חודש פותחת אותו.</p>
      <div class="fn-sc"><div class="fn-ch">${R.map(r=>{ const t=mLbl(r.m)+': הכנסות '+fmt(r.rev)+', הוצאות '+fmt(r.cost)+(noData()?'':', '+(r.profit<0?'הפסד ':'רווח ')+fmt(Math.abs(r.profit))); return `<button data-fm="${r.m}" class="${!year&&r.m===M()?'on':''} ${r.m>cur()?'fut':''}" aria-label="${t}"><span class="fn-tip">${t.replace(': ','<br>').replace(/, /g,'<br>')}</span><span class="fn-b"><i class="a" style="height:${h(r.rev)}px"></i><i class="b" style="height:${h(r.cost)}px"></i></span><small>${mShort(r.m)}${r.m.slice(5)==='01'||r.m===s?'<br>'+r.m.slice(0,4):''}</small></button>` }).join('')}</div></div></div>` }
  const debtRow=x=>{ const late=diff(x.due)<0, d=Math.abs(diff(x.due)); return `<div class="row fn-d"><div class="tx" role="button" tabindex="0" data-owedgo="${x.l.id}"><b>${esc(x.l.names)}</b><small>${x.cx?'אחרי ביטול האירוע':'אירוע '+dNum(x.l.date)}${x.cx?'':' · '+(late?'':'עד ')+(late?(d===1?'יום אחד באיחור':d+' ימים באיחור'):dNum(x.due))}</small></div><b class="fn-a">${fmt(x.amt)}</b><span class="fn-ac"><a class="btn s" target="_blank" rel="noopener" href="${waLink(x.l,dunTxt(x))}">תזכורת בוואטסאפ</a><button class="btn s" data-fpay="${x.l.id}">רישום תשלום</button></span></div>` };
  const dunTxt=x=>'היי '+x.l.names+', תזכורת קטנה מ'+(VENUE.name||'האולם')+': נשאר תשלום של '+fmt(x.amt)+(x.cx?'':' עבור האירוע ב-'+dNum(x.l.date)+(diff(x.due)>=0?', עד '+dNum(x.due):''))+'. אם כבר שילמתם, אפשר להתעלם. תודה!';
  const byDue=a=>a.slice().sort((x,y)=>x.due<y.due?-1:1);

  /* ---------- לשוניות ---------- */
  function vOv(P){ const O=owedList(), mv=moves(months()), inn=sum(mv,x=>x.amt), out=spent(months()), soon=byDue(O.late.concat(O.fut)), up=unpaid();
    return chart()+`<div class="bal">${plCard(P)}
      <div class="card">${head('מי עוד צריך לשלם','<button class="link" data-ftab="debt">כל החובות</button>')}${soon.slice(0,4).map(debtRow).join('')||'<div class="empty">אין יתרות פתוחות.</div>'}${up.length?`<div class="fn-w"><span>האולם עוד צריך לשלם ${fmt(sum(up,x=>x.amt))} לספקים.</span><button class="link" data-ftab="debt">לפירוט</button></div>`:''}</div>
      <div class="card">${head('כסף שנכנס ויצא','<small>'+lblP()+'</small>')}<p class="hint">לפי תאריך התשלום בפועל, בלי קשר למועד האירוע.</p><div class="kv">${kv('התקבל מזוגות',sg(inn))}${kv('שולם על הוצאות',sg(-out))}${kv('הפרש',sg(inn-out),'fn-tot')}</div></div></div>` }
  function vIn(){ const mv=moves(months()), by={}; mv.forEach(x=>{ by[x.method||'לא צוין']=(by[x.method||'לא צוין']||0)+x.amt });
    return `<div class="card">${head('כל התשלומים: '+lblP(),'<button class="btn pri" data-fpay="">רישום תשלום</button>')}
     ${mv.length?`<div class="fn-by">${Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div><small>${esc(k)}</small><b>${sg(v)}</b></div>`).join('')}</div>
     <div class="fn-sc"><table class="tbl fn-t"><thead><tr><th>תאריך</th><th>זוג</th><th>על מה</th><th>איך שולם</th><th>אסמכתה</th><th>סכום</th></tr></thead><tbody>${mv.map(x=>`<tr data-owedgo="${x.l.id}" role="button" tabindex="0"><td>${dNum(day(x.on))}</td><td><b>${esc(x.l.names)}</b></td><td>${esc(x.what)}</td><td>${esc(x.method)||'—'}</td><td>${esc(x.ref)||'—'}</td><td><b>${sg(x.amt)}</b></td></tr>`).join('')}<tr class="rp-tot"><td colspan="5">סך הכול</td><td>${sg(sum(mv,x=>x.amt))}</td></tr></tbody></table></div>`:`<div class="empty big"><b>לא נרשמו תשלומים</b>ב${year?'שנה הזו':'חודש הזה'} עוד לא נרשם כסף שהתקבל.</div>`}</div>` }
  function vDebt(){ const O=owedList(), up=unpaid(), s=a=>fmt(sum(a,x=>x.amt)), blk=(t,a,e)=>`<div class="card">${head(t,'<b>'+s(a)+'</b>')}${byDue(a).map(debtRow).join('')||'<div class="empty">'+e+'</div>'}</div>`;
    const small=(x,t)=>`<div class="row" role="button" tabindex="0" data-owedgo="${x.l.id}"><div class="tx"><b>${esc(x.l.names)}</b><small>${t}</small></div><b>${fmt(x.amt)}</b></div>`;
    return `<p class="hint">המצב נכון להיום, בלי קשר לחודש שנבחר. כל סכום הוא של זוג אחד, בלי קיזוז בין זוגות.</p><div class="fn-stack">${blk('באיחור',O.late,'אין תשלומים באיחור.')}${blk('עוד לא הגיע המועד',O.fut,'אין תשלומים עתידיים.')}</div>
     <div class="bal"><div class="card">${head('האולם צריך לשלם לספקים','<b>'+s(up)+'</b>')}${up.map(x=>expRow(x,1)).join('')||'<div class="empty">אין הוצאות שמחכות לתשלום.</div>'}</div>
     <div class="card">${head('להחזיר לזוגות','<b>'+s(O.ref)+'</b>')}${O.ref.map(x=>small(x,x.cx?'אחרי ביטול האירוע':'אחרי גמר חשבון')).join('')||'<div class="empty">אין החזרים פתוחים.</div>'}${O.over.map(x=>small(x,'שולם יותר מהמוסכם, לבדיקה')).join('')}</div></div>` }
  const expRow=(x,due)=>{ const l=x.ev&&lead(x.ev); return `<div class="row" role="button" tabindex="0" data-fexp="${esc(x.id)}"><div class="tx"><b>${esc(x.n)}</b><small>${esc(x.cat)} · ${x.rep?'כל חודש מ'+mLbl(mOf(x.date))+(x.to?' עד '+mLbl(x.to):''):dNum(x.date)}${l?' · '+esc(l.names):''}</small></div>${!x.rep&&!x.paid?`<span class="tag ${x.date<dk(T0)?'b':'w'}">עוד לא שולם</span>`:''}<b>${fmt(x.amt)}</b></div>` };
  function vOut(){ const ms=months(), one=X().filter(x=>!x.rep&&ms.includes(mOf(x.date))).sort((a,b)=>a.date<b.date?1:-1), fx=X().filter(x=>ms.some(m=>repIn(x,m))), ads=sum(ms,adsIn), c=C();
    const est=(t,v,u)=>kv(t,+v>0?fmt(v)+' '+u:'<span class="tag w">לא הוזן</span>');
    return `<div class="bal"><div class="card">${head('הוצאות: '+lblP(),'<button class="btn pri" data-fexp="">הוספת הוצאה</button>')}${one.map(x=>expRow(x)).join('')||'<div class="empty">לא נרשמו הוצאות חד פעמיות.</div>'}</div>
     <div class="card">${head('עלות משוערת לאירוע','<button class="link" data-fcost>עריכה</button>')}<p class="hint">מחושב לבד בכל אירוע לפי מספר האורחים, עד שרושמים לו הוצאה אמיתית מאותו סוג.</p><div class="kv">${est('אוכל ומטבח',c.food,'לאורח')}${est('בר ואלכוהול',c.bar,'לאורח')}${est('צוות ומלצרים',c.staff,'לאירוע')}</div></div>
     <div class="card">${head('קבועות כל חודש','<b>'+fmt(sum(fx,x=>x.amt))+'</b>')}${fx.map(x=>expRow(x)).join('')||'<div class="empty">למשל שכירות, משכורות וחשמל. מוסיפים פעם אחת, וזה נספר בכל חודש.</div>'}</div>
     <div class="card">${head('פרסום','<b>'+fmt(ads)+'</b>')}<p class="hint" style="margin:0">מגיע מהדוח החודשי, כדי לא להזין פעמיים.${year?'':' <button class="link" data-fads>עריכת הפרסום ל'+mLbl(M())+'</button>'}</p></div></div>` }
  function vPr(P){ const L=months().flatMap(evsIn).sort((a,b)=>a.date<b.date?-1:1), R=L.map(l=>{ const c=evCost(l), i=income(l); return {l,c,i,p:i-c.sum} });
    return `<div class="card">${head('רווח לפי אירוע: '+lblP(),'<button class="link" data-fcost>עלות משוערת</button>')}<p class="hint">הכנסה פחות העלויות של האירוע עצמו, לפני הוצאות קבועות ופרסום. לחיצה על אירוע פותחת פירוט והוספת הוצאה.</p>
     ${R.length?`<div class="fn-sc"><table class="tbl fn-t"><thead><tr><th>אירוע</th><th>תאריך</th><th>אורחים</th><th>הכנסה</th><th>עלויות</th><th>רווח</th><th>אחוז רווח</th></tr></thead><tbody>${R.map(r=>`<tr data-fev="${r.l.id}" role="button" tabindex="0"><td><b>${esc(r.l.names)}</b></td><td>${dNum(r.l.date)}</td><td>${gN(r.l).bill}</td><td>${fmt(r.i)}</td><td>${r.c.any?fmt(r.c.sum)+(r.c.est.length?' <span class="tag">משוער</span>':''):'<span class="tag w">לא הוזן</span>'}</td><td><b class="${r.c.any&&r.p<0?'fn-neg':''}">${r.c.any?sg(r.p):'—'}</b></td><td>${r.c.any?pc(r.p,r.i):'—'}</td></tr>`).join('')}</tbody></table></div>`:`<div class="empty big"><b>אין אירועים סגורים</b>ב${year?'שנה הזו':'חודש הזה'} אין אירועים. אפשר לעבור חודש או לבחור "שנה".</div>`}</div><div class="bal one">${plCard(P)}</div>` }

  function view_(){ const P=pl(months()), O=owedList(), mv=sum(moves(months()),x=>x.amt), late=sum(O.late,x=>x.amt), nd=noData();
    return `<div class="pg fin"><div class="top"><div><h1>כספים</h1><p class="sub">מה נכנס, מי עוד חייב, כמה יצא ומה נשאר.</p></div>
      <div class="rp-m noprint"><div class="h-seg"><button class="${year?'':'on'}" data-fyear="0">חודש</button><button class="${year?'on':''}" data-fyear="1">שנה</button></div><button class="btn s" data-fstep="-1" aria-label="${year?'שנה קודמת':'חודש קודם'}">→</button><b>${lblP()}</b><button class="btn s" data-fstep="1" aria-label="${year?'שנה הבאה':'חודש הבא'}">←</button><button class="btn s" data-fcsv>הורדה לאקסל</button></div></div>
     <div class="facts rp-k fn-ks">${kpi('התקבל מזוגות',sg(mv),lblP(),'in')}${kpi('נשאר לגבות',fmt(late+sum(O.fut,x=>x.amt)),late?'<em class="fn-neg">'+fmt(late)+' באיחור</em>':'אין איחורים','debt')}${kpi('הכנסות מאירועים',fmt(P.rev),(P.n===1?'אירוע אחד':P.n?P.n+' אירועים':'אין אירועים')+(P.cx?' · כולל דמי ביטול':'')+(P.fut?' · כולל צפי':''),'pr')}${kpi(!nd&&P.profit<0?'הפסד':'רווח',nd?'—':sg(P.profit),nd?'צריך להזין הוצאות':P.profit<0?(months().some(m=>m>cur())?'לפי מה שכבר נסגר':'ההוצאות גבוהות מההכנסות'):P.rev>0?pc(P.profit,P.rev)+' מההכנסות':'אחרי כל ההוצאות',nd?'out':'pr',!nd&&P.profit<0?'fn-neg':'')}</div>
     <div class="evtabs noprint" role="tablist">${TABS.map(([k,t])=>`<button role="tab" aria-selected="${tab===k}" class="${tab===k?'on':''}" data-ftab="${k}">${t}${k==='debt'&&O.late.length?`<span class="n">${O.late.length}</span>`:''}</button>`).join('')}</div>
     ${tab==='in'?vIn():tab==='debt'?vDebt():tab==='out'?vOut():tab==='pr'?vPr(P):vOv(P)}
     <p class="hint fn-ft">הסכומים מוצגים כפי שנרשמו, בלי חישוב מע״מ ומס הכנסה. הזוגות ואנשי המכירות לא רואים את העמוד הזה.</p></div>` }

  /* ---------- טפסים ---------- */
  const evLbl=l=>l.names+' · '+dNum(l.date)+' (#'+l.id+')';
  function expForm(id,evId){ const x=id?X().find(z=>z.id===id):null; if(id&&!x) return; const m=M(), linked=x?x.ev:evId, E=closed().filter(l=>diff(l.date)>=-180||l.id===linked), ll=linked&&lead(linked); if(ll&&!E.includes(ll)) E.push(ll);
    if(x&&x.rep){ const A='לתקן בכל החודשים', B='לשנות מ'+mLbl(m)+' והלאה', S='להפסיק מ'+mLbl(m), can=m>mOf(x.date);
      ask('הוצאה קבועה',[{l:'על מה',v:x.n,req:1},{l:'סוג',t:'select',o:CATS,v:x.cat},{l:'סכום לחודש (₪)',t:'number',v:x.amt,req:1,min:1},{l:'מה לעשות',t:'select',o:can?[B,A,S]:[A],v:can?B:A}],a=>{ const y=X().find(z=>z.id===id); if(!y) return; const nw={n:a[0].trim(),cat:a[1],amt:Math.round(a[2])};
        if(a[3]===S) y.to=mAdd(m,-1); else if(a[3]===B){ const o=Object.assign({},y,nw,{id:uid(),date:m+'-01'}); y.to=mAdd(m,-1); X().push(o) } else Object.assign(y,nw); done('✓ ההוצאה עודכנה') },
        {note:'נספרת מ'+mLbl(mOf(x.date))+(x.to?' עד '+mLbl(x.to):' והלאה')+'.',del:()=>{ D.exps=X().filter(z=>z.id!==id); done('ההוצאה נמחקה') },delMsg:1}); return }
    const F=[{l:'על מה',v:x?x.n:'',ph:'למשל: ירקות, תאורה, מלצרים',req:1},{l:'סוג',t:'select',o:CATS,v:x?x.cat:CATS[0]},{l:'סכום (₪)',t:'number',v:x?x.amt:'',req:1,min:1},{l:'תאריך תשלום',t:'date',v:x?x.date:m===cur()||year?dk(T0):m+'-01',req:1},{l:'לאיזה אירוע',t:'select',o:[NOEV].concat(E.map(evLbl)),v:ll?evLbl(ll):NOEV},{l:'מצב',t:'select',o:['שולם','עוד לא שולם'],v:x&&!x.paid?'עוד לא שולם':'שולם'}];
    if(!x) F.push({l:'כל כמה זמן',t:'select',o:[ONCE,MON],v:ONCE});
    ask(x?'עריכת הוצאה':'הוספת הוצאה',F,a=>{ const mm=String(a[4]).match(/\(#(\d+)\)$/), rep=a[6]===MON, o={n:a[0].trim(),cat:a[1],amt:Math.round(a[2]),date:a[3],ev:a[4]!==NOEV&&mm?+mm[1]:0,paid:rep||a[5]==='שולם'?1:0}; if(x){ const y=X().find(z=>z.id===id); if(!y) return; Object.assign(y,o) } else { if(!D.exps) D.exps=[]; if(rep) o.rep=1; D.exps.push(Object.assign({id:uid()},o)) } done('✓ ההוצאה נשמרה') },
      {check:a=>a[6]===MON&&a[4]!==NOEV?[4,'הוצאה קבועה לא שייכת לאירוע אחד']:null,del:x?()=>{ D.exps=X().filter(z=>z.id!==id); done('ההוצאה נמחקה') }:null,delMsg:1}) }
  function done(t){ save(); render(); toast(t) }
  function costForm(){ const c=C(); ask('עלות משוערת לאירוע',[{l:'אוכל ומטבח, לאורח (₪)',t:'number',v:c.food||'',min:0},{l:'בר ואלכוהול, לאורח (₪)',t:'number',v:c.bar||'',min:0},{l:'צוות ומלצרים, לאירוע (₪)',t:'number',v:c.staff||'',min:0}],a=>{ D.costs={food:a[0],bar:a[1],staff:a[2]}; done('✓ נשמר. הרווח חושב מחדש') },{note:'כמה זה עולה לאולם, לא כמה הזוג משלם. ההערכה חלה על כל האירועים, גם על אלה שכבר היו. אפשר להשאיר ריק מה שלא יודעים.'}) }
  function pay(id){ if(id){ const l=lead(id); if(!l) return; if(l.cx){ cxForm(l); return } const b=finBal(l), ln=b.f.L.find(x=>!x.credit&&x.rem>0)||b.f.L[1]; payForm(l,ln.key); if(!(ln.rem>0)&&b.bal>0) $('ak0').value=b.bal; return }
    const O=owedList(), first=byDue(O.late.concat(O.fut).filter(x=>!x.cx)).map(x=>x.l), L=first.concat(closed().filter(l=>!first.includes(l))); if(!L.length){ toast('אין אירועים סגורים'); return }
    ask('רישום תשלום',[{l:'מי שילם',t:'select',o:L.map(evLbl),v:evLbl(L[0])}],a=>{ const m=String(a[0]).match(/\(#(\d+)\)$/); if(m) pay(+m[1]) },{note:'בחרו זוג, ובמסך הבא רושמים את הסכום.'}) }
  function evSheet(id){ const l=lead(id); if(!l) return; const c=evCost(l), i=income(l), p=i-c.sum;
    sheet(`<h3>${esc(l.names)}</h3><p class="lead2">${fdl(l.date)} · ${gN(l).bill} אורחים לחיוב</p><div class="kv">${kv('הכנסה',fmt(i))}${c.est.map(x=>kv(x.cat+' <small>(הערכה: '+x.how+')</small>',sg(-x.amt))).join('')}${kv('רווח מהאירוע',c.any?sg(p)+' · '+pc(p,i):'—','fn-tot')}</div>${c.own.length?'<h3 class="rp-h" style="margin-top:16px">הוצאות שנרשמו</h3>'+c.own.map(x=>expRow(x)).join(''):''}<div class="acts"><button class="btn pri" data-fexpev="${l.id}">הוספת הוצאה לאירוע</button><button class="btn s" data-owedgo="${l.id}">לתשלומי הזוג</button><button class="btn s" data-close>סגירה</button></div>`) }
  /* קובץ לאקסל. תא שמתחיל בסימן של נוסחה מקבל גרש, כדי שאקסל לא יריץ אותו */
  function rows(){ const ms=months(), r=[['תאריך','סוג','שם','פירוט','איך שולם','אסמכתה','נכנס','יצא','מצב']]; moves(ms).forEach(x=>r.push([day(x.on),x.amt<0?'החזר לזוג':'תשלום מזוג',x.l.names,x.what,x.method,x.ref,x.amt>0?x.amt:'',x.amt<0?-x.amt:'','שולם']));
    ms.forEach(m=>{ if(m<=cur()) fixedIn(m).forEach(x=>r.push([m+'-01','הוצאה קבועה',x.n,x.cat,'','','',x.amt,'שולם'])); X().filter(x=>!x.rep&&mOf(x.date)===m).forEach(x=>{ const l=x.ev&&lead(x.ev); r.push([x.date,'הוצאה',x.n,x.cat+(l?', '+l.names:''),'','','',x.amt,x.paid?'שולם':'עוד לא שולם']) }); if(m<=cur()) Object.entries((D.ads||{})[m]||{}).forEach(([k,v])=>{ if(+v) r.push([m+'-01','פרסום',k,'','','','',+v,'שולם']) }) }); return r }
  const cell=v=>{ if(typeof v==='number') return String(v); let s=String(v==null?'':v); if(/^[=+\-@\t\r]/.test(s)) s="'"+s; return '"'+s.replace(/"/g,'""')+'"' };
  const csv=()=>'\ufeff'+rows().map(r=>r.map(cell).join(',')).join('\r\n');
  function dl(){ const a=document.createElement('a'), u=URL.createObjectURL(new Blob([csv()],{type:'text/csv;charset=utf-8'})); a.href=u; a.download='כספים '+lblP()+'.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u),2000) }

  document.addEventListener('click',e=>{ if(!ok()) return; const t=e.target, g=a=>t.closest('['+a+']'); let x;
    if((x=g('data-ftab'))){ tab=x.dataset.ftab; render(); return }
    if((x=g('data-fm'))){ per=x.dataset.fm; year=false; render(); return }
    if((x=g('data-fyear'))){ year=x.dataset.fyear==='1'; render(); return }
    if((x=g('data-fstep'))){ per=mAdd(M(),+x.dataset.fstep*(year?12:1)); render(); return }
    if((x=g('data-fpay'))){ pay(+x.dataset.fpay||0); return }
    if((x=g('data-fexpev'))){ expForm(null,+x.dataset.fexpev); return }
    if((x=g('data-fexp'))){ expForm(x.dataset.fexp||null); return }
    if((x=g('data-fev'))){ evSheet(+x.dataset.fev); return }
    if(g('data-fcost')){ costForm(); return }
    if(g('data-fads')){ repM=M(); repAds(); return }
    if(g('data-fcsv')) dl() });
  return {ok,view:view_,pl,moves,spent,evCost,income,csv,open:(m,t)=>{ if(m) per=m; if(t) tab=t; year=false; go('fin') }};
})();
