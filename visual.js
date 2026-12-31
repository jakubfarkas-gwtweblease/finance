'use strict';
// A single date classification drives ordering, calendar marks and bill styling.
function dueState(o,day0){
 if(o.tx)return o.tx.k==='bill'?'paid':'rolled';
 let n=Core.days(day0,o.due);
 return n<0?'late':n<=7?'soon':'later'
}
function dueDates(d,first,last){
 const {schedule,plus}=Core;
 const done=new Map(d.tx.filter(t=>t.occ).map(t=>[t.occ,t]));
 let rows=[];
 // A window can start before the week or month shown on screen.
 for(const b of d.bills){
  let from=b.mode==='month'?Core.month(first):plus(first,1-b.span);
  for(let o of schedule(b,from,last)){
   if(o.due>=first&&o.due<=last)rows.push({...o,tx:done.get(o.id)})
  }
 }
 return rows.sort((a,b)=>a.due.localeCompare(b.due)||Number(!!a.tx)-Number(!!b.tx))
}
function upcoming(d,chosen,day0){
 const {month,occurrences,plus,end}=Core,lo=month(chosen),hi=end(chosen);
 let entries=occurrences(d,lo,hi,true);
 // Include imminent bills from next month once, even before their window opens.
 if(month(day0)===lo&&plus(day0,7)>hi){
  let next=occurrences(d,plus(hi,1),plus(day0,7)).filter(o=>!o.tx&&o.due<=plus(day0,7));
  entries.push(...next)
 }
 return entries.sort((a,b)=>Number(!!a.tx)-Number(!!b.tx)||a.due.localeCompare(b.due))
}
function dateBadge(o){
 const state=dueState(o,now),n=days(now,o.due);
 if(state==='paid')return 'Zaplatené '+day(o.tx.date);
 if(state==='rolled')return 'V dlhu · '+day(o.tx.date);
 if(state==='late')return 'Po termíne · '+day(o.due,now.slice(0,4)!==o.due.slice(0,4));
 if(state==='soon')return (n===0?'Dnes':n===1?'Zajtra':'O '+n+' '+(n<5?'dni':'dní'))+' · '+day(o.due);
 return o.date>now&&o.date!==o.due?day(o.date)+' – '+day(o.due):'Do '+day(o.due)
}
function progressGlyph(ratio,size=25,markComplete=true){
 let f=Math.max(0,Math.min(1,ratio||0));
 return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3.3"><circle opacity=".23" r="13" cx="16" cy="16"/><circle stroke-linecap="round" r="13" cx="16" cy="16" transform="rotate(-90 16 16)" pathLength="100" stroke-dasharray="${f*100} 100" opacity="${f?1:0}"/>${markComplete&&f===1?'<path d="M10 16l4 4 8-9" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>':''}</svg>`
}
function hero(r,prev,os){
 let pending=os.filter(o=>!o.tx),late=pending.filter(o=>o.due<now).length,paid=os.filter(o=>o.tx?.k==='bill').length;
 let complete=os.length>0&&paid===os.length,near=pending.some(o=>dueState(o,now)==='soon');
 let label=late?late+' po termíne':pending.length?pending.length+' na úhradu':complete?'Zaplatené':os.length?(os.length-paid)+' v dlhu':'Bez platieb';
 let type=late?'late':near?'soon':complete?'paid':'';
 let value=eur(r.income,D),old=eur(prev.income,D);
 let caption=hidden?'Sumy sú skryté':value===null?'Doplniť kurzy pre súčet v €':foreign(r.income)?originals(r.income,true):old?comparison(r.income,prev.income):value?'Príjmy od začiatku mesiaca':'Zatiaľ bez príjmu';
 let dateLabel=month(dt)===month(now)?'Zarobené tento mesiac':'Zarobené za mesiac';
 return `<section class="earnings" data-shade="${D.gradient}">
 <div class="earnHeader"><span>${ic('trend',18)}${dateLabel}</span>
 ${iconBtn('palette','palette','Farba karty','crystal')}
 ${iconBtn('hide',hidden?'hidden':'eye',hidden?'Zobraziť sumy':'Skryť sumy','crystal')}</div>
 ${btn(value===null?'rates':'incomeDetail',headline(r.income)+'<span class="earnCaption">'+caption+ic('right',14)+'</span>','earnSum')}
 <div class="earnFoot">${btn('debts','<span>Zostávajúci dlh</span><b class="fit">'+total(debtMap(D,'owe'))+'</b>')}${btn('bills','<span>Platby</span><b class="fit">'+progressGlyph(paid/os.length,20)+label+'</b>',type)}</div></section>`
}
function billRow(o){
 let state=dueState(o,now),paid=state==='paid',rolled=state==='rolled';
 let glyph=paid?'ok':rolled?'debt':state==='late'?'alert':state==='soon'?'clock':'calendar';
 let left=stamp(glyph)+`<span class="name"><b>${esc(o.b.name)}</b><small>${dateBadge(o)}</small></span><b class="value">${money(o.b.n,o.b.c,true)}</b>`;
 return `<div class="billRow ${state}">${btn('occ:'+o.id,left,'row')}${o.tx?'':iconBtn('payBill:'+o.id,'check','Zaplatiť '+o.b.name,'tick')}</div>`
}
function billFocus(main){
 const state=dueState(main,now);
 return `<div class="focusCard ${state}"><div class="focusRow">
 ${btn('occ:'+main.id,`<span class="when">${ic(state==='late'?'alert':'clock',16)}${dateBadge(main)}</span><b>${esc(main.b.name)}</b><strong>${money(main.b.n,main.b.c)}</strong>`,'focusTitle')}
 ${btn('payBill:'+main.id,ic('check',18)+' Zaplatené','payTap','Zaplatiť '+main.b.name)}
 </div></div>`
}
function weekData(data,date){
 const lo=Core.week(date),hi=Core.plus(lo,6),os=dueDates(data,lo,hi);
 return {lo,hi,open:os.filter(o=>!o.tx),resolved:os.filter(o=>o.tx)}
}
function weekAgenda(monthRows){
 const {lo,hi,open,resolved}=weekData(D,dt);
 let html=head('Platby v týždni','bills','Všetky platby');
 if(!D.bills.length)return html+btn('newBill',stamp('calendar')+'<span><b>Pridať platbu</b><small>Suma, termín a opakovanie</small></span>'+ic('plus',20),'oneAction');
 if(!open.length&&!resolved.length)html+=card('<div class="weekEmpty">'+ic('calendar',19)+'V tomto týždni nie je nič na úhradu.</div>');
 if(open.length){
  html+=billFocus(open[0]);
  if(open.length>1)html+=card(open.slice(1).map(billRow).join(''));
 }
 if(resolved.length){
  const rolled=resolved.filter(o=>o.tx.k==='roll').length;
  const title=!open.length&&!rolled?'Všetko zaplatené':'Vybavené';
  html+=`<details class="weekDone"><summary class="${!open.length&&!rolled?'oneAction allPaid':''}">${ic(rolled?'bill':'ok',19)}<span>${title} (${resolved.length})</span></summary>${card(resolved.map(billRow).join(''))}</details>`
 }
 // Current-week reminders are kept separate from that week's actual deadlines.
 if(lo===week(now)){
  const outside=(month(dt)===month(now)?monthRows:upcoming(D,now,now)).filter(o=>!o.tx&&(o.due<lo||o.due>hi&&o.due<=plus(now,7)));
  for(const [label,rows] of [['Po termíne z minulých týždňov',outside.filter(o=>o.due<lo)],['Budúci týždeň',outside.filter(o=>o.due>hi)]]){
   if(!rows.length)continue;
   const o=rows[0],target=rows.length===1?'occ:'+o.id:o.due<lo?'bills':'week:1';
   html+=btn(target,ic(o.due<lo?'alert':'clock',17)+'<span><b>'+label+(rows.length>1?' ('+rows.length+')':'')+'</b><small>'+esc(o.b.name)+' · '+day(o.due)+'</small></span><b>'+money(o.b.n,o.b.c,true)+'</b>'+ic('right',15),'weekReminder '+dueState(o,now))
  }
 }
 return html
}
function homeView(){
 let r=report(D,month(dt),end(dt)),prev=report(D,shift(dt,-1),plus(month(dt),-1)),os=upcoming(D,dt,now);
 let start=!D.tx.length&&!D.accounts.some(a=>Object.keys(a.open).length)&&!D.bills.length&&!D.debts.length;
 let intro='<div class="initialSetup">'+duo(minor('initial','Zadať zostatky'),minor('import','Obnoviť z CSV'))+'</div>';
 let funds=`<div class="funds">${btn('wallet',`<span>${ic('wallet',18)}Voľné peniaze</span><b class="fit">${total(balance.free)}</b>`)}${btn('tax',`<span>${ic('lock',17)}Na dane</span><b class="fit">${total(balance.lock)}</b>`)}</div>`;
 let cal=calendar()+(activeDate?dayCard()+minor('clearDay',ic('calendar',17)+' Celý týždeň'):weekAgenda(os));
 return hero(r,prev,os)+accountGrid()+fxStrip(r)+invoiceShortcut(true)+(start?intro:'')+cal+(!start?head('Moje peniaze','wallet','Účty')+funds:'')+
 (r.rows.length&&!activeDate?head('Posledné pohyby','journalMonth','Všetky')+txList(dateSort(r.rows).slice(0,3)):'')
}
function bills(){
 let os=upcoming(D,dt,now),open=os.filter(o=>!o.tx),resolved=os.filter(o=>o.tx),sum=pack(open.map(o=>o.b),b=>b.n);
 let paid=resolved.filter(o=>o.tx.k==='bill').length,more=open.some(o=>o.date>end(dt));
 let status=`<div class="planTop"><span><small>Zostáva na úhradu</small><b>${total(sum)}</b></span><span class="planRatio">${progressGlyph(paid/os.length,34)}<small>Uhradené<br><b>${paid} z ${os.length}</b></small></span></div>`;
 let payGroup=(s,title)=>{let list=open.filter(o=>dueState(o,now)===s);return list.length?head(title)+card(list.map(billRow).join('')):''};
 show('Platby',`<div class="section">${iconBtn('billMonth:-1','left','Predošlý mesiac')}<h3>${mn(dt)}</h3>${iconBtn('billMonth:1','right','Nasledujúci mesiac')}</div>`+
 status+(more?info('Zahrnuté sú aj termíny do 7 dní z ďalšieho mesiaca.'):'')+
 payGroup('late','Po termíne')+payGroup('soon','Dnes a do 7 dní')+payGroup('later','Neskôr')+
 primary('newBill','Pridať platbu')+
 (resolved.length?'<details><summary>Vybavené ('+resolved.length+')</summary>'+card(resolved.map(billRow).join(''))+'</details>':'')+
 (D.bills.length?head('Nastavené platby')+card(D.bills.map(b=>row('plan:'+b.id,'calendar',esc(b.name),b.stop?'Ukončené od '+day(plus(b.stop,1),true):billPlan(b),money(b.n,b.c,true))).join('')):''))
}


