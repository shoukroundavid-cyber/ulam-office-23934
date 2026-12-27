/* אחרי האירוע: תודה, איחולים ודירוג. הקובץ משותף למשרד ולאפליקציה של הזוג, ונטען לפני הקוד של הדף.
   המשרד שולח לזוג מראש מתי האירוע נגמר (info.aft), ולכן המסך נפתח לבד גם אם המשרד סגור באותו לילה.
   הדירוג: {s ציון כללי 1-5, a [אוכל, שירות, אולם ואווירה, ליווי] 0-5, w מילים לצוות, i מה אפשר לשפר, ok מותר להראות לאחרים, at זמן}. המאוחר קובע */
window.After=(function(){
  const DAY=864e5, RATE_DAYS=45, ASP=['האוכל','השירות','האולם והאווירה','הליווי עד האירוע'];
  const int=(v,a,b)=>{ v=Math.round(+v); return v>=a&&v<=b?v:0 };
  function norm(r){ if(!r||typeof r!=='object'||!int(r.s,1,5)||!(+r.at>0)) return null; const A=Array.isArray(r.a)?r.a:[], t=x=>typeof x==='string'?x.trim().slice(0,600):''; return {s:int(r.s,1,5),a:ASP.map((_,i)=>int(A[i],1,5)),w:t(r.w),i:t(r.i),ok:r.ok?1:0,at:+r.at} }
  const TXT={ t:'תודה שבחרתם לחגוג אצלנו, ותודה על כל הדרך שעשינו ביחד, מהפגישה הראשונה ועד הריקוד האחרון. היה לנו כבוד להיות חלק מהיום הזה.',
    w:'שיהיה לכם בית מלא באהבה, בשמחה ובהרבה צחוק. מזל טוב!', e:'שתמיד יהיו לכם סיבות טובות לחגוג. מזל טוב!',
    l:['שתמיד יהיה לכם כיף לחזור הביתה','שתמשיכו לרקוד ביחד, גם בעוד חמישים שנה','שתצחקו הרבה, בעיקר מהשטויות של עצמכם','שתהיה לכם בריאות, פרנסה טובה ושקט בלב','שבימים הקשים תמיד תהיה יד להחזיק','שתגשימו כל חלום שחלמתם ביחד','שתרוו נחת, ותעשו הרבה נחת להורים','שתזכו לבנות בית נאמן בישראל'].join('\n'),
    m:['שתמיד תהיו מוקפים באנשים שאוהבים אתכם','שתרקדו הרבה, גם בלי סיבה','שתהיה לכם בריאות, שמחה ושקט בלב','שתגשימו כל חלום','שניפגש רק בשמחות'].join('\n') };
  /* האיחולים: שורה לכל איחול, עד 10. שני הראשונים מופיעים בגדול בסרט, והשאר עולים אחד אחרי השני */
  const wishes=(t,wed)=>String(t||(wed?TXT.l:TXT.m)).split('\n').map(x=>x.trim()).filter(Boolean).slice(0,10);
  const stars=(n,cls)=>'<span class="'+(cls||'')+'" role="img" aria-label="'+n+' מתוך 5 כוכבים"><span aria-hidden="true">'+[1,2,3,4,5].map(i=>'<i class="'+(i<=Math.round(n)?'on':'')+'">★</i>').join('')+'</span></span>';
  return {DAY,RATE_DAYS,ASP,norm,TXT,wishes,stars} })();

