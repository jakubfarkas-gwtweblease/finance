'use strict';
// Status belongs to an income entry. It never writes a second money movement.
const invoiceIcons={none:'minus',pending:'clock',done:'ok'};
function invoiceBadge(t){
 const s=Core.invoiceState(t);
 if(!s)return '';
 const label={none:'Netreba faktúru',pending:'Chýba faktúra',done:'Faktúra hotová'}[s];
 return `<small class="invoiceTag ${s}">${ic(invoiceIcons[s],13)}${label}</small>`
}
function invoiceChooser(t,immediate=false){
 if(!Core.has(t))return '';
 const current=Core.invoiceState(t);
 const choices=Object.entries(Core.invoiceLabels).map(([v,label])=>{
  const selected=v===current,content=ic(invoiceIcons[v],16)+label;
  if(immediate)return `<button type="button" class="${v}" data-a="invoice:${t.id}:${v}" aria-pressed="${selected}">${content}</button>`;
  return `<label class="${v}"><input type="radio" name="invoice" value="${v}" ${selected?'checked':''}><span>${content}</span></label>`
 }).join('');
 return `<fieldset class="invoiceField"><legend>Faktúra</legend><div class="invoiceOptions">${choices}</div></fieldset>`
}
function invoiceShortcut(home=false){
 const n=D.tx.filter(t=>Core.invoiceState(t)==='pending').length;
 if(home&&!n)return '';
 return btn('invoices',ic('bill',19)+'<b>'+(home?'Faktúry na vystavenie':'Faktúry')+'</b>'+
  (n?'<span>'+(home?n:'Na vystavenie · '+n)+'</span>':ic('ok',17))+ic('right',17),'invoiceShortcut'+(n?' hasPending':''))
}
function markInvoices(ids,status){
 if(!ids.length)return;
 if(ids.length===1&&Core.invoiceState(lookup(D.tx,ids[0]))===status)return;
 const label=ids.length===1?'Faktúra · '+Core.invoiceLabels[status]:'Zmenený stav faktúr ('+ids.length+')';
 return commit(label,d=>Core.setInvoices(d,ids,status))
}
function invoiceList(){
 show('Faktúry','<div id="invoicePanel"></div>');
 invoiceTab('pending')
}
function invoiceTab(state){
 const labels={pending:'Chýbajú',done:'Hotové',none:'Netreba'};
 const groups={pending:[],done:[],none:[]};
 for(const t of dateSort(D.tx.filter(Core.has)))groups[Core.invoiceState(t)].push(t);
 const tabs=Object.keys(labels).map(k=>`<button type="button" data-a="invoiceTab:${k}" aria-pressed="${state===k}" class="${k}">${labels[k]}<small>${groups[k].length}</small></button>`).join('');
 const rows=groups[state],main=state==='done'?'pending':'done',other=state==='none'?'pending':'none';
 const emptyMsg={pending:'Žiadne faktúry na vystavenie.',done:'Zatiaľ nemáš hotové faktúry.',none:'Žiadne príjmy bez faktúry.'};
 const buttons=`<div class="save invoiceSave">${btn('batch:'+main,'','primary full') +btn('batch:'+other,other==='none'?'Faktúru netreba':'Označiť ako chýbajúce','link full')}</div>`;
 setHtml('#invoicePanel',`<div class="invoiceOptions invoiceTabs">${tabs}</div>`+(rows.length?
  `<div class="finder">${ic('search',18)}<input type="search" id="invoiceQuery" placeholder="Hľadať vo všetkých mesiacoch" aria-label="Hľadať vo všetkých mesiacoch"></div>
  <div class="batchControls"><span id="invoiceCount" aria-live="polite"></span>${btn('checkInvoices','Vybrať všetky','link')}</div>
  <div id="invoiceRows"></div>${buttons}`:card(empty(emptyMsg[state]))));
 inside.scrollTop=0;
 if(!rows.length)return;
 const search=$('#invoiceQuery');
 function drawRows(){
  const q=search.value.trim().toLowerCase(),groups=new Map();
  for(const t of rows){
   const key=mn(t.date),title=txTitle(t),account=acc(t.a),desc=t.k==='pay'?esc(lookup(D.props,t.prop)?.name):t.k==='sale'?esc(t.origin):'';
   if(q&&![key,t.date,day(t.date,true),t.name,t.source,title,t.note,desc,account,kindStr(t.kind)].join(' ').toLowerCase().includes(q))continue;
   if(!groups.has(key))groups.set(key,[]);
   const sub=[day(t.date),desc,account].filter(Boolean).join(' · ');
   groups.get(key).push(`<label class="invoiceLine"><input type="checkbox" name="invoiceId" value="${t.id}"><span class="invoiceCheck">${ic('check',15)}</span><span class="name"><b>${title}</b><small>${sub}</small>${t.note?'<small>'+esc(t.note)+'</small>':''}</span><span class="value">${txAmount(t)}</span></label>`)
  }
  setHtml('#invoiceRows',[...groups].map(([key,items])=>'<h3>'+key+'</h3>'+card(items.join(''))).join('')||empty('Žiadne zodpovedajúce príjmy.'));
  invoiceSelection()
 }
 search.addEventListener('input',drawRows);
 $('#invoiceRows').addEventListener('change',()=>invoiceSelection());
 drawRows()
}
function invoiceSelection(toggleAll=false){
 const boxes=$$('#invoiceRows input'),all=boxes.every(b=>b.checked);
 if(toggleAll)for(const b of boxes)b.checked=!all;
 const count=boxes.filter(b=>b.checked).length,action=$('[data-a="checkInvoices"]');
 action.hidden=!boxes.length;
 action.textContent=count===boxes.length?'Zrušiť výber':'Vybrať všetky';
 $('#invoiceCount').textContent='Vybrané · '+count+' z '+boxes.length;
 const main=$('.invoiceSave .primary');
 main.innerHTML=ic(main.dataset.a==='batch:done'?'check':'clock',18)+(main.dataset.a==='batch:done'?'Označiť ako hotové':'Označiť ako chýbajúce')+(count?' ('+count+')':'');
 for(const b of $$('.invoiceSave button'))b.disabled=!count
}