// The original currency amounts remain authoritative. Charts use one saved rate set.
let chartMode='net', splitMode='out', showRest=false, plotData=null, selectedPoint=-1;
const colors=['#3568f6','#16b6a2','#ff9954','#a284f9','#e65d85','#6a9ecf','#b0bcda'];
const measures={net:'Rozdiel',in:'Príjmy',out:'Výdavky'};
function summary(){
 let [lo,hi]=bounds(),len=days(lo,hi)+1;
 let prevLo=['month','quarter','year'].includes(period)?shift(lo,-({month:1,quarter:3,year:12}[period])):plus(lo,-len);
 let prevHi=plus(lo,-1),r=report(D,lo,hi),prev=report(D,prevLo,prevHi);
 return {r,prev,lo,hi,prevLo,prevHi,through:hi<now?hi:now}
}
const statTitle=(lo,hi)=>period==='month'?mn(lo):period==='year'?lo.slice(0,4):period==='quarter'?(1+Math.floor((+lo.slice(5,7)-1)/3))+'. štvrťrok '+lo.slice(0,4):day(lo,lo.slice(0,4)!==hi.slice(0,4))+' – '+day(hi,true);
function periodPicker(){
 show('Obdobie',card(Object.entries(periods).map(([id,t])=>row('period:'+id,'calendar',id==='custom'?'Vlastný rozsah':t,'',id===period?ic('ok'):'' )).join(''))+minor('currentPeriod','Aktuálny mesiac'))
}
function rateNote(s){
 return eur(s.r.income,D)===null||eur(s.r.expense,D)===null?minor('rates','Doplniť kurzy pre grafy'):foreign(s.r.income)||foreign(s.r.expense)?btn('rates','Prepočet na €'+(D.rateDay?' · '+day(D.rateDay,true):''),'link rateNote'):''
}
function comparisonNote(cur,prev){
 let v=eur(cur,D),p=eur(prev,D);
 if(hidden)return '••••';
 if(v===null||p===null)return 'Chýba kurz pre porovnanie';
 if(!p)return 'Porovnať obdobia';
 if(v===p)return 'Bez zmeny';
 return (v>p?'+':'')+pct(v-p,Math.abs(p))+' oproti '+({month:'minulému mesiacu',year:'minulému roku',week:'minulému týždňu',quarter:'minulému štvrťroku',custom:'predošlému obdobiu'})[period]
}

