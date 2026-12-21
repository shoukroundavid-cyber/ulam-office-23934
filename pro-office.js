/* תוספות תצוגה בלבד: גרפים מחושבים מהנתונים הקיימים, לא משנים אותם */
(function(){
  const COLORS=['var(--deep)','#1F8A93','#7CC4C2','#E08A6D','#A9B8BB','#D4DDDE'];
  const C=2*Math.PI*52;

  function donut(parts,center,label){
    const total=parts.reduce((s,p)=>s+p[1],0)||1; let at=0, arcs='';
    parts.forEach((p,i)=>{
      const len=p[1]/total*C;
      arcs+='<circle r="52" cx="70" cy="70" style="stroke:'+COLORS[i%COLORS.length]+';--len:'+len.toFixed(1)+';--i:'+i+'" stroke-dasharray="'+len.toFixed(1)+' '+C.toFixed(1)+'" stroke-dashoffset="'+(-at).toFixed(1)+'"/>';
      at+=len;
    });
    return '<div class="dn-w"><div class="dn-c"><svg viewBox="0 0 140 140" aria-hidden="true"><circle class="tr" r="52" cx="70" cy="70"/><g transform="rotate(-90 70 70)">'+arcs+'</g></svg><div><b>'+center+'</b><small>'+label+'</small></div></div>'+
      '<ul>'+parts.map((p,i)=>'<li><i style="background:'+COLORS[i%COLORS.length]+'"></i><span>'+esc(p[0])+'</span><b>'+(p[2]||p[1])+'</b></li>').join('')+'</ul></div>';
  }
  const card=(cls,title,sub,body)=>'<div class="card ch '+cls+'"><div class="sec-h"><div><h2>'+title+'</h2><small>'+sub+'</small></div></div>'+body+'</div>';

  function sources(){
    const m={}; D.leads.forEach(l=>{ if(l.src) m[l.src]=(m[l.src]||0)+1 });
    const parts=Object.entries(m).sort((a,b)=>b[1]-a[1]);
    return card('src','מאיפה מגיעים הלידים','כל הלידים במערכת',donut(parts,D.leads.length,'לידים'));
  }

  window.proSources=sources;
  function enhance(){
    const nav=document.querySelector('aside'), gs=document.getElementById('gsw');
    if(gs&&nav&&innerWidth>900&&!nav.contains(gs)) nav.insertBefore(gs,nav.querySelector('.newq'));

    const pg=document.querySelector('.pg.halo');
    if(pg&&!pg.querySelector('.charts')){
      const rev=pg.querySelector('.h-chart'), fun=pg.querySelector('.fun');
      const box=document.createElement('div'); box.className='charts';
      box.insertAdjacentHTML('beforeend','<div class="card ch src"><div class="sec-h"><div><h2>מקורות הלידים</h2><small>הפירוט המלא, לפי חודש ולפי כל התקופה, נמצא בדוחות</small></div></div><div class="acts" style="margin-top:6px"><button class="btn s" data-v="rep">לדוחות</button></div></div>');
      if(rev){ rev.style.marginTop=''; box.prepend(rev) } else box.style.gridTemplateColumns='1fr'
      if(fun) fun.closest('.card').remove();
      pg.querySelector('.cols').before(box);
      /* איזון שני הטורים שנשארו */
      const col=pg.querySelectorAll('.cols>div'); if(col.length===2&&col[0].children.length>1){ const t=col[0].children[1]; t.style.marginTop='12px'; col[1].append(t) }
    }

    /* פס התקדמות לכל אירוע, ברשימות האירועים */
    document.querySelectorAll('#view [data-couple]').forEach(row=>{
      if(!row.matches('.row,.cp')||row.querySelector('.stp')) return;
      const l=D.leads.find(x=>String(x.id)===row.dataset.couple); if(!l||!l.ev) return;
      const n=EV_STAGES.length-1; let s='';
      for(let i=1;i<=n;i++) s+='<i class="'+(i<=l.ev.stage?'on':'')+'"></i>';
      row.insertAdjacentHTML('beforeend','<span class="stp" role="img" aria-label="שלב '+l.ev.stage+' מתוך '+n+': '+esc(EV_STAGES[l.ev.stage])+'" title="'+esc(EV_STAGES[l.ev.stage])+'">'+s+'<small>'+esc(EV_STAGES[l.ev.stage])+'</small></span>');
    });
  }

  const original=render;
  render=function(){ const out=original.apply(this,arguments); enhance(); return out };
  enhance();
})();