function weekTarget(date,delta,today){
 if(!delta)return today;
 const candidate=Core.plus(date,7*delta);
 if(!Core.validDay(candidate))return date;
 return Core.week(candidate)===Core.week(today)?today:candidate
}
function moveWeek(delta){
 const prevTop=$('.cal').getBoundingClientRect().top;
 dt=weekTarget(dt,delta,now);expanded=false;activeDate='';
 render();
 const cal=$('.cal'),grid=cal.querySelector('.grid7');
 // Keep the strip in place when the monthly totals change height.
 if(window.scrollY)window.scrollBy(0,cal.getBoundingClientRect().top-Math.max(prevTop,0));
 if(delta&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
  grid.animate?.([{opacity:.55,transform:'translateX('+(delta*22)+'px)'},{opacity:1,transform:'translateX(0)'}],{duration:195,easing:'ease-out'})
}
function swipeDirection(dx,dy){
 return Math.abs(dx)>=38&&Math.abs(dx)>Math.abs(dy)*1.4?-Math.sign(dx):0
}
function bindWeekNavigation(){
 let drag=null,suppress=false;
 function reset(){
  if(drag)drag.grid.style.removeProperty('transform');
  drag=null
 }
 el.addEventListener('pointerdown',e=>{
  suppress=false;reset();
  const cal=e.target.closest('.cal');
  if(!cal||!e.isPrimary||e.button!==0||busy)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,cal,grid:cal.querySelector('.grid7'),horizontal:false}
 });
 el.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.horizontal){
   if(Math.max(Math.abs(dx),Math.abs(dy))<9)return;
   if(Math.abs(dx)<=1.25*Math.abs(dy))return reset();
   drag.horizontal=true;
   drag.cal.setPointerCapture(e.pointerId)
  }
  drag.grid.style.transform='translateX('+Math.max(-24,Math.min(dx*.25,24))+'px)'
 });
 el.addEventListener('pointercancel',reset);
 el.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const direction=swipeDirection(e.clientX-drag.x,e.clientY-drag.y);
  suppress=drag.horizontal||!!direction;
  reset();
  if(direction&&!busy)moveWeek(direction)
 });
 el.addEventListener('click',e=>{
  if(suppress&&e.detail){suppress=false;e.preventDefault();e.stopPropagation()}
 },true)
}
if(typeof module!=='undefined')module.exports={weekTarget,swipeDirection};