function statsHero(s){
 let {r,prev}=s;
 const a=eur(r.balance,D),b=eur(prev.balance,D),decline=!hidden&&a!=null&&b&&a<b;
 let statPair=(k,map,icon)=>btn('statRows:'+k,`<span>${ic(icon,17)}${measures[k]}</span><b class="fit">${total(map)}</b>`);
 return `<section class="polar"><div class="nightSky" data-shade="${D.gradient}"><small>Príjmy po výdavkoch</small><strong class="big fit">${total(r.balance)}</strong>
 ${btn('moreStats:compare',comparisonNote(r.balance,prev.balance),decline?'compareChip decline':'compareChip')}</div><div class="polarFoot">${statPair('in',r.income,'in')}${statPair('out',r.expense,'out')}</div></section>`
}
function segments(items,action,value){
 return `<div class="segment">${Object.entries(items).map(([k,t])=>btn(action+':'+k,t,k===value?'selected':'')).join('')}</div>`
}
// Calendar buckets have exact boundaries, including custom ranges and partial months.
function series(d,lo,hi,through,unit,mode){
 const {days,shift,end,plus,flow,eur,lump}=Core;
 let len=days(lo,hi)+1,monthly=['quarter','year'].includes(unit);
 let count=monthly?(unit==='year'?12:3):Math.min(31,len);
 let slots=Array.from({length:count},(_,i)=>{
  let start=monthly?shift(lo,i):plus(lo,Math.ceil(i*len/count));
  let stop=monthly?end(start):plus(lo,Math.ceil((i+1)*len/count)-1);
  return {start,stop,flows:{},active:start<=through}
 });
 let sum={},high=0,low=0,any=false;
 for(let t of d.tx){
  if(t.date<lo||t.date>hi||t.date>through)continue;
  const [income,expense]=flow(t),n=mode==='net'?income-expense:mode==='in'?income:expense;
  if(!n)continue;
  let index=monthly?Number(t.date.slice(5,7))-Number(lo.slice(5,7)):Math.floor(days(lo,t.date)*count/len);
  lump(slots[index].flows,t.c,n);any=true
 }
 for(let s of slots){
  if(!s.active)continue;
  for(let [c,n] of Object.entries(s.flows))lump(sum,c,n);
  let v=eur(mode==='net'?sum:s.flows,d);
  if(v===null)return {missing:true};
  s.value=v;high=Math.max(high,v);low=Math.min(low,v)
 }
 return {slots,high,low,any,monthly}
}
function selectLabel(slot,monthly){
 if(monthly)return mn(slot.start);
 return slot.start===slot.stop?day(slot.start):day(slot.start)+' – '+day(slot.stop)
}
function graph(){
 let {lo,hi,through}=summary();
 let data=series(D,lo,hi,through,period,chartMode);
 plotData=null;selectedPoint=-1;
 if(data.missing)return empty('Na zobrazenie všetkých mien treba kurz.','rates','Doplniť kurzy');
 if(!data.any)return empty(chartMode==='net'?'Za toto obdobie zatiaľ nemáš príjmy ani výdavky.':'Pre tento výber zatiaľ nemáš zápisy.','new:'+(chartMode==='out'?'out':'in'),chartMode==='out'?'Pridať výdavok':'Pridať príjem');
 const {slots,high,low,monthly}=data,N=slots.length,w=320,h=123;
 const curve=chartMode==='net',x=i=>curve?(i+1)*w/N:(i+.5)*w/N,y=v=>10+(high-v)/(high-low||1)*(h-18),zero=y(0);
 let marks='',path='M0 '+zero,labels='';
 const width=Math.min(w/N*.72,24),last=slots.filter(s=>s.active).length-1;
 const moneyTick=v=>hidden?'••••':v===0?'0':(v<0?'−':'')+new Intl.NumberFormat('sk-SK',{notation:'compact',maximumFractionDigits:Math.abs(v)<1000?2:1}).format(Math.abs(v)/100)+' €';
 const grid=[high,0,low].filter((v,i,a)=>a.indexOf(v)===i);
 // Place an intermediate guide inside long positive or negative ranges.
 if(Math.abs(y(high)-zero)>76)grid.push(Math.round(high/2));
 if(Math.abs(y(low)-zero)>76)grid.push(Math.round(low/2));
 const guides=[...new Set(grid)].filter(v=>v!==0||grid.every(k=>!k||Math.abs(y(k)-zero)>15));
 for(let v of new Set(grid))marks+=`<path stroke="currentColor" opacity="${v===0?.34:.22}" stroke-width="1" stroke-dasharray="${v===0?'none':'3 4'}" d="M0 ${y(v)}H320"/>`;
 let points=[];
 for(let [i,s] of slots.entries()){
  if(!s.active)break;
  let cx=x(i),cy=y(s.value);
  if(curve){
   path+=' L'+cx+' '+cy;
   if(i===last||s.value!==(slots[i-1]?.value??0))points.push([cx,cy,i]);
  }else if(s.value){
   marks+=`<rect class="column" x="${cx-width/2}" y="${Math.min(cy,zero)}" width="${width}" height="${Math.max(Math.abs(cy-zero),1)}" rx="${Math.min(width/2,4,Math.abs(cy-zero)/2)}" fill="var(--plot)"/>`
  }
 }
 if(curve){
  marks+=`<defs><linearGradient id="tint" x1="0" x2="0" y1="0" y2="1"><stop stop-color="var(--plot)" stop-opacity=".26"/><stop offset="1" stop-color="var(--plot)" stop-opacity=".015"/></linearGradient></defs>
  <path d="${path} L${x(last)} ${zero} L0 ${zero} Z" fill="url(#tint)"/>
  <path d="${path}" fill="none" stroke="var(--plot)" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.8"/>`;
  for(let [cx,cy,i] of points)marks+=`<circle cx="${cx}" cy="${cy}" r="${i===last?4.7:2.6}" fill="var(--plot)" stroke="var(--card)" stroke-width="1.7"/>`
 }
 let localMonth=month(lo)===month(hi);
 let tickCount=Math.min(N,period==='week'&&localMonth?7:monthly||localMonth?5:4);
 let axes=Array.from({length:tickCount},(_,i)=>Math.round(i*(N-1)/Math.max(tickCount-1,1)));
 for(let i of axes){
  let start=slots[i].start;
  let label=monthly?months[Number(start.slice(5,7))-1].slice(0,3):localMonth?Number(start.slice(8))+'.':day(start);
  labels+=`<span style="left:${x(i)*100/w}%">${label}</span>`
 }
 let scale=guides.map(v=>`<span style="top:${y(v)/h*100}%">${moneyTick(v)}</span>`).join('');
 let unit=monthly?'mesiac':days(lo,hi)>=31?'obdobie':'deň';
 plotData={...data,last,x,y};
 return `<div class="chartBox ${chartMode}"><div class="scale">${scale}</div>
 <div class="plot" role="slider" aria-label="${curve?'Kumulatívny rozdiel':measures[chartMode]}" aria-valuemin="1" aria-valuemax="${last+1}" aria-valuenow="${last+1}" tabindex="0">
 <svg viewBox="0 0 320 ${h}" preserveAspectRatio="none" aria-hidden="true">${marks}<g id="point" visibility="hidden"><line y1="0" y2="123" stroke="var(--plot)" stroke-dasharray="3 3"/><circle r="5" fill="var(--plot)" stroke="var(--card)" stroke-width="2"/></g></svg>
 <div class="ticks">${labels}</div></div></div><div id="pointInfo" class="pointInfo">${btn('pointData', '<span>Ťukni na '+unit+' v grafe</span><b>Hodnoty '+ic('book',16)+'</b>','graphHint')}</div>`
}
function markPoint(index){
 if(!plotData||!$('.plot'))return;
 const {slots,last,monthly,x,y}=plotData;
 let i=Math.min(Math.max(0,index),last),s=slots[i],label=selectLabel(s,monthly);
 if(i===selectedPoint)return;
 selectedPoint=i;
 $('#point').setAttribute('visibility','visible');$('#point').setAttribute('transform','translate('+x(i)+' 0)');
 $('#point circle').setAttribute('cy',y(s.value));$('.plot').setAttribute('aria-valuenow',i+1);$('.plot').setAttribute('aria-valuetext',label+' '+money(s.value));
 $('#pointInfo').innerHTML=btn('pointData','<span>'+label+'</span><b>'+(chartMode==='net'?'Spolu ':'')+money(s.value)+'</b>'+ic('book',17),'selectedPoint')
}
function pointReadout(index=selectedPoint){
 if(!plotData)return;
 let {slots,monthly}=plotData,slot=slots[index];
 if(!slot)return show(chartMode==='net'?'Priebežný rozdiel':measures[chartMode],card(slots.map((s,i)=>s.active?row('viewPoint:'+i,'chart',selectLabel(s,monthly),'',money(s.value)):'').join('')));
 let r=report(D,slot.start,slot.stop),ts=r.rows.filter(t=>chartMode==='net'?flow(t).some(Boolean):flow(t)[chartMode==='in'?0:1]);
 show(selectLabel(slot,monthly),card('<div class="pad">'+(chartMode==='net'?line('Od začiatku obdobia',money(slot.value)):'')+line('Príjmy',total(r.income),'good')+line('Výdavky',total(r.expense),'red')+'</div>')+head('Pohyby')+txList(ts,Infinity))
}
function sourceName(t){
 if(t.k==='pay')return firm(lookup(D.props,t.prop).firm);
 if(t.k==='sale')return 'Predaj · '+esc(t.origin);
 if(t.k==='in')return esc(t.source);
 return esc(t.cat||({fee:'Trading',refund:'Trading',bill:'Platby',tax:'Dane a účtovníctvo'})[t.k]||'Iné')
}
function categories(mode,r){
 let map=new Map(),idx=mode==='in'?0:1;
 for(let t of r.rows){
  if(!flow(t)[idx])continue;
  let name=sourceName(t);if(!map.has(name))map.set(name,[]);
  map.get(name).push(t)
 }
 return [...map.entries()].map(([name,ts])=>{
  const amounts=pack(ts,t=>flow(t)[idx]);return {name,ts,amounts,n:eur(amounts,D)}
 }).sort((a,b)=>Math.abs(b.n)-Math.abs(a.n))
}
function ring(items,label,inside,below){
 let offset=0,sum=items.reduce((s,v)=>s+v.n,0);
 let arcs=items.map((item,i)=>{
  let part=item.n/sum*100,start=offset;offset+=part;
  let gap=items.length>1?Math.min(.78,part*.15):0;
  return `<circle data-a="${item.more?'otherGroups':'category:'+i}" cx="66" cy="66" r="55" pathLength="100" stroke="${item.color||colors[i]}" stroke-width="17" stroke-dasharray="${part-gap} ${100-part+gap}" stroke-dashoffset="${-start-gap/2}" transform="rotate(-90 66 66)"/>`
 }).join('');
 return `<div class="ring"><svg aria-hidden="true" viewBox="0 0 132 132" fill="none">${arcs}</svg><button type="button" aria-label="${esc(label)} · ${inside}" data-a="category:0"><b>${inside}</b><small>${below}</small></button></div>`
}
function groupPanel(s){
 let data=categories(splitMode,s.r);
 if(!data.length)return empty(splitMode==='out'?'Žiadne výdavky v tomto období.':'Žiadne príjmy v tomto období.','new:'+splitMode,splitMode==='in'?'Pridať príjem':'Pridať výdavok');
 let sum=data.reduce((p,v)=>p+(v.n||0),0),valid=data.every(v=>v.n!==null&&v.n>=0)&&sum>0;
 let parts=data.filter(v=>v.n>0);
 if(parts.length>6)parts=[...parts.slice(0,5),{more:true,n:parts.slice(5).reduce((a,b)=>a+b.n,0)}];
 let prefix=splitMode==='in'?'Najväčší zdroj':'Najviac míňaš na';
 let top=valid?`<div class="ringArea">${ring(parts,'Najväčšia kategória',hidden?'••••':pct(data[0].n,sum),'podiel')}<div><small>${prefix}</small><b>${data[0].name}</b><strong>${total(data[0].amounts)}</strong></div></div>`:'';
 let list=data.slice(0,showRest?data.length:4).map((v,i)=>btn('category:'+i,`<span class="dot" style="--d:${colors[Math.min(i,5)]}"></span><span class="groupName">${v.name}</span>${valid&&!hidden?'<small>'+pct(v.n,sum)+'</small>':''}<b>${total(v.amounts,true)}</b>`,'groupLine')).join('');
 return top+list+(data.length>4?btn('reveal',showRest?'Zobraziť menej':'Všetky kategórie ('+data.length+')','link full'):'')
}
function otherGroups(){
 let items=categories(splitMode,summary().r).slice(5).filter(v=>v.n>0);
 show('Ďalšie kategórie',card(items.map((v,i)=>row('category:'+(i+5),'chart',v.name,'',total(v.amounts,true))).join('')))
}
function statRows(mode,index){
 let r=summary().r,idx=mode==='in'?0:1,group=index==null?null:categories(mode,r)[index];
 let ts=group?group.ts:r.rows.filter(t=>flow(t)[idx]||mode==='in'&&t.k==='sale');
 let map=pack(ts,t=>flow(t)[idx]);
 show(group?group.name:measures[mode],card('<div class="pad">'+line('Spolu',total(map))+(foreign(map)?info(originals(map)):'')+'</div>')+head('Pohyby')+txList(ts,Infinity))
}
function statsIntro(s){
 plotData=null;selectedPoint=-1;
 let future=s.lo>now,first=!D.tx.length&&!future;
 let label=future?'Toto obdobie sa ešte nezačalo.':first?'Tvoje prvé grafy':'Zatiaľ bez príjmov a výdavkov';
 let hint=first?'Po pridaní príjmu alebo výdavku tu uvidíš grafy a rozdelenie podľa kategórií.':'V tomto období nemáš pohyby, ktoré sa rátajú do grafu.';
 let choices=first?primary('quick','Pridať pohyb'):minor('currentPeriod','Aktuálny mesiac');
 if(!first&&!future&&s.lo<=now&&s.hi>=now)choices=minor('quick','Pridať pohyb');
 return card(`<div class="blankStats">${stamp('chart')}<h3>${label}</h3>${future?'':info(hint)}${choices}</div>`)
}
function statsView(){
 let s=summary(),{lo,hi,r}=s;
 let hasIn=r.rows.some(t=>flow(t)[0]),hasOut=r.rows.some(t=>flow(t)[1]);
 if(!hasIn&&hasOut)splitMode='out';
 if(!hasOut&&hasIn)splitMode='in';
 return `<div class="statsPage"><div class="timeBar">${iconBtn('step:-1','left','Predošlé obdobie','periodKey')}${btn('periodMenu',statTitle(lo,hi)+ic('down',16),'dateKey')}${iconBtn('step:1','right','Nasledujúce obdobie','periodKey')}</div>${statsHero(s)}${rateNote(s)}
 ${!hasIn&&!hasOut?statsIntro(s):`${head('Vývoj','moreStats:compare','Porovnať')}
 <section id="chartPanel" class="card viz">${segments(measures,'chart',chartMode)}${graph()}</section>
 ${head('Rozdelenie','moreStats:kind','Podľa typu')}
 <section class="card viz" id="splitPanel">${segments({out:'Výdavky',in:'Príjmy'},'split',splitMode)}${groupPanel(s)}</section>`}
 ${head('Podrobnosti')}
 <div class="reportTiles">${[['trade','trend','Trading','green'],['sales','bag','Predaj','violet'],['wealth','wallet','Majetok a dlhy',''],['averages','calendar','Priemery','amber']].map(([key,i,t,c])=>btn('moreStats:'+key,stamp(i,c)+t)).join('')}</div>
 ${btn('methods',ic('alert',16)+' Ako sa počítajú sumy?','link full')}</div>`
}