/* ================= המשרד ================= */
if(!/companion/.test(location.pathname)) (function(){
  const A=After, wed=l=>l.ev.type==='חתונה', live=l=>!!(l&&l.ev&&l.date&&l.stage==='closed'&&!l.cx), txt=(k,l)=>{ const d=D.after||{}; return d[k]||(k==='w'&&!wed(l)?A.TXT.e:A.TXT[k]) };
  const cl=s=>CoupleSync.clean(String(s||''));
  /* מה שהזוג מקבל. אירוע שבוטל לא מקבל מסך תודה */
  A.info=l=>{ if(!live(l)) return null; const g=gN(l), r=l.ev.rate, o={at:endTs(l),o:l.ev.endOk?1:0,w:wed(l)?1:0,g:g.actual!=null?g.actual:g.final||g.commit,t:cl(txt('t',l)).slice(0,600),b:cl(txt('w',l)).slice(0,300)}; if((D.after||{}).l) o.l=cl(D.after.l).slice(0,700); if(l.ev.thx) o.p=cl(l.ev.thx).slice(0,400); if(r) o.r={s:r.s,a:r.a,w:cl(r.w),i:cl(r.i),ok:r.ok,at:r.at}; return o };
  A.receive=(l,b)=>{ if(!live(l)) return; const r=A.norm(b.r), old=l.ev.rate; if(!r||r.at>1e14||(old&&old.at>=r.at)||!(l.ev.endOk||Date.now()>=endTs(l)-600000)) return; /* לפני סוף האירוע לא מתקבל דירוג */
    l.ev.rate=r; hist(l,(old?'הזוג עדכן את הדירוג: ':'הזוג דירג את האולם: ')+r.s+' מתוך 5'); toast('✓ '+l.names+(old?' עדכנו את הדירוג':' שלחו תודה ודירוג')) };
  const isNew=l=>!!(l.ev&&l.ev.rate&&l.ev.rate.seen!==l.ev.rate.at), read=l=>{ if(isNew(l)){ l.ev.rate.seen=l.ev.rate.at; save() } };
  /* שורה ב"לטיפול היום", עד שקוראים */
  A.today=add=>events().forEach(l=>{ if(live(l)&&isNew(l)){ const s=l.ev.rate.s; add(s<=3?'b':'w',l.names,s<=3?'דירגו '+s+' מתוך 5. כדאי להתקשר אליהם':'שלחו תודה ודירוג: '+s+' מתוך 5',MGR(),dk(T0),'לקריאה',()=>{ read(l); evTab='ov'; go('couple',l.id); const c=document.getElementById('afterCard'); if(c) c.scrollIntoView({block:'center'}) }) } });

  const body=r=>`<div class="afs">${A.stars(r.s,'afst')}<b>${r.s} מתוך 5</b></div>${r.a.some(Boolean)?`<div class="kv">${A.ASP.map((n,i)=>r.a[i]?`<div><span>${n}</span><b>${r.a[i]} מתוך 5</b></div>`:'').join('')}</div>`:''}${r.w?`<div class="note"><small>המילים של הזוג</small>${esc(r.w).replace(/\n/g,'<br>')}</div>`:''}${r.i?`<div class="note"><small>מה אפשר לשפר (רק לעיניים שלכם)</small>${esc(r.i).replace(/\n/g,'<br>')}</div>`:''}${r.w?`<p class="hint" style="margin:10px 0 0">${r.ok?'הזוג אישר להראות את המילים שלו לזוגות אחרים.':'הזוג לא אישר להראות את המילים שלו לאחרים.'}</p>`:''}`;
  const link=()=>(VENUE.coupleUrl||location.href.replace(/[^\/]*$/,'')).replace(/\/+$/,'')+'/couple.html';
  A.card=l=>{ if(!live(l)) return ''; const r=l.ev.rate, end=eventEnded(l); if(!r&&!end&&diff(l.date)>14) return ''; const app=l.app==='prep', late=Date.now()-endTs(l)>A.RATE_DAYS*A.DAY;
    return `<div class="card" id="afterCard"><div class="sec-h" style="margin-top:0"><h2>תודה ודירוג</h2><span class="tag ${r?r.s<=3?'b':'o':end?'n':'w'}">${r?'התקבל דירוג':!end?'נפתח בסוף האירוע':late?'הסתיים בלי דירוג':'פתוח אצל הזוג'}</span></div>
     ${r?body(r):`<p class="lead2" style="margin:0">${!app?'האפליקציה של הזוג לא הופעלה, ולכן הם לא רואים את מסך התודה.':!end?'בסוף האירוע, '+fds(dk(new Date(endTs(l))))+' בשעה '+esc(l.ev.contract.end)+', ייפתח אצל הזוג לבד מסך עם תודה, איחולים ודירוג של האולם.':late?'הזוג עדיין רואה את התודה, אבל הדירוג נסגר אחרי '+A.RATE_DAYS+' ימים.':'הזוג רואה עכשיו תודה, איחולים ודירוג. ברגע שישלחו, הדירוג יופיע כאן.'}</p>`}
     <div class="acts">${isNew(l)?'<button class="btn" data-afterread>קראתי</button>':''}${r&&r.w&&r.ok?'<button class="btn s" data-aftercopy>העתקת המילים</button>':''}${!r&&end&&app&&!late?`<a class="btn" style="text-decoration:none" target="_blank" rel="noopener" href="${waLink(l,'היי '+l.names+', תודה שחגגתם אצלנו! השארנו לכם כמה מילים באפליקציה, ונשמח לשמוע איך היה: '+link())}">תזכורת בוואטסאפ</a>`:''}<button class="btn s" data-aftertext="${l.id}">עריכת התודה</button></div></div>` };

  /* כל הדירוגים של האולם */
  const all=()=>D.leads.filter(l=>l.ev&&l.ev.rate&&live(l)).sort((a,b)=>b.ev.rate.at-a.ev.rate.at), avg=L=>L.length?Math.round(L.reduce((s,x)=>s+x,0)/L.length*10)/10:0, how=n=>n===1?'זוג אחד':n+' זוגות';
  A.bar=()=>{ const L=all(), m=avg(L.map(l=>l.ev.rate.s)); return `<div class="afbar">${L.length?`<button class="btn s" data-afterall><span class="afst" aria-hidden="true"><i class="on">★</i></span> ${m} · ${how(L.length)}</button>`:''}<button class="btn s" data-aftertext>מסך התודה לזוגות</button></div>` };
  const allSheet=()=>{ const L=all(); sheet(`<h3>מה הזוגות אמרו</h3><p class="lead2">ממוצע ${avg(L.map(l=>l.ev.rate.s))} מתוך 5, לפי ${how(L.length)}.</p><div class="kv">${A.ASP.map((n,i)=>{ const v=L.map(l=>l.ev.rate.a[i]).filter(Boolean); return v.length?`<div><span>${n}</span><b>${avg(v)} מתוך 5</b></div>`:'' }).join('')}</div>${L.map(l=>{ const r=l.ev.rate; return `<div class="row" data-couple="${l.id}" role="button" tabindex="0" style="cursor:pointer"><div class="tx"><b>${esc(l.names)}</b><small>${fds(l.date)}${r.w?' · '+esc(r.w.slice(0,120)):''}</small></div>${A.stars(r.s,'afst')}</div>` }).join('')}`) };
  const edit=l=>{ const d=D.after||{}, F=[{l:'התודה, לכל הזוגות',t:'textarea',v:d.t||A.TXT.t,req:1},{l:'האיחול, לכל הזוגות',t:'textarea',v:d.w||A.TXT.w,req:1},{l:'עוד איחולים, שורה לכל איחול',t:'textarea',v:d.l||A.TXT.l,req:1}]; if(l) F.push({l:'מילה אישית, רק ל'+esc(l.names)+' (לא חובה)',t:'textarea',v:l.ev.thx||''});
    ask('מסך התודה',F,a=>{ const s=(v,k,n)=>{ v=v.trim().slice(0,n); return v===A.TXT[k]?'':v }; D.after={t:s(a[0],'t',600),w:s(a[1],'w',300),l:s(a[2],'l',700)}; if(l) l.ev.thx=a[3].trim().slice(0,400); save(); render(); toast('✓ נשמר') },{note:'זה מה שהזוג רואה באפליקציה כשהאירוע נגמר, עם השמות שלהם, שם האולם ודירוג. האיחולים מופיעים גם בסרט הקצר שנפתח לפני כן.',check:a=>a[0].trim().length>600?[0,'עד 600 תווים']:a[1].trim().length>300?[1,'עד 300 תווים']:a[2].trim().length>700||A.wishes(a[2]).length<a[2].split('\n').filter(x=>x.trim()).length?[2,'עד 10 איחולים ועד 700 תווים']:a[3]&&a[3].trim().length>400?[3,'עד 400 תווים']:null}) };
  document.addEventListener('click',e=>{ const c=e.target.closest&&e.target.closest('[data-aftertext],[data-afterread],[data-aftercopy],[data-afterall]'); if(!c) return; if(c.hasAttribute('data-afterall')) return allSheet();
    if(c.hasAttribute('data-aftertext')) return edit(c.dataset.aftertext?lead(+c.dataset.aftertext):null); const l=lead(coupleId); if(!l||!l.ev||!l.ev.rate) return;
    if(c.hasAttribute('data-afterread')){ read(l); render(); return }
    try{ navigator.clipboard.writeText('"'+l.ev.rate.w+'"\n'+l.names).then(()=>toast('✓ הועתק'),()=>toast('ההעתקה לא הצליחה')) }catch(x){ toast('ההעתקה לא הצליחה') } });
  /* הכרטיס מתעדכן כשהאירוע נגמר, גם בלי שינוי בנתונים */
  let last=''; setInterval(()=>{ try{ if(view!=='couple') return; const l=lead(coupleId), k=l&&l.ev?l.id+'|'+eventEnded(l):''; if(last&&k!==last&&k.split('|')[0]===last.split('|')[0]) bgRender(); last=k }catch(x){} },15000);
  const s=document.createElement('style'); s.textContent='.afst{white-space:nowrap}.afst i{font-style:normal;color:#D5CDBF;font-size:1.05rem}.afst i.on{color:#B97F1E}.afs{display:flex;align-items:center;gap:10px;margin-bottom:8px}.afs .afst i{font-size:1.5rem;line-height:1}.afbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}'; document.head.appendChild(s);
})();

