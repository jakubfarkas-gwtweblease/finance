'use strict';
// Visual preferences and motion never alter any ledger entry.
const dockItems=[['home','home','Prehľad'],['list','book','Pohyby'],['stats','chart','Štatistiky'],['manage','grid','Správa']];
const motionOff=matchMedia('(prefers-reduced-motion: reduce)');
let closing=null;
function playMotion(node,frames,ms,curve='cubic-bezier(.18,.84,.21,1)'){
 if(!node||!node.animate||motionOff.matches)return;
 return node.animate(frames,{duration:ms,easing:curve})
}
function paintNav(){
 const nav=$('#nav');
 if(!nav.children.length){
  nav.innerHTML='<div class="dockGlass"><i class="navLens" aria-hidden="true"></i>'+
   dockItems.map(([id,glyph,label])=>btn('tab:'+id,ic(glyph,22)+'<span>'+label+'</span>','dockTab',label)).join('')+
   '</div>'+iconBtn('quick','plus','Pridať','fab')
 }
 const index=dockItems.findIndex(x=>x[0]===tab);
 nav.querySelector('.navLens').style.transform='translateX('+index*100+'%)';
 nav.querySelectorAll('.dockTab').forEach((b,i)=>{
  b.classList.toggle('active',i===index);
  if(i===index)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')
 })
}
function slidePage(a,b){
 const direction=dockItems.findIndex(x=>x[0]===a)<dockItems.findIndex(x=>x[0]===b)?1:-1;
 playMotion(el.querySelector('.page'),[{opacity:.44,transform:'translateX('+direction*14+'px)'},{opacity:1,transform:'translateX(0)'}],300)
}
function slideSheet(dir){
 playMotion(inside.querySelector('form'),[{opacity:.45,transform:'translateX('+dir*19+'px)'},{opacity:1,transform:'translateX(0)'}],250)
}
function dismiss(){
 if(closing)return;
 closing=playMotion(modal,[{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(32px)'}],150,'ease-in');
 if(!closing)return closeAll();
 const animation=closing;
 animation.onfinish=()=>{if(animation===closing)closeAll()}
}
function revealIncome(){
 for(const node of el.querySelectorAll('.incomeValue'))playMotion(node,[
  {opacity:.55,transform:'translateY(7px) scaleY(.95)'},
  {opacity:1,transform:'translateY(0) scaleY(1.13)'}],475,'cubic-bezier(.18,.95,.26,1.12)')
}
// Preserve the exact Slovak monetary strings, including the approximation sign.
function headline(map){
 const entries=noZero(map);
 if(!hidden&&eur(map,D)===null&&entries.length>1){
  return '<span class="nativeTotals'+(entries.length>2?' many':'')+'">'+entries.map(([c,n])=>incomeNumber(money(n,c))).join('')+'</span>'
 }
 return incomeNumber(hidden?'••••':total(map))
}
function incomeNumber(value){
 const parts=value.match(/^(≈ )?([\d\s]+)(,\d\d)(\s(?:€|[A-Z]{3}))$/u);
 const body=parts?(parts[1]?'<small>≈</small>':'')+parts[2]+'<span>'+parts[3]+'</span><em>'+parts[4]+'</em>':esc(value);
 return '<strong class="incomeValue fit">'+body+'</strong>'
}
function paletteRow(){
 return btn('palette','<span class="swatchIcon" data-shade="'+D.gradient+'">'+ic('palette',20)+'</span><span class="name"><b>Farba karty</b></span><span class="choice">'+Core.gradients[D.gradient]+ic('right',16)+'</span>','row')
}
function paletteSheet(){
 const map=report(D,month(dt),end(dt)).income;
 const options=Object.entries(Core.gradients).map(([id,label])=>
  `<label><input type="radio" name="gradient" value="${id}" ${id===D.gradient?'checked':''}><span data-shade="${id}">${label}${ic('check',18)}</span></label>`).join('');
 show('Farba karty',
  `<div class="shadePreview" data-shade="${D.gradient}"><span>${ic('trend',18)}${mn(dt)}</span>${headline(map)}</div><div class="shadeOptions">${options}</div>`,
  f=>f.gradient===D.gradient?back():commit('Farba karty zmenená',d=>{d.gradient=f.gradient}),'Použiť farbu',target=>{
   if(target?.name==='gradient'){
    const preview=$('.shadePreview');
    preview.dataset.shade=target.value;
    playMotion(preview,[{transform:'scale(.98)'},{transform:'scale(1)'}],255)
   }
  });
 fit(inside)
}
function accountGrid(){
 const names={'Tatra banka · osobný':'Tatra · osobný','Tatra banka · živnosť':'Tatra · živnosť'};
 const tiles=D.accounts.map(a=>{
  const {total:map,lock}=balance.accounts[a.id];
  const icon=({acc0:'card',acc1:'bank',acc2:'briefcase',acc3:'cash'})[a.id]||'wallet';
  const label=Object.hasOwn(names,a.name)?names[a.name]:a.name;
  const sum=hidden?'••••':noZero(map).length===1?originals(map):total(map);
  const locked=noZero(lock).length>0;
  const contents=`<span class="acctHead"><i>${ic(icon,17)}</i><span>${esc(label)}</span>${locked?ic('lock',13):''}</span><b class="fit">${sum}</b>`;
  return btn('account:'+a.id,contents,'acctTile '+icon+'Tile',a.name+' · '+sum+(locked?' · zahŕňa daňovú rezervu':''))
 }).join('');
 return head('Účty','wallet','Všetky '+ic('right',14))+'<div class="accounts">'+tiles+'</div>'
}

// Only a recorded payout counts. Transfers, refunds and reserve spending never count twice.
function payoutSummary(rows){
 const payouts=rows.filter(t=>t.k==='pay');
 return {payouts,received:pack(payouts,t=>t.n),held:pack(payouts,reserve),available:pack(payouts,t=>t.n-reserve(t))}
}
function fxMark(){
 return '<span class="fxMark" aria-hidden="true">'+ic('trophy',23)+ic('star',10)+ic('star',7)+'</span>'
}
function fxIntro(){
 return '<div class="fxIntro">'+fxMark()+'<b>FX payout</b></div>'
}
function payoutAction(){
 return btn('new:pay',fxMark()+'<span><b>FX payout</b><small>Zapísať prijatú odmenu</small></span>'+ic('right',19),'payoutAction')
}
function fxStrip(r){
 const {payouts,received}=payoutSummary(r.rows);
 if(!payouts.length)return '<div class="fxStrip">'+payoutAction()+'</div>';
 const sum=hidden?'••••':noZero(received).length===1?originals(received):total(received);
 const label=month(dt)===month(now)?'Tento mesiac':months[+dt.slice(5,7)-1];
 return `<div class="fxStrip hasPayout">${btn('fxMonth',fxMark()+'<span><b>FX payout</b><small>'+label+'</small></span><strong class="fit">'+sum+'</strong>','fxOpen')}${iconBtn('new:pay','plus','Pridať FX payout','fxAdd')}</div>`
}
function payoutPortion(income,received,data){
 const currencies=noZero(income);
 if(currencies.length===1){
  const [c,n]=currencies[0];
  return (received[c]||0)/n
 }
 const inc=eur(income,data),paid=eur(received,data);
 return inc&&paid!==null?paid/inc:null
}
function payoutMonth(){
 const r=report(D,month(dt),end(dt));
 const {payouts,received,held,available}=payoutSummary(r.rows);
 const fraction=hidden?null:payoutPortion(r.income,received,D);
 const display=hidden?'••••':noZero(received).length===1?originals(received):total(received);
 const badge=fraction===null?fxMark():'<span class="fxRing">'+progressGlyph(fraction,72,false)+ic('trophy',28)+'</span>';
 const summary=`<div class="fxSummary">${badge}<div><b>${mn(dt)}</b>
 <strong class="fit">${display}</strong><small>${fraction===null?('Počet payoutov · '+payouts.length):pct(fraction,1)+' z príjmov za mesiac'}</small></div></div>`;
 const split=(!hidden&&noZero(received).length>1?line('Prijaté',originals(received)):'')+
  line('Odložené na dane',hidden?'••••':originals(held))+line('Voľná časť',hidden?'••••':originals(available),'good');
 show('FX payout',summary+'<div class="fxSplit">'+card('<div class="pad">'+split+'</div>')+'</div>'+
  info('Rozdelenie pri prijatí, pred prevodmi a čerpaním rezervy.')+
  primary('new:pay','Pridať FX payout')+head('Prijaté payouty')+txList(payouts,Infinity));
 fit(inside)
}
function payoutReceipt(t){
 const held=reserve(t),free=t.n-held;
 const top=`<div class="receipt">${fxMark()}<span>${prop(t.prop)}</span>
 <strong class="fit">${hidden?'':'+'}${money(t.n,t.c)}</strong>
 <small>${acc(t.a)} · ${day(t.date,true)}</small>
 <div class="receiptSplit"><div><span>${ic('lock',15)} Na dane · ${num(t.pct,t.pct%1?2:0)} %</span><b class="fit">${money(held,t.c)}</b></div>
 <div><span>${ic('wallet',16)} Voľná časť</span><b class="fit">${money(free,t.c)}</b></div></div></div>`;
 show('FX payout prijatý',top+primary('close','Hotovo')+
  (free>0?minor('payoutMove:'+t.id,'Previesť alebo zameniť časť'):'')+btn('undo','Vrátiť zápis','link full'));
 fit(inside);
 playMotion($('.receipt .fxMark'),[{transform:'scale(.55) translateY(12px)',opacity:0},{transform:'scale(1) translateY(0)',opacity:1}],690,'cubic-bezier(.23,1.55,.43,1)');
 playMotion($('.receipt strong'),[{opacity:.12,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],540)
}