function barCompare(title,a,b,labels=['Teraz','Predtým'],direction=1){
 const n=eur(a,D),m=eur(b,D),ok=n!=null&&m!=null;
 const min=Math.min(n,m,0),max=Math.max(n,m,0),extent=max-min||1;
 const percent=v=>100*v/extent+'%';
 let strip=(name,map,v,cl)=>line(name,total(map))+(ok?`<div class="bar ${cl}"><i style="width:${percent(Math.abs(v))};margin-left:${percent(Math.min(0,v)-min)}"></i>${min<0&&max>0?'<em style="left:'+percent(-min)+'"></em>':''}</div>`:'');
 let subtitle=ok&&!hidden?(n>m?'+':'')+money(n-m)+(m?' · '+pct(n-m,Math.abs(m)):''):'';
 return card(`<div class="pad"><h3>${title}</h3><span class="delta ${n===m?'':(n-m)*direction>0?'good':'red'}">${subtitle}</span>${strip(labels[0],a,n,'blue')}${strip(labels[1],b,m,'prior')}</div>`)
}
function detailStats(key){
 let s=summary(),{r,lo,hi,prev,through,prevLo,prevHi}=s;
 let rows=r.rows,sales=rows.filter(t=>t.k==='sale'),trades=rows.filter(t=>t.prop),pays=trades.filter(t=>t.k==='pay');
 let sub=info(statTitle(lo,hi)),pad=h=>card('<div class="pad">'+h+'</div>'),bar=(n,cl='green')=>`<div class="bar ${cl}"><i style="width:${Math.max(0,Math.min(100,n*100))}%"></i></div>`;
 if(key==='compare'){
  return show('Porovnanie',sub+info('Predošlé obdobie od '+day(prevLo,true)+' do '+day(prevHi,true))+barCompare('Po výdavkoch',r.balance,prev.balance)+barCompare('Príjmy',r.income,prev.income)+barCompare('Výdavky',r.expense,prev.expense,undefined,-1)+rateNote(s))
 }
 if(key==='sales'){
  let p=pack(sales,t=>t.share),v=pack(sales,t=>t.n);
  return show('Predaj',sub+pad(line('Počet predajov',sales.length)+line('Celá cena',total(pack(sales,t=>t.price)))+line('Môj podiel',total(p))+line('Náklady',total(pack(sales,t=>t.share-t.n)))+line('Čistý zisk',total(v),'good')+(p.EUR?bar(v.EUR/p.EUR):''))+head('Zisk podľa pôvodu')+breakdown(sales,t=>esc(t.origin),t=>t.n)+head('Predané veci','new:sale','Pridať')+txList(sales,Infinity))
 }
 if(key==='trade'){
  let a=pack(pays,t=>t.n),tax=pack(pays,reserve),free=combine([a,1],[tax,-1]),all=eur(a,D),share=eur(tax,D);
  let split=all>0&&share!=null?`<div class="splitBar"><span style="width:${share/all*100}%"></span></div>`:'';
  return show('Trading',sub+pad(line('Prijaté payouty',total(a))+split+line('Na dane'+(all>0&&share!=null&&!hidden?' · '+pct(share,all):''),total(tax),'purple')+line('Voľná časť pri prijatí',total(free),'good')+(trades.some(t=>t.k!=='pay')?line('Po ďalších pohyboch',total(pack(trades,t=>flow(t)[0]-flow(t)[1]))):''))+head('Payouty podľa firmy')+breakdown(pays,t=>firm(lookup(D.props,t.prop).firm),t=>t.n)+head('Pohyby','trading','Účty')+txList(trades,Infinity))
 }
 if(key==='kind'){
  let part=k=>{let ts=rows.filter(t=>t.kind===k);return pad('<h3>'+kindStr(k)+' prehľad</h3>'+line('Príjmy',total(pack(ts,t=>flow(t)[0])),'good')+line('Výdavky',total(pack(ts,t=>flow(t)[1])),'red')+line('Po výdavkoch',total(pack(ts,t=>flow(t)[0]-flow(t)[1]))))};
  return show('Podľa typu',sub+part('priv')+part('biz'))
 }
 if(key==='wealth'){
  let before=plus(lo,-1),names=['Na konci','Na začiatku'];
  let ts=rows.filter(t=>t.k==='repay'&&lookup(D.debts,t.debt).side==='owe');
  return show('Majetok a dlhy',sub+(through<lo?empty('Toto obdobie sa ešte nezačalo.'):barCompare('Čistý majetok',worth(D,through),worth(D,before),names)+barCompare('Dlhujem',debtMap(D,'owe',through),debtMap(D,'owe',before),names,-1)+pad(line('Splátky mojich dlhov',total(pack(ts,t=>t.n)))+line('Dlžia mi na konci',total(debtMap(D,'owed',through))))+duo(minor('wallet','Účty'),minor('debts','Dlhy'))))
 }
 let inc=eur(r.income,D),exp=eur(r.expense,D),net=eur(r.balance,D),n=Math.max(1,days(lo,through)+1);
 return show('Priemery',sub+pad(line('Príjem na deň',inc==null?'—':money(Math.round(inc/n)),'good')+line('Výdavky na deň',exp==null?'—':money(Math.round(exp/n)),'red')+line('Podiel po výdavkoch',inc>0&&net!=null&&!hidden?pct(net,inc):'—')+(inc>0&&net!=null?bar(net/inc):''))+insights()+rateNote(s))
}
function quick(){
 let tiles=[['in','Príjem','in','green'],['out','Výdavok','out','coral'],['sale','Predaj','bag','violet']];
 show('Pridať',payoutAction()+`<div class="quick">${tiles.map(([k,t,i,c])=>btn('new:'+k,stamp(i,c)+t)).join('')}</div>`+card(row('new:move','move','Prevod alebo výmena')+row('newBill','calendar','Naplánovať platbu')+row('newDebt','debt','Pridať dlh')))
}
function manageView(){
 return head('Moje peniaze')+card(
 row('wallet','wallet','Účty a hotovosť','Čistý majetok',total(worth(D)),'green')+
 row('bills','bill','Platby','Termíny a opakovanie')+
 row('debts','debt','Dlhy','Dlhujem aj dlžia mi',total(debtMap(D,'owe')),'amber')+
 row('rates','coins','Meny a kurzy',currentRateDay()?'Kurzy z '+day(currentRateDay(),true):'Aktualizácia na vyžiadanie','','violet'))+
 head('Trading a predaj')+card(row('trading','trend','Trading','Firmy, účty a payouty')+row('tax','lock','Rezerva na dane',D.tax+' % z nových payoutov',total(balance.lock),'violet')+row('sales','bag','Predaj','Moje predané veci','','green'))+
 head('Údaje','settings','Nastavenia')+card(row('history','time','Vrátiť zmenu','História posledných úprav')+row('backup','download','Záloha a obnova','CSV'))
}
function redrawPanel(name){
 let s=summary();
 if(name==='graph')$('#chartPanel').innerHTML=segments(measures,'chart',chartMode)+graph();
 else $('#splitPanel').innerHTML=segments({out:'Výdavky',in:'Príjmy'},'split',splitMode)+groupPanel(s)
}
function hookGraph(){
 function mark(e){
  const area=e.target.closest('.plot');if(!area||!plotData)return;
  let rect=area.getBoundingClientRect();
  markPoint(Math.round((e.clientX-rect.x)/rect.width*plotData.slots.length-(chartMode==='net'?1:.5)))
 }
 document.addEventListener('pointerdown',e=>{let p=e.target.closest('.plot');if(p){p.setPointerCapture?.(e.pointerId);mark(e)}});
 document.addEventListener('pointermove',e=>{if(e.buttons===1&&e.target.closest('.plot'))mark(e)});
 document.addEventListener('keydown',e=>{if(!e.target.matches('.plot')||!plotData)return;
  if(e.key==='Enter'||e.key===' '){e.preventDefault();pointReadout()}
  if(['ArrowRight','ArrowLeft','Home','End'].includes(e.key)){
    e.preventDefault();markPoint(e.key==='Home'?0:e.key==='End'?plotData.last:(selectedPoint<0?plotData.last:selectedPoint)+(e.key==='ArrowRight'?1:-1))
  }
 })
}
if(typeof document!=='undefined')hookGraph();
if(typeof module!=='undefined')module.exports={dueState,dueDates,upcoming,weekData,series};