/* ================= האפליקציה של הזוג ================= */
else (function(){
  const A=After; let demo=0, dv=null, edit=0, sig='', sent=0;
  const J=k=>{ try{ return JSON.parse(lsGet(k)||'null') }catch(e){ return null } };
  const inf=()=>{ if(demo) return {at:Date.now()-36e5,o:1,w:1,t:A.TXT.t,b:A.TXT.w,demo:1}; const a=(VI()||{}).aft; return LIVE&&a&&+a.at>0?a:null };
  A.open=()=>{ const a=inf(); return !!a&&(!!a.o||Date.now()>=+a.at) };
  /* הדירוג שנשלח: מהטלפון הזה, מהטלפון השני, או מה שהאולם אישר שקיבל. המאוחר קובע */
  const got=()=>{ const a=inf()||{}, r=A.norm(a.r); return r }, cur=()=>{ if(demo) return dv; const m=A.norm(J('rateV')), g=got(); return g&&(!m||g.at>=m.at)?g:m }, recd=()=>{ const c=cur(), g=got(); return !!(c&&g&&g.at>=c.at) };
  const draft=()=>{ const d=(demo?A._dd:J('rateDraft'))||{}; return {s:+d.s||0,a:A.ASP.map((_,i)=>+(d.a||[])[i]||0),w:String(d.w||''),i:String(d.i||''),ok:d.ok?1:0} }, keep=d=>{ if(demo) A._dd=d; else lsSet('rateDraft',JSON.stringify(d)) };
  async function send(){ if(demo||sent||lsGet('rateDirty')!=='1') return; const r=A.norm(J('rateV')); if(!r){ lsSet('rateDirty','0'); return } sent=1; const ok=await sendEvt({evt:'rate',r}); sent=0; if(ok&&(A.norm(J('rateV'))||{}).at===r.at) lsSet('rateDirty','0') }
  setInterval(send,20000);

  const pick=(k,label,n,big)=>`<div class="afr${big?' big':''}" role="radiogroup" aria-label="${label}">${[1,2,3,4,5].map(i=>`<button type="button" role="radio" aria-checked="${i===n}" aria-label="${i} מתוך 5" data-afs="${k}|${i}" class="${i<=n?'on':''}">★</button>`).join('')}</div>`;
  const SAY=['','נשמח להבין מה לא עבד','נשמח להבין מה חסר','תודה על הכנות','איזה כיף לשמוע','ריגשתם אותנו'];
  function form(){ const d=draft(); return `<div class="sec" id="afForm"><div class="card afc"><h2>איך היה לכם?</h2>${pick('s','ציון כללי',d.s,1)}<p class="afsay" id="afSay" aria-live="polite">${SAY[d.s]||'נגיעה בכוכב מספיקה'}</p>
     <div class="afmore${d.s?' on':''}" id="afMore">${A.ASP.map((n,i)=>`<div class="afrow"><span>${n}</span>${pick(i,n,d.a[i])}</div>`).join('')}
      <label class="aff"><span>כמה מילים לצוות</span><textarea id="afW" rows="3" maxlength="600" placeholder="מה תזכרו מהערב?">${esc(d.w)}</textarea></label>
      <label class="aff"><span>מה היה אפשר לעשות טוב יותר?</span><textarea id="afI" rows="2" maxlength="600" placeholder="לא חובה, ורק האולם רואה">${esc(d.i)}</textarea></label>
      <label class="afk"><input type="checkbox" id="afK" ${d.ok?'checked':''}><span>אפשר להראות את המילים שלנו לצוות לזוגות אחרים</span></label></div>
     <button class="sbtn" data-afsend ${d.s?'':'disabled'}>שליחה לאולם</button><p class="vnote" style="margin:10px 0 0">הדירוג נשלח לאולם בלבד, ולא מתפרסם באינטרנט.</p></div></div>` }
  function thanks(r,late){ return `<div class="sec" id="afDone"><div class="card afc"><h2>תודה, ושיהיה רק טוב</h2>${A.stars(r.s,'afst')}${r.w?`<p class="afq">${esc(r.w).replace(/\n/g,'<br>')}</p>`:''}<p class="vnote" style="margin:8px 0 0">${demo?'אצל זוג אמיתי הדירוג נשלח לאולם.':recd()?'התקבל אצל האולם ✓':lsGet('rateDirty')==='1'?'נשמר. יישלח לבד כשיהיה חיבור':'נשלח. ממתינים שהאולם יקלוט'}</p>${late?'':'<button class="sbtn s" data-afedit>שינוי הדירוג</button>'}</div></div>` }
  const still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
  /* זיקוקים: קנבס אחד שמצייר רק כל עוד יש ניצוצות */
  const HUE=['#FFD48A','#FF8F7A','#F7B6C8','#8FA2FF','#FFFFFF'];
  function sky(host){ const cv=document.createElement('canvas'); cv.className='afsky'; cv.setAttribute('aria-hidden','true'); host.appendChild(cv); const g=cv.getContext('2d'), k=Math.min(2,window.devicePixelRatio||1); let P=[], on=0, last=0;
    const fit=()=>{ const w=Math.round(host.clientWidth*k), h=Math.round(host.clientHeight*k); if(cv.width!==w||cv.height!==h){ cv.width=w; cv.height=h } };
    const draw=t=>{ if(!cv.isConnected){ on=0; return } const dt=Math.min(.04,(t-last)/1000||.016); last=t; g.globalCompositeOperation='destination-out'; g.globalAlpha=1; g.fillStyle='rgba(0,0,0,'+Math.min(.5,dt*9)+')'; g.fillRect(0,0,cv.width,cv.height); g.globalCompositeOperation='lighter'; g.lineCap='round';
      P=P.filter(p=>(p.l-=dt)>0); P.forEach(p=>{ const d=Math.pow(.18,dt); p.vx*=d; p.vy=p.vy*d+70*k*dt; const x=p.x, y=p.y; p.x+=p.vx*dt; p.y+=p.vy*dt; g.globalAlpha=Math.min(1,p.l/p.m*1.6)*(p.tw&&Math.random()<.35?.3:1); g.strokeStyle=p.c; g.lineWidth=p.r*k; g.beginPath(); g.moveTo(x,y); g.lineTo(p.x,p.y); g.stroke() });
      if(P.length) requestAnimationFrame(draw); else { on=0; g.clearRect(0,0,cv.width,cv.height) } };
    return {burst(x,y,z){ if(still()) return; fit(); const c=HUE[Math.floor(Math.random()*HUE.length)], n=z?46:84, v=(z||1)*host.clientWidth*1.15*k; for(let i=0;i<n;i++){ const a=i/n*6.283+Math.random()*.1, q=v*(i%3?.72+Math.random()*.28:.35+Math.random()*.2), m=1.1+Math.random()*.9; P.push({x:x*cv.width,y:y*cv.height,vx:Math.cos(a)*q,vy:Math.sin(a)*q,l:m,m,c:i%3?c:'#FFF3D6',r:i%3?2.3:1.5,tw:i%2}) } if(!on){ on=1; last=performance.now(); requestAnimationFrame(draw) } }} }
  function show5(host){ const k=sky(host); [[.3,.25,0],[.72,.18,350],[.5,.36,800],[.2,.45,1300],[.82,.4,1700]].forEach(b=>setTimeout(()=>k.burst(b[0],b[1]),b[2])); setTimeout(()=>{ const c=host.querySelector(':scope>.afsky'); if(c) c.remove() },5200) }

  /* הסרט הקצר: נפתח פעם אחת כשהאירוע נגמר, ואפשר לראות שוב. כל הפרטים אמיתיים, ומה שחסר פשוט לא מופיע */
  const when=()=>{ const vi=VI()||{}; return vi.date&&!demo?pdk(vi.date):EVENT };
  let film=null, played=0;
  function play(){ const a=inf(), app=document.querySelector('.app'); if(!a||film||!app) return; const W=A.wishes(a.l,a.w), big=W.slice(0,2), rest=W.slice(2), roll=5200+rest.length*1500, vi=VI()||{};
    const S=[[4200,'0','s1',`<p class="afk1">${esc(when().toLocaleDateString('he-IL',{weekday:'long',day:'numeric',month:'long'}))}</p><p class="afk2">${esc(VN)}</p>`],
      [5200,a.w?'2':'1','s2',`<p class="afk3">מזל טוב</p><p class="afk4">${String(NAMES).trim().split(/\s+/).map((w,i)=>`<span style="--i:${i}">${esc(w)}</span>`).join(' ')}</p>`]]
      .concat(big.map((w,i)=>[4800,i?'3':'1','s3 w'+i,`${i?'':'<p class="afk3">אנחנו מאחלים לכם</p>'}<p class="afk5">${esc(w)}</p>`]),rest.length?[[roll,'','s4',`<div class="afroll" style="--t:${roll}ms">${rest.map(w=>`<p>${esc(w)}</p>`).join('')}</div>`]]:[],[[0,'0','s5',`<p class="afk7">הסוף של הערב.</p><p class="afk8">${a.w?'ההתחלה שלכם.':'ומתחילים לחכות לבא.'}</p><p class="afk9">באהבה, ${esc(demo||!vi.mgr?'כל הצוות של '+VN:vi.mgr+' וכל הצוות של '+VN)}</p><button class="afgo" data-afskip>למילים שהשארנו לכם</button>`]]);
    const el=document.createElement('div'); el.className='affilm'; el.tabIndex=-1; el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-label','סרט הסיום');
    el.innerHTML=S.map(x=>`<section class="afsc ${x[2]}">${x[1]?`<div class="afph" style="background-image:var(--ph${x[1]})"></div>`:''}<div class="aftx">${x[3]}</div></section>`).join('')+`<div class="afbars" aria-hidden="true">${S.map(x=>`<i style="--t:${x[0]||1}ms"><u></u></i>`).join('')}</div><button class="afskip" data-afskip>דילוג</button>`;
    app.appendChild(el); const sc=[...el.querySelectorAll('.afsc')], br=[...el.querySelectorAll('.afbars i')], fw=sky(el); let i=-1, t=null, end=0, left=0, T=[]; const back=document.activeElement;
    const step=n=>{ if(n>=S.length) return; clearTimeout(t); T.forEach(clearTimeout); T=[]; i=n; sc.forEach((x,k)=>x.classList.toggle('on',k===n)); br.forEach((x,k)=>{ x.className=k<n?'ok':k===n?'on':'' });
      const k=S[n][2]; if(k==='s4') [[.22,.2,1200],[.8,.3,3600],[.3,.16,6400],[.74,.22,9200]].forEach(b=>T.push(setTimeout(()=>fw.burst(b[0],b[1],.7),b[2]))); if(k==='s2') [[.28,.24,500],[.74,.17,950],[.5,.34,1500],[.18,.42,2200],[.84,.36,2700],[.5,.15,3300]].forEach(b=>T.push(setTimeout(()=>fw.burst(b[0],b[1]),b[2]))); if(k==='s5'){ [[.3,.2,900],[.75,.26,1500]].forEach(b=>T.push(setTimeout(()=>fw.burst(b[0],b[1],.8),b[2]))); }
      if(S[n][0]){ end=Date.now()+S[n][0]; t=setTimeout(()=>step(n+1),S[n][0]) } };
    const close=()=>{ if(!film) return; clearTimeout(t); T.forEach(clearTimeout); film=null; document.removeEventListener('keydown',key,true); if(!demo) lsSet('afSeen','1'); el.classList.add('bye'); setTimeout(()=>el.remove(),650); if(back&&back.isConnected&&back.focus) back.focus({preventScroll:true}) };
    const key=e=>{ if(e.key==='Escape'){ e.preventDefault(); close() } else if(e.key==='Tab'){ e.preventDefault(); const L=[...el.querySelectorAll('.afskip,.on .afgo')]; L[(L.indexOf(document.activeElement)+1)%L.length].focus() } else if(e.key==='ArrowLeft') step(i+1); else if(e.key==='ArrowRight') step(Math.max(0,i-1)) };
    /* נגיעה מתקדמת, לחיצה ארוכה עוצרת */
    let dn=0; el.addEventListener('pointerdown',e=>{ if(e.target.closest('button')) return; dn=Date.now(); left=end-dn; clearTimeout(t); el.classList.add('hold') });
    const up=e=>{ if(!dn) return; const s=Date.now()-dn; dn=0; el.classList.remove('hold'); if(e.type==='pointerup'&&s<350){ step(i+1); return } if(S[i][0]){ end=Date.now()+left; t=setTimeout(()=>step(i+1),Math.max(0,left)) } }; el.addEventListener('pointerup',up); el.addEventListener('pointercancel',up); el.addEventListener('contextmenu',e=>e.preventDefault());
    document.addEventListener('keydown',key,true); film={close}; el.focus({preventScroll:true}); step(0) }

  /* מחליף את מסך הבית אחרי האירוע */
  A.view=()=>{ const a=inf(), vi=VI()||{}, r=cur(), late=Date.now()-a.at>A.RATE_DAYS*A.DAY, par=s=>esc(String(s||'')).replace(/\n/g,'<br>');
    if(!played&&!still()&&(demo||lsGet('afSeen')!=='1')){ played=1; setTimeout(play,0) }
    return `<div class="pg afpg"><div class="afh ${a.w?'':'ev'}"><div class="afhi"><span>מזל טוב</span><div class="afn" role="heading" aria-level="1">${esc(NAMES)}</div><small>${fd(when())} · ${esc(VN)}</small>${still()?'':'<button class="afre" data-afplay><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>לצפות בסרט הסיום</button>'}</div></div>
     <div class="afl"><p>${par(a.t)}</p>${a.p?`<p>${par(a.p)}</p>`:''}<p class="afb">${par(a.b)}</p><p class="afz">באהבה,<br><b>${esc(demo||!vi.mgr?VN:vi.mgr+' וכל הצוות של '+VN)}</b></p></div>
     <div class="aft"><h2>ועוד כמה איחולים מאיתנו</h2>${A.wishes(a.l,a.w).map(w=>`<p>${esc(w)}</p>`).join('')}</div>
     ${syncNote()}${newMsgCard()}
     ${r&&!edit?thanks(r,late):late?'':form()}
     <div class="sec"><div class="tools"><button class="tl2" data-go="hall"><span class="ti2"><svg viewBox="0 0 24 24"><path d="M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6"/></svg></span><span class="tx"><b>האולם שלכם</b><small>${esc(hallSub())}</small></span>${CHEV}</button></div></div>
     ${demo?'<div class="demopill" style="margin-top:16px">תצוגה לדוגמה. אצל זוג אמיתי המסך נפתח לבד בסוף האירוע.</div><button class="sbtn s" data-afdemo="0">חזרה להכנות</button>':''}</div>` };
  A.demoBtn=()=>LIVE?'':'<button class="sbtn s" data-afdemo="1" style="margin-top:18px">הדגמה: המסך שנפתח אחרי האירוע</button>';

  const again=()=>{ const y=$('view').scrollTop; render(); $('view').scrollTop=y }, busy=()=>{ const a=document.activeElement; return !!(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)) };
  const show=id=>{ const e=$(id); if(e) e.scrollIntoView({block:'center'}) };
  document.addEventListener('click',e=>{ let b; const q=s=>e.target.closest(s);
    if((b=q('[data-afs]'))){ const [k,n]=b.dataset.afs.split('|'), d=draft(); if(k==='s') d.s=+n; else d.a[+k]=d.a[+k]===+n?0:+n; keep(d); const v=k==='s'?d.s:d.a[+k]; b.parentNode.querySelectorAll('button').forEach((x,i)=>{ x.style.setProperty('--i',i); x.classList.toggle('on',i<v); x.setAttribute('aria-checked',String(i+1===v)) }); if(k==='s'){ $('afSay').textContent=SAY[d.s]; $('afMore').classList.add('on'); document.querySelector('[data-afsend]').disabled=false } return }
    if(q('[data-afskip]')){ if(film) film.close(); return }
    if(q('[data-afplay]')){ play(); return }
    if(q('[data-afsend]')){ const d=draft(); if(!d.s) return; const c=cur(), r=A.norm(Object.assign(d,{at:Math.max(Date.now(),c?c.at+1:0)})); edit=0; if(demo) dv=r; else { lsSet('rateV',JSON.stringify(r)); lsSet('rateDirty','1'); send() } document.activeElement&&document.activeElement.blur(); render(); show('afDone'); if(r.s>=4) show5(document.querySelector('.app')); toast(demo?'כך זה נראה אחרי השליחה':'תודה! הדירוג בדרך לאולם'); return }
    if(q('[data-afedit]')){ const c=cur(); if(c) keep({s:c.s,a:c.a,w:c.w,i:c.i,ok:c.ok}); edit=1; render(); show('afForm'); return }
    if((b=q('[data-afdemo]'))){ demo=+b.dataset.afdemo; if(film) film.close(); played=0; edit=0; dv=null; A._dd=null; window._lt=''; tab='home'; render(); return } });
  document.addEventListener('input',e=>{ const i=e.target.id; if(!/^af[WIK]$/.test(i)) return; const d=draft(); if(i==='afW') d.w=e.target.value; else if(i==='afI') d.i=e.target.value; else d.ok=e.target.checked?1:0; keep(d) });
  /* כל שנייה: נפתח לבד כשהאירוע נגמר, ומתעדכן כשהאולם קיבל או כשהטלפון השני שלח */
  const sg=()=>{ const o=A.open(); return o+'|'+((cur()||{}).at||0)+'|'+recd()+lsGet('rateDirty')+(o?JSON.stringify(inf()):'') }; sig='';
  setInterval(()=>{ if(typeof VI==='undefined') return; const s=sg(); if(s===sig) return; const first=!sig; if(!first&&tab==='home'&&(busy()||$('sheet').classList.contains('on')||film)) return; sig=s; if(!first&&(tab==='home'||tab==='hall')) again() },1000);

  /* הערב נגמר, ולכן המסך עובר לצבעי הלילה: כחול של שעת הדמדומים, אור של שרשראות נורות ואלמוג של פרחים */
  const c=document.createElement('style'); c.textContent=`
html:root[data-k] .app:has(.afpg){background:#10142F!important}html:root[data-k] .app:has(.afpg) header.bar{background:#10142F!important;border-color:transparent!important}html:root[data-k] .app:has(.afpg) header.bar .vn{color:#FFE3B0!important}html:root[data-k] .app:has(.afpg) header.bar .av{background:#262C58!important;color:#FFE3B0!important;border-color:transparent!important}
html:root[data-k] .app:has(.afpg) nav.tabs{background:#171C3E!important;border-color:#2B3263!important}html:root[data-k] .app:has(.afpg) nav.tabs .tb{color:#B9C0E6!important}html:root[data-k] .app:has(.afpg) nav.tabs .tb.on{color:#FFD48A!important}html:root[data-k] .app:has(.afpg) .tind{background:#262C58!important}
html:root[data-k] .afpg{--ink:#F5F3FF!important;--muted:#BCC2E6!important;--paper:#1B2149!important;--line:#333B70!important;--cream:#10142F!important;--accent:#FFD48A!important;--accent-deep:#FFD48A!important;--deep:#FFD48A!important;--gold:#FFD48A!important;color:#F5F3FF;background:#10142F;margin:-6px -22px -24px;padding:0 22px 30px}
html:root[data-k] .afpg h2{color:#fff!important}html:root[data-k] .afpg .sbtn{background:#FFD48A!important;color:#1A1533!important;border:0;font-weight:700}html:root[data-k] .afpg .sbtn.s{background:transparent!important;color:#FFD48A!important;border:1px solid #6A6FA3!important}html:root[data-k] .afpg .vnote{color:var(--muted)}
html:root[data-k] .afpg :is(.tl2,.nmsg){background:#1B2149!important;color:#F5F3FF!important;border-color:#333B70!important}html:root[data-k] .afpg :is(.tl2,.nmsg) :is(b,small){color:inherit!important}html:root[data-k] .afpg .ti2{background:#2B3263!important;color:#FFD48A!important}html:root[data-k] .afpg .ti2 svg{stroke:#FFD48A!important}
.afh{position:relative;overflow:hidden;background:#10142F;margin:0 -22px;min-height:max(440px,62dvh);display:flex;align-items:flex-end}.afh::before{content:"";position:absolute;inset:0 0 3px;background:var(--ph2) 50% 30%/cover;animation:afken 16s ease-out both}.afh.ev::before{background-image:var(--ph1)}.afh::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(16,20,47,.12) 25%,rgba(16,20,47,.72) 68%,#10142F 100%)}
@keyframes afken{from{transform:scale(1.14)}to{transform:none}}
.afhi{position:relative;z-index:1;padding:0 22px 8px;color:#fff;width:100%;box-sizing:border-box}.afhi>span{font:600 1.15rem var(--sans);color:#FFD48A}.afn{font:400 clamp(3rem,15.5vw,4.1rem)/1 'Suez One',serif;margin:2px 0 12px;overflow-wrap:anywhere;text-shadow:0 2px 24px rgba(16,20,47,.55)}.afhi small{display:block;font-size:1rem}
.afre{display:inline-flex;align-items:center;gap:8px;margin-top:16px;border:1px solid rgba(255,255,255,.45);background:rgba(16,20,47,.45);color:#fff;border-radius:999px;padding:11px 18px 11px 20px;font:600 .95rem var(--sans);cursor:pointer}.afre svg{width:18px;height:18px;fill:#FFD48A;transform:scaleX(-1)}
.afl{padding:30px 0 0;font-size:1.14rem;line-height:1.75}.afl p{margin:0 0 18px}.afl .afb{text-wrap:balance;font:400 1.75rem/1.38 'Suez One',serif;color:#FFB3A3}.afl .afz{margin:0;line-height:1.55}.afl .afz b{color:#FFD48A}
.aft{margin-top:40px}.aft h2{margin-bottom:8px}.aft p{margin:0;padding:16px 0;font:400 1.42rem/1.4 'Suez One',serif;color:#FFD48A;text-wrap:balance}.aft p+p{border-top:1px solid #333B70}.aft p:nth-of-type(3n+2){color:#FFB3A3}.aft p:nth-of-type(3n){color:#B9C4FF}
html:root[data-k] .afpg .afc{background:#1B2149!important;border:0;border-radius:28px;padding:28px 20px 24px;text-align:center;box-shadow:none}html:root[data-k] .afpg .afc h2{font-size:1.7rem;font-family:'Suez One',serif!important;font-weight:400!important}
.afr{display:flex;justify-content:center}.afr button{border:0;background:none;cursor:pointer;font-size:1.5rem;line-height:1;width:36px;height:44px;padding:0;color:#59619A;font-family:system-ui,sans-serif!important;transition:color .2s}.afr.big{margin-top:12px}.afr.big button{font-size:3rem;width:56px;height:62px}.afpg .afr button.on,.afpg .afst i.on{color:#FFD48A}.afr.big button.on{text-shadow:0 0 22px rgba(255,190,100,.55);animation:afpop .45s calc(var(--i,0)*55ms) cubic-bezier(.3,1.6,.5,1) both}
@keyframes afpop{from{transform:scale(.55)}to{transform:none}}
.afsay{margin:6px 0 14px;color:var(--muted);font-size:1rem;min-height:1.5em}.afmore{display:none;text-align:right}.afmore.on{display:block}.afrow{display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid var(--line);padding:4px 0}.afrow>span{font-size:.95rem}
.aff{display:block;margin-top:14px}.aff span{display:block;font-size:.92rem;margin-bottom:6px}.aff textarea{width:100%;box-sizing:border-box;border:1px solid #59619A;border-radius:14px;padding:11px 12px;font:500 1rem/1.5 var(--sans);background:#10142F!important;color:#F5F3FF!important;resize:vertical}.aff textarea::placeholder{color:#A4ABD4}
.afk{display:flex;gap:10px;align-items:flex-start;margin:14px 0 6px;font-size:.92rem;line-height:1.45;cursor:pointer}.afk input{width:20px;height:20px;flex:none;margin:1px 0 0;accent-color:#FFD48A}
.afst i{font-style:normal;font-size:2.3rem;color:#59619A}.afq{margin:14px 0 0;font-size:1.15rem;line-height:1.6;overflow-wrap:anywhere}
.afsky{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:45}
.affilm{position:absolute;inset:0;z-index:44;background:#0B0E24;color:#fff;overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:manipulation;animation:fade .6s both}.affilm.bye{opacity:0;transition:opacity .6s;pointer-events:none}
.afsc{position:absolute;inset:0;opacity:0;visibility:hidden;transition:opacity .9s,visibility 0s .9s}.afsc.on{opacity:1;visibility:visible;transition:opacity .9s}.afph{position:absolute;inset:0;background-position:center;background-size:cover}.afsc.on .afph{animation:afzoom 9s linear both}@keyframes afzoom{from{transform:scale(1.02)}to{transform:scale(1.2)}}
.s2 .afph{background-position:50% 40%}.s3.w0 .afph{background-position:14% 50%}.afsc::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(11,14,36,.5),rgba(11,14,36,.05) 30%,rgba(11,14,36,.25) 50%,rgba(11,14,36,.9))}.s2::after{background:linear-gradient(180deg,rgba(11,14,36,.72),rgba(11,14,36,.42) 45%,rgba(11,14,36,.9))}.s4::after{background:linear-gradient(180deg,#0B0E24 6%,transparent 26%,transparent 78%,#0B0E24)}
.aftx{position:absolute;inset:auto 0 0;padding:0 26px calc(76px + env(safe-area-inset-bottom,0px));z-index:1}.aftx p{margin:0}.afsc.on .aftx>p,.afsc.on .afgo{animation:afrise 1s .35s cubic-bezier(.2,.8,.2,1) both}.afsc.on .aftx>p+p{animation-delay:.9s}@keyframes afrise{from{opacity:0;transform:translateY(34px)}to{opacity:1;transform:none}}
.afk1{font:400 2.5rem/1.15 'Suez One',serif}.afk2{font:500 1.2rem var(--sans);margin-top:8px!important;color:#FFE3B0}.afk3{font:600 1.5rem var(--sans);color:#FFD48A}.afk4{font:400 clamp(3.6rem,20vw,5.4rem)/.98 'Suez One',serif;margin-top:6px!important}.afk4 span{display:block;overflow-wrap:anywhere}.afsc.on .aftx>.afk4{animation:none}.afsc.on .afk4 span{animation:afrise 1.1s calc(.7s + var(--i)*.28s) cubic-bezier(.2,.8,.2,1) both}
.afk5{font:400 clamp(2.5rem,12.4vw,3.3rem)/1.16 'Suez One',serif;text-wrap:balance}.afk3+.afk5{margin-top:10px!important}.w1 .afk5{color:#FFE3B0}.afk9{font:500 1.05rem/1.4 var(--sans);margin-top:14px!important;color:#FFE3B0}.afsc.on .aftx>.afk9{animation-delay:1.3s}.afk7{font:500 1.5rem/1.3 var(--sans);color:#FFE3B0}.afk8{font:400 3.3rem/1.05 'Suez One',serif;margin-top:6px!important}
.s4 .aftx{inset:0;padding:0 26px;overflow:hidden}.afroll{position:absolute;left:26px;right:26px;top:100%;text-align:center}.afsc.on .afroll{animation:afroll var(--t) linear both}@keyframes afroll{to{transform:translateY(calc(-100% - 38dvh))}}.afroll p{padding:0 0 52px;font:400 1.95rem/1.32 'Suez One',serif;color:#FFD48A;text-wrap:balance}.afroll p:nth-child(3n+2){color:#FFB3A3}.afroll p:nth-child(3n){color:#B9C4FF}
.afgo{display:block;width:100%;margin-top:26px;border:0;border-radius:999px;background:#FFD48A;color:#1A1533;font:700 1.08rem var(--sans);padding:17px;cursor:pointer}.afsc.on .afgo{animation-delay:1.8s}
.afbars{position:absolute;z-index:46;top:calc(14px + env(safe-area-inset-top,0px));left:16px;right:16px;display:flex;gap:5px}.afbars i{flex:1;height:3px;border-radius:3px;background:rgba(255,255,255,.3);overflow:hidden}.afbars u{display:block;height:100%;background:#fff;transform:scaleX(0);transform-origin:right}.afbars .ok u{transform:none}.afbars .on u{animation:afbar var(--t) linear both}@keyframes afbar{to{transform:none}}
.afskip{position:absolute;z-index:46;top:calc(26px + env(safe-area-inset-top,0px));left:10px;min-height:44px;border:0;background:none;color:#fff;font:600 1rem var(--sans);padding:0 12px;cursor:pointer;text-shadow:0 1px 8px rgba(11,14,36,.8)}.affilm.hold *{animation-play-state:paused!important}.affilm:focus{outline:none}.affilm :focus-visible{outline:2px solid #fff;outline-offset:2px}
@media (prefers-reduced-motion:reduce){.afh::before,.afr.big button.on{animation:none}}`; document.head.appendChild(c);
})();
