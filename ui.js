'use strict';
const {currencies,activeCurrency,quotes,types,uid,copy,fresh,pad,iso,today,plus,days,month,shift,end,dayOf,week,validDay,lookup,cents,check,flow,lump,pack,combine,eur,reserve,sorted,ledger,schedule,occurrences,countGrowth,growth,debtState,debtMap,worth,report,validate}=Core;
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const el=$('#main'),modal=$('#modal'),inside=$('.wrap'),toast=$('#toast');
let db,D=fresh(),rev=0,historyList=[],busy=false,tab='home',hidden=false,now=today(),dt=now,expanded=false,stack=[],tm;
let sheet=null,saveHandler=null,changeHandler=null,activeDate='',period='month',range=[],statsDate=now,filter='all',query='',kindFilter='',accFilter='',curFilter='',pendingImport=null;
let balance,reg,backupDate='',lastHeader='',lastScroll=0;
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const num=(n,d=2)=>Number(n).toLocaleString('sk-SK',{minimumFractionDigits:d,maximumFractionDigits:d});
const money=(n,c='EUR',short=false)=>hidden?'••••':num(n/100,short&&n%100===0?0:2)+'\u00a0'+(c==='EUR'?'€':c);
const amount=v=>v==null?'':String(v/100).replace('.',',');
const noZero=map=>Object.entries(map).filter(([,n])=>n!==0);
const originals=(map,short=false)=>noZero(map).map(([c,n])=>money(n,c,short)).join(' · ')||money(0,'EUR',short);
const foreign=map=>noZero(map).some(([c])=>c!=='EUR');
function total(map,short=false){
 let n=eur(map,D);if(n==null)return noZero(map).length>2?'Chýba kurz':originals(map,short);
 return (foreign(map)&&!hidden?'≈ ':'')+money(n,'EUR',short)
}
const pct=(x,y)=>y?num(x*100/y,1)+' %':'—';
const months=['Január','Február','Marec','Apríl','Máj','Jún','Júl','August','September','Október','November','December'];
const dows=['Po','Ut','St','Št','Pi','So','Ne'];
const mn=x=>months[+x.slice(5,7)-1]+' '+x.slice(0,4);
const day=(x,y=false)=>x?(+x.slice(8,10))+'. '+(+x.slice(5,7))+'.'+(y?' '+x.slice(0,4):''):'';
const dayName=x=>x===now?'Dnes':x===plus(now,-1)?'Včera':day(x,x.slice(0,4)!==now.slice(0,4));
const deadline=o=>o.date===o.due?day(o.due,true):day(o.date)+' – '+day(o.due,true);
const btn=(a,t,cl='',label='')=>`<button type="button" class="${cl}" data-a="${esc(a)}" ${label?'aria-label="'+esc(label)+'"':''}>${t}</button>`;
const iconBtn=(a,i,label,cl='round')=>btn(a,ic(i),cl,label);
const head=(t,a='',link='')=>`<div class="section"><h2>${t}</h2>${a?btn(a,link,'link'):''}</div>`;
const card=s=>`<div class="card">${s}</div>`;
const info=s=>`<p class="hint">${s}</p>`;
const empty=(msg,a='',link='')=>`<div class="empty">${msg}${a?btn(a,link,'link'):''}</div>`;
const line=(t,s,cl='')=>`<div class="line"><span>${t}</span><b class="${cl}">${s}</b></div>`;
const stamp=(i,cl='')=>`<span class="stamp ${cl}">${ic(i)}</span>`;
const row=(a,i,t,s='',v='',cl='')=>btn(a,stamp(i,cl)+`<span class="name"><b>${t}</b>${s?'<small>'+s+'</small>':''}</span>${v?'<span class="value">'+v+'</span>':''}`,'row');
const duo=(a,b)=>'<div class="duo">'+a+b+'</div>';
const primary=(a,t)=>btn(a,t,'primary full');
const minor=(a,t)=>btn(a,t,'secondary full');
const del=(k,id,label='Odstrániť')=>btn('delete:'+k+':'+id,label,'danger full');
const acc=id=>esc(lookup(D.accounts,id)?.name);
const firm=id=>esc(lookup(D.firms,id)?.name);
const prop=id=>{let p=lookup(D.props,id);return p?firm(p.firm)+' · '+esc(p.name):''};
const kindStr=k=>k==='biz'?'Podnikateľský':'Súkromný';
const dateSort=ts=>sorted(ts).reverse();
const displayType=k=>k==='pay'?'FX payout':k==='fee'?'Starší výdavok':types[k];
const imageKey={in:'in',out:'out',sale:'bag',pay:'trophy',fee:'tag',refund:'in',move:'move',bill:'bill',tax:'lock',roll:'debt',add:'plus',repay:'debt'};
function txTitle(t){
 if(t.k==='in')return esc(t.source);
 if(['fee','refund','pay'].includes(t.k))return displayType(t.k)+' · '+firm(lookup(D.props,t.prop).firm);
 if(t.k==='move')return t.c===t.to?'Prevod':'Výmena '+t.c+' / '+t.to;
 if(t.debt)return types[t.k]+' · '+esc(lookup(D.debts,t.debt).name);
 return esc(t.name||types[t.k])
}
function txAmount(t){
 const [i,e]=flow(t),delta=i-e;
 if(t.k==='move')return money(t.n,t.c,true)+'<small>'+money(t.got,t.to,true)+'</small>';
 let x=delta||t.n;
 return `<span class="${delta>0?'good':delta<0?'red':''}">${hidden?'':delta>0?'+':''}${money(x,t.c,true)}</span>`
}
function txRow(t,showDay=true){
 let sub=[showDay?dayName(t.date):'',t.k==='sale'?esc(t.origin):t.k==='out'?esc(t.cat):'',t.a?acc(t.a):'Bez pohybu na účte'].filter(Boolean).join(' · ');
 return row('detail:'+t.id,imageKey[t.k],txTitle(t),sub,txAmount(t)+invoiceBadge(t),({in:'green',pay:'gold',out:'coral',fee:'coral',sale:'violet',refund:'green',tax:'amber',add:'amber',roll:'amber'})[t.k]||'')
}
function txList(ts,max=80,key=''){
 if(!ts.length)return card(empty('Zatiaľ bez pohybov.'));
 let sortedTs=dateSort(ts);return card(sortedTs.slice(0,max).map(t=>txRow(t)).join('')+(ts.length>max?btn('all:'+key,'Všetky pohyby ('+ts.length+')','link full'):''))
}
function toastMsg(s,undo=false){
 clearTimeout(tm);toast.innerHTML=esc(s)+(undo?btn('undo','Vrátiť','undo'):'');toast.className='on';
 if(modal.open)inside.appendChild(toast);else document.body.appendChild(toast);
 tm=setTimeout(()=>toast.className='',undo?7000:4400)
}
function errorMsg(e){
 let msg=e.message||String(e);
 if(modal.open&&$('.warn')){let w=$('.warn');w.textContent=msg;w.hidden=false;w.scrollIntoView({block:'nearest'})}else toastMsg(msg)
}
function openDB(){
 return new Promise((ok,fail)=>{
 let r=indexedDB.open('finance.sk.private.v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('local');
 r.onerror=()=>fail(r.error);r.onsuccess=()=>{db=r.result;let t=db.transaction('local'),s=t.objectStore('local'),r1=s.get('main'),r2=s.get('undo');
 t.oncomplete=()=>{try{if(r1.result){D=Core.withAppearance(Core.validateStored(r1.result.d));rev=r1.result.rev;backupDate=r1.result.backupDate||''} historyList=r2.result||[];ok()}catch(e){fail(e)}};
 t.onabort=()=>fail(t.error)}
 })
}
function persist(d,h){
 return new Promise((ok,fail)=>{
 let t=db.transaction('local','readwrite'),s=t.objectStore('local'),r=s.get('main'),conflict=false;
 r.onsuccess=()=>{if((r.result?.rev||0)!==rev){conflict=true;t.abort();return}
 s.put({d,rev:rev+1,backupDate},'main');s.put(h,'undo')};
 t.oncomplete=()=>{rev++;ok()};t.onabort=()=>fail(Error(conflict?'Zmeny v inom okne. Znovu otvor Finance.':'Zápis zlyhal. Skontroluj voľné miesto v telefóne.'))
 })
}
async function commit(label,fn,opts={}){
 if(busy)return;
 busy=true;
 try{
  let next=copy(D);fn(next);
  if(opts.undo||opts.restore)Core.validateStored(next);else validate(next,today(),D);
  let hist=opts.undo?historyList.slice(1):[{label,date:Date.now(),d:D},...historyList].slice(0,15);
  await persist(next,hist);D=next;historyList=hist;
  if(opts.reset)resetUI();
  closeAll();render();if(opts.after)opts.after();
  if(!opts.silent)toastMsg(label,!opts.undo)
 }catch(e){errorMsg(e)}finally{busy=false}
}
function undo(){let h=historyList[0];if(h)return commit('Zmena vrátená',d=>Object.assign(d,Core.withAppearance(h.d)),{undo:true,reset:true})}
function resetUI(){chartMode='net';splitMode='out';showRest=false;tab='home';dt=statsDate=now;expanded=false;filter='all';accFilter=curFilter=query=kindFilter=activeDate='';period='month';window.scrollTo(0,0)}
function closeAll(){closing?.cancel();closing=null;quickDate='';if(inside.contains(toast))document.body.appendChild(toast);toast.className='';if(modal.open)modal.close();document.body.classList.remove('locked');stack=[];sheet=saveHandler=changeHandler=null;inside.innerHTML=''}
function back(){
 if(!stack.length)return dismiss();
 let last=stack.pop();if(inside.contains(toast))document.body.appendChild(toast);toast.className='';inside.replaceChildren(...last.nodes);sheet=last.draw;saveHandler=last.save;changeHandler=last.change;inside.scrollTop=last.scroll;slideSheet(-1);
}
function show(title,html,save=null,submit='Uložiť',change=null){
 if(inside.contains(toast))document.body.appendChild(toast);toast.className='';
 if(closing){closing.cancel();closing=null}
 if(sheet)stack.push({draw:sheet,save:saveHandler,change:changeHandler,nodes:[...inside.childNodes],scroll:inside.scrollTop});
 function draw(){
  saveHandler=save;changeHandler=change;sheet=draw;
  inside.innerHTML=`<div class="sheetHead">${stack.length?iconBtn('back','left','Späť','flat'): '<span></span>'}<h2 id="modalName">${title}</h2>${iconBtn('close','close','Zavrieť','flat')}</div><form autocomplete="off"><div class="body">${html}<p class="warn" hidden></p></div>${save?'<div class="save"><button class="primary full" type="submit">'+submit+'</button></div>':''}</form>`;
  if(!modal.open){document.body.classList.add('locked');modal.showModal()}else slideSheet(1)
  inside.scrollTop=0;
  if(change)change(null);
 }
 draw()
}
function confirmBox(title,detail,cb,label='Potvrdiť'){show(title,info(detail),cb,label)}
modal.addEventListener('cancel',e=>{e.preventDefault();back()});
modal.addEventListener('click',e=>{if(e.target===modal)dismiss()});
inside.addEventListener('submit',async e=>{e.preventDefault();if(!saveHandler)return;try{await saveHandler(Object.fromEntries(new FormData(e.target)))}catch(e){errorMsg(e)}});
inside.addEventListener('input',e=>{if($('.warn'))$('.warn').hidden=true;if(changeHandler)changeHandler(e.target)});
const media=matchMedia('(prefers-color-scheme: dark)');
function theme(){document.documentElement.dataset.mode=D.theme==='system'?media.matches?'dark':'light':D.theme;$('meta[name=theme-color]').content=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()}
media.addEventListener('change',theme);
function render(){
 balance=ledger(D);theme();
 paintNav();
 const before=el.querySelector('.earnSum')?.textContent;
 let title=({home:'Finance',list:'Pohyby',stats:'Štatistiky',manage:'Správa'})[tab];
 el.dataset.tab=tab;el.innerHTML=`<header><h1>${tab==='home'?'<img src="./apple-touch-icon.png" width="31" height="31" alt="">':''}${title}</h1>${['home','list'].includes(tab)?btn('month',mn(dt)+ic('down',15),'month'):tab==='stats'?btn('periodMenu', periods[period]+ic('down',15),'month'):''}${iconBtn('settings','settings','Nastavenia')}</header><div class="page">${({home:homeView,list:listView,stats:statsView,manage:manageView})[tab]()}</div>`;
 fit();
 if(tab==='home'&&before!==el.querySelector('.earnSum').textContent)revealIncome()
}
function fit(root=document){
 const nodes=[...root.querySelectorAll('.fit')];
 for(const n of nodes)n.style.fontSize=n.style.whiteSpace='';
 for(const n of nodes){
  if(!n.clientWidth||n.scrollWidth<=n.clientWidth+1)continue;
  let size=parseFloat(getComputedStyle(n).fontSize);
  size=Math.max(13,Math.floor(size*n.clientWidth/n.scrollWidth));
  n.style.fontSize=size+'px';
  while(n.scrollWidth>n.clientWidth+1&&size>13)n.style.fontSize=--size+'px';
  if(n.scrollWidth>n.clientWidth+1)n.style.whiteSpace='normal'
 }
}
let layoutWidth=innerWidth;
window.addEventListener('resize',()=>{if(layoutWidth!==innerWidth){layoutWidth=innerWidth;fit()}});
document.fonts?.addEventListener('loadingdone',()=>fit());
function go(k){let was=tab;closeAll();tab=k;window.scrollTo(0,0);render();if(was!==k)slidePage(was,k)}
function comparison(map,last){
 let a=eur(map,D),b=eur(last,D);
 if(a==null||b==null)return 'Chýba kurz meny';
 if(!b)return a?'Bez príjmu minulý mesiac':'Bez zmeny oproti minulému mesiacu';
 return (a>b?'+':'')+pct(a-b,Math.abs(b))+' oproti minulému mesiacu'
}

function calendar(){
 let first=expanded?week(month(dt)):week(dt),last=expanded?plus(week(end(dt)),6):plus(first,6);
 let meta={};for(let t of D.tx){if(t.date<first||t.date>last)continue;let m=meta[t.date]??={};let [i,e]=flow(t);if(i>0||e<0)m.i=true;if(e>0||i<0)m.e=true}
 for(let o of dueDates(D,first,last))if(!o.tx)(meta[o.due]??={}).b=dueState(o,now);
 let html='';
 for(let d=first;d<=last;d=plus(d,1)){
  const m=meta[d]||{};
  const weekdays=expanded?'':'<span class="weekday">'+dows[days(first,d)]+'</span>';
  const marks=(m.i?'<i></i>':'')+(m.e?'<i class="exp"></i>':'')+(m.b?'<i class="due '+m.b+'"></i>':'');
  const label=day(d,true)+(d===now?', dnes':'')+(m.b?', nezaplatená platba':'');
  html+=btn('day:'+d,weekdays+'<b>'+Number(d.slice(8))+'</b><span class="marks">'+marks+'</span>',(d===dt?'sel ':'')+(expanded&&month(d)!==month(dt)?'dim ':'')+(d===now?'current':''),label)
 }
 const compactDate=d=>Number(d.slice(8))+'. '+shortMonths[Number(d.slice(5,7))-1];
 const label=expanded?mn(dt):(month(first)===month(last)?Number(first.slice(8))+'.':compactDate(first))+' – '+compactDate(last);
 const toggle=btn('expand',label+ic(expanded?'up':'down',15),'dateRange',label+(expanded?', zobraziť týždeň':', zobraziť mesiac'));
 return `<section class="cal${expanded?' expanded':''}" aria-label="Kalendár"><div class="weekBar">
 ${iconBtn('week:-1','left','Predošlý týždeň','weekArrow')}${toggle}${iconBtn('week:1','right','Nasledujúci týždeň','weekArrow')}
 ${btn('weekToday','Dnes','weekToday')}</div>
 <div class="grid7">${expanded?dows.map(n=>'<span>'+n+'</span>').join(''):''}${html}</div></section>`
}

function dayCard(){
 const r=report(D,dt,dt),os=dueDates(D,dt,dt);
 const open=os.filter(o=>!o.tx),done=os.filter(o=>o.tx);
 const summary=r.rows.length?'<div class="pad">'+line('Príjmy',total(r.income),'good')+line('Výdavky',total(r.expense),'red')+'</div>':'';
 const other=done.map(billRow).join('')+dateSort(r.rows.filter(t=>!os.some(o=>o.tx?.id===t.id))).map(t=>txRow(t,false)).join('');
 return head(dayName(dt),dt<=now?'quickDay':'',ic('plus',18)+' Pohyb')+
  dueList(open)+
  (summary||other?card(summary+other):open.length?'':card(empty('Žiadne pohyby ani splatnosti v tento deň.')))
}

function monthPicker(){
 let year=+dt.slice(0,4);
 show('Vybrať mesiac',`<div class="section">${iconBtn('year:-1','left','Predošlý rok')}<h2 id="year">${year}</h2>${iconBtn('year:1','right','Ďalší rok')}</div><div class="monthGrid">${months.map((m,i)=>btn('pickMonth:'+pad(i+1),m,dt.slice(5,7)===pad(i+1)?'primary':'secondary')).join('')}</div>${minor('today','Dnes')}`)
}
function movements(){
 let groups={},text=query.toLowerCase();
 for(let t of dateSort(D.tx)){
  if((filter!=='any'&&(t.date<month(dt)||t.date>end(dt)))||kindFilter&&t.kind!==kindFilter||accFilter&&![t.a,t.b].includes(accFilter)||curFilter&&![t.c,t.to].includes(curFilter))continue;
  if(filter==='inc'&&flow(t)[0]===0&&t.k!=='sale'||filter==='exp'&&!flow(t)[1]||filter==='trading'&&!t.prop||filter==='loans'&&!t.debt||!['all','any','inc','exp','trading','loans'].includes(filter)&&t.k!==filter)continue;
  if(text&&![txTitle(t),t.note,t.cat,t.source,t.origin,displayType(t.k),acc(t.a),prop(t.prop),lookup(D.debts,t.debt)?.person].join(' ').toLowerCase().includes(text))continue;
  (groups[t.date]??=[]).push(t)
 }
 return Object.entries(groups).map(([date,ts])=>head(dayName(date))+card(ts.map(t=>txRow(t,false)).join(''))).join('')||card(empty('Žiadne zodpovedajúce pohyby.','quick','Pridať pohyb'))
}
function listView(){
 return `<div class="finder">${ic('search')}<input type="search" id="search" placeholder="Hľadať pohyb" value="${esc(query)}" aria-label="Hľadať pohyb">${iconBtn('filters','settings','Filtre','flat '+(accFilter||kindFilter||curFilter?'selected':''))}</div>${invoiceShortcut()}<div class="chips">${Object.entries({all:'Mesiac',inc:'Príjmy',exp:'Výdavky',sale:'Predaj',trading:'Trading',move:'Prevody',loans:'Dlhy',any:'Celá história'}).map(([id,t])=>btn('filter:'+id,t,filter===id?'sel':'')).join('')}</div><div id="results">${movements()}</div>`
}
const periods={week:'Týždeň',month:'Mesiac',quarter:'Štvrťrok',year:'Rok',custom:'Vlastné'};
function bounds(){
 if(period==='custom')return range;
 if(period==='week')return [week(statsDate),plus(week(statsDate),6)];
 if(period==='year')return [statsDate.slice(0,4)+'-01-01',statsDate.slice(0,4)+'-12-31'];
 if(period==='quarter'){let start=shift(statsDate,-((+statsDate.slice(5,7)-1)%3));return [start,end(shift(start,2))]}
 return [month(statsDate),end(statsDate)]
}
function statMove(n){
 if(period==='custom'){let len=days(...range)+1;range=range.map(d=>plus(d,len*n))}
 else statsDate=period==='week'?plus(statsDate,n*7):shift(statsDate,n*({year:12,quarter:3,month:1}[period]))
}
function breakdown(rows,group,value){
 let map=new Map();
 for(let t of rows){let v=value(t);if(!v)continue;let key=group(t);if(!map.has(key))map.set(key,{});lump(map.get(key),t.c,v)}
 if(!map.size)return card(empty('Zatiaľ bez údajov za toto obdobie.'));
 let sum=eur(pack(rows,value),D),colors=['blue','green','violet','amber','coral'];
 return card('<div class="pad">'+Array.from(map).sort((a,b)=>eur(b[1],D)-eur(a[1],D)).map(([k,v],i)=>{
  let w=eur(v,D),ok=w!==null&&sum>0;
  return line(k,total(v)+(ok&&!hidden?'<small>'+pct(w,sum)+'</small>':''))+(ok?`<div class="bar ${colors[i%5]}"><i style="width:${Math.max(0,Math.min(100,w/sum*100))}%"></i></div>`:'')+(foreign(v)?info(originals(v)):'')
 }).join('')+'</div>')
}
function insights(){
 let results=new Map();
 for(let t of D.tx){
   let [i,e]=flow(t);if(!i&&!e)continue;
   let key=month(t.date);if(!results.has(key))results.set(key,{});
   lump(results.get(key),t.c,i-e)
 }
 if(!results.size)return '';
 let ranking=Array.from(results,([date,map])=>({date,map,e:eur(map,D)})).sort((a,b)=>b.e-a.e);
 let best=ranking[0], free=eur(balance.free,D),prev=shift(now,-3),exp=eur(report(D,prev,plus(month(now),-1)).expense,D);
 let enough=[0,1,2].every(i=>D.tx.some(t=>month(t.date)===shift(prev,i)&&flow(t)[1]>0));
 let items=ranking.every(x=>x.e!=null)?line('Najlepší mesiac po výdavkoch',total(best.map)+'<small>'+mn(best.date)+'</small>'):line('Najlepší mesiac','Chýbajú kurzy');
 if(enough&&exp>0&&free!=null)items+=line('Krytie výdavkov v mesiacoch',hidden?'••••':num(free*3/exp,1))+info('Voľné peniaze delené priemernými výdavkami za tri ukončené mesiace. Splátky dlhov sú oddelené.');
 return head('Celá história')+card('<div class="pad">'+items+'</div>')
}

const field=(key,label,v='',attr='',placeholder='')=>`<label class="field"><span>${label}</span><input name="${key}" value="${esc(v)}" placeholder="${esc(placeholder)}" maxlength="160" ${attr}></label>`;
const numField=(k,t,v,req=true)=>field(k,t,amount(v),'inputmode="decimal" '+(req?'required':''),'0,00');
const daysField=(k,t,v)=>field(k,t,v,'inputmode="numeric" pattern="[0-9]+" required');
const dateField=(k,t,v,future=false)=>field(k,t,v,'type="date" required min="1900-01-01" max="'+(future?'2199-12-31':now)+'"');
function opts(list,val){return list.map(x=>{let [k,t]=Array.isArray(x)?x:[x,x];return `<option value="${esc(k)}" ${val===k?'selected':''}>${esc(t)}</option>`}).join('')}
function select(k,t,list,v){return `<label class="field"><span>${t}</span><select name="${k}">${opts(list,v)}</select>${ic('down',16)}</label>`}
const accList=()=>D.accounts.map(a=>[a.id,a.name]);
const account=(v,k='a',t='Účet')=>select(k,t,accList(),v);
function curr(v='EUR',k='c',t='Mena'){
 if(activeCurrency(v))return select(k,t,currencies,v);
 // Do not silently relabel an old balance as EUR.
 return `<label class="field"><span>${t} · pôvodne ${esc(v)}</span><select name="${k}" required><option disabled selected value="">Vyber menu</option>${opts(currencies)}</select>${ic('down',16)}</label>`
}
const archivedCurrencyNote=()=>info('Táto mena je už len v histórii. Pre nové zápisy vyber jednu z dostupných mien.');
const kind=k=>select('kind','Typ',[['priv','Súkromný'],['biz','Podnikateľský']],k);
const note=v=>field('note','Poznámka',v,'','Voliteľné');
const val=k=>inside.querySelector('[name="'+k+'"]')?.value??'';
const rawNum=s=>Number(s.replace(/\s/g,'').replace(',','.'));
const asCents=s=>Number.isFinite(rawNum(s))?Math.round(rawNum(s)*100):0;
const setHtml=(sel,s)=>{if($(sel))$(sel).innerHTML=s};
const toggle=(sel,on)=>{let o=$(sel);if(!o)return;o.hidden=!on;o.querySelectorAll('input,select').forEach(n=>n.disabled=!on)};
function avail(a,c){return 'Voľné na účte · '+money(balance.accounts[a]?.free[c]||0,c)}
const liveDiv='<div id="calc" class="calc"></div>';
function costRow(z={}){
 return `<div class="cost">${field('costName','Za čo',z.name,'required','Doprava')}${numField('cost','Suma',z.n)}${iconBtn('removeCost','minus','Odstrániť náklad','flat')}</div>`
}
const ruleName=k=>({in:'Nový príjem',pay:'Prijatý FX payout',out:'Nový výdavok',sale:'Predaj veci',move:'Prevod alebo výmena',fee:'Starší výdavok',refund:'Refundácia',tax:'Čerpanie rezervy'})[k]||types[k];
function chooseLabel(list,v,k,label,title){
 return select(k,label,[...new Set([...list,...(v?[v]:[])])].concat([['__custom__','+ '+title]]),v)+`<div id="customBox" hidden>${field('custom',title,'','required')}</div>`
}
let quickDate='';
function txForm(k,old=null,propId='',acct='',currency='',parent=''){ 
 let src=lookup(D.tx,old?.payout||parent);
 let t=old||{},tr=['fee','refund','pay'].includes(k),sale=k==='sale',move=k==='move',tax=k==='tax';
 const props=tr?D.props.filter(x=>activeCurrency(x.c)||x.id===t.prop):[];
 let p=lookup(props,t.prop||propId)||props[0],last=D.tx.slice().reverse().find(x=>x.k===k&&activeCurrency(x.c));
 if(tr&&propId&&!lookup(props,propId))return show('Mena účtu',archivedCurrencyNote()+minor('prop:'+propId,'Upraviť účet'));
 if(old&&(!activeCurrency(t.c)||move&&!activeCurrency(t.to)))return show('Pôvodný pohyb',archivedCurrencyNote());
 if(currency&&!activeCurrency(currency))return show('Mena pohybu',archivedCurrencyNote());
 if(tr&&!p)return show('Tradingový účet',(k==='pay'?fxIntro():'')+info('Najskôr priraď účet k prop firme. Potom ho budeš pri každom ďalšom zápise len vyberať.')+primary('prop::'+k,'Pridať tradingový účet')+minor('firm','Pridať firmu'));
 let a=t.a||acct||last?.a||(sale&&lookup(D.accounts,'acc3')?'acc3':D.accounts[0].id),c=t.c||currency||(tr?p.c:sale?'EUR':last?.c||'EUR');
 let pick=tr?select('prop','Firma a účet',props.map(x=>[x.id,lookup(D.firms,x.firm).name+' · '+x.name]),p.id)+'<div class="hint" id="propNote"></div>':'';
 let specific=sale?field('name','Čo si predal',t.name,'required','Napr. stromček')+select('origin','Odkiaľ je vec',['Bazoš','Willhaben','Iné'],t.origin)+
 duo(numField('price','Predané za (€)',t.price),numField('share','Môj zisk (€)',t.share))+info('Do „Môj zisk“ zadaj svoj podiel pred nákladmi. Náklady zadaj iba tu, aby sa neodpočítali dvakrát.')+
 '<div id="costs">'+(t.costs||[]).map(costRow).join('')+'</div>'+btn('cost',ic('plus',17)+' Pridať náklad','link')+liveDiv:
 pick+duo(numField('n',move?'Odovzdaná suma':k==='pay'?'Prijatá suma':'Suma',t.n),curr(c))+
 (k==='in'?chooseLabel(D.sources,t.source||last?.source,'source','Od koho','Nový zdroj'):
 k==='out'?field('name','Na čo',t.name,'required','Napr. obed')+chooseLabel(D.cats,t.cat||last?.cat,'cat','Kategória','Nová kategória'):
 k==='pay'?field('pct','Rezerva na dane (%)',t.pct??D.tax,'inputmode="decimal" required')+liveDiv:
 tax?field('name','Účel čerpania',t.name,'required','Napr. úhrada dane')+liveDiv:'');
 let date=t.date||quickDate||now,type=t.kind||src?.kind||(tr||tax?'biz':last?.kind||'priv');
 let html=(src?info('Z payoutu '+prop(src.prop)+' · '+day(src.date,true)+'<br>Po predošlých prevodoch zostáva na prevod najviac '+money(Core.payoutLeft(D,src,t.id),src.c)+'.'):'')+specific+account(a,'a',move?'Z účtu':k==='in'||sale||k==='pay'||k==='refund'?'Na účet':'Z účtu')+
 (move?account(t.b||a,'b','Na účet')+duo(numField('got','Prijatá suma',t.got),curr(t.to||(c==='EUR'?'USD':'EUR'),'to','Prijatá mena'))+liveDiv:'')+
 '<div class="hint" id="available"></div>'+duo(dateField('date',sale?'Prijaté dňa':'Dátum',date),kind(type))+invoiceChooser({k,kind:type,invoice:t.invoice})+note(t.note)+
 (tax?info('Potvrdením sa zníži rezerva aj zostatok účtu. Zadaj iba skutočnú daňovú alebo účtovnú platbu.'):'');
 function change(target){
  if(target?.name==='kind'&&Core.has({k})){
   const state=Core.invoiceState({k,kind:target.value});
   inside.querySelector('input[name=invoice][value="'+state+'"]').checked=true
  }
  if(tr){
   let pr=lookup(D.props,val('prop'));setHtml('#propNote',esc(pr.note));if(target?.name==='prop'&&activeCurrency(pr.c))$('[name=c]').value=pr.c
  }
  let cc=val('c')||'EUR',aa=val('a'),n=asCents(val('n'));
  toggle('#customBox',val('source')==='__custom__'||val('cat')==='__custom__');
  if(sale){
   let costs=$$('#costs [name=cost]').reduce((s,z)=>s+asCents(z.value),0);
   setHtml('#calc',line('Môj čistý zisk',money(asCents(val('share'))-costs),'good'))
  }
  if(k==='in')setHtml('#available',D.firms.some(x=>x.name===val('source'))?'Pri payoute použi zápis Payout. Bežný príjem neodloží rezervu na dane.'+minor('new:pay','Zapísať ako payout'):'');
  if(k==='pay'){let r=reserve({k,n,pct:rawNum(val('pct'))||0});setHtml('#calc',line('Rezerva na dane',money(r,cc))+line('Voľné peniaze',money(n-r,cc),'good'))}
  if(src){$('[name=c]').disabled=true;$('[name=a]').disabled=true}
  if(move){
   let same=cc===val('to');let f=$('[name=got]');f.readOnly=same;if(same)f.value=val('n');
   setHtml('#calc',same?'Prevod nemení tvoje príjmy.':n&&asCents(val('got'))?line('Hrubý kurz','1 '+cc+' = '+num(asCents(val('got'))/n,5)+' '+val('to'))+info('Prijatá suma už môže zahŕňať poplatky.'):'Zadaj obe skutočné sumy.')
  }
  if(tax)setHtml('#calc',line('V rezerve na účte',money(balance.accounts[aa]?.lock[cc]||0,cc)));
  if(['out','fee','move'].includes(k))setHtml('#available',avail(aa,cc))
 }
 show(old?'Upraviť pohyb':ruleName(k),html,f=>{
  let z={id:t.id||uid(),k,date:f.date,a:f.a,c:f.c||'EUR',kind:f.kind,n:sale?0:cents(f.n),note:f.note.trim()};
  if(Core.has(z))z.invoice=f.invoice;
  if(k==='in')z.source=f.source==='__custom__'?f.custom.trim():f.source;
  if(f.custom)check(f.custom.trim()!=='__custom__','Vyber iný názov.');
  if(k==='out'){z.name=f.name.trim();z.cat=f.cat==='__custom__'?f.custom.trim():f.cat}
  if(tax)z.name=f.name.trim();
  if(sale){
   z.price=cents(f.price);z.share=cents(f.share);z.origin=f.origin;z.name=f.name.trim();
   z.costs=$$('.cost').map(n=>({name:n.querySelector('[name=costName]').value.trim(),n:cents(n.querySelector('[name=cost]').value)}));
   z.n=z.share-z.costs.reduce((s,x)=>s+x.n,0)
  }
  if(tr)z.prop=f.prop;
  if(k==='pay')z.pct=rawNum(f.pct);
  if(src){z.a=src.a;z.c=src.c;z.payout=src.id}
  if(move){z.b=f.b;z.to=f.to;z.got=cents(f.got)}
  let payout=k==='pay'&&!old;
  let run=()=>commit(old?'Pohyb upravený':payout?'FX payout uložený':'Pohyb uložený',d=>{
   if(z.cat&&!d.cats.includes(z.cat))d.cats.push(z.cat);
   if(z.source&&!d.sources.includes(z.source))d.sources.push(z.source);
   if(old)d.tx[d.tx.findIndex(o=>o.id===t.id)]=z;else d.tx.push(z)
  },payout?{silent:true,after:()=>payoutReceipt(z)}:{});
  if(tax)return confirmBox('Čerpať rezervu?',esc(z.name)+' · '+money(z.n,z.c)+' · '+acc(z.a),run,'Potvrdiť čerpanie');
  return run()
 },tax?'Pokračovať':k==='pay'&&!old?'Uložiť FX payout':'Uložiť',change)
}
function detail(id){
 let t=lookup(D.tx,id),m=n=>money(n,t.c),debt=lookup(D.debts,t.debt);
 let h=line('Dátum',day(t.date,true))+line('Typ',kindStr(t.kind))+line('Pohyb',txTitle(t));
 if(t.a)h+=line('Účet',acc(t.a));
 if(t.prop)h+=line('Tradingový účet',prop(t.prop));
 if(t.cat)h+=line('Kategória',esc(t.cat));
 if(t.k==='sale')h+=line('Odkiaľ',esc(t.origin))+line('Predané za',m(t.price))+line('Môj podiel',m(t.share))+t.costs.map(z=>line(esc(z.name),'−'+m(z.n))).join('');
 if(debt)h+=line(debt.side==='owe'?'Komu':'Kto',esc(debt.person));
 if(t.k==='roll')h+=line('Platba',esc(t.name));
 h+=line(t.k==='sale'?'Čistý zisk':'Suma',m(t.n));
 if(t.k==='pay')h+=line('Rezerva na dane · '+t.pct+' %',m(reserve(t)))+line('Voľná časť',m(t.n-reserve(t)));
 if(t.k==='move')h+=line('Na účet',acc(t.b))+line('Prijaté',money(t.got,t.to))+(t.c!==t.to?line('Hrubý kurz','1 '+t.c+' = '+num(t.got/t.n,5)+' '+t.to):'');
 if(t.note)h+=line('Poznámka',esc(t.note));
 let extra='';
 if(t.k==='pay'){
  let moves=D.tx.filter(z=>z.payout===id),left=Core.payoutLeft(D,t);
  if(moves.length)h+=line('Prevedené z payoutu',m(t.n-reserve(t)-left));
  if(left>0&&activeCurrency(t.c))extra+=primary('payoutMove:'+id,'Previesť alebo zameniť časť');
  if(moves.length)extra+=head('Prevody z payoutu')+txList(moves,Infinity)
 }
 if(t.payout)extra=minor('detail:'+t.payout,'Pôvodný payout');
 show(displayType(t.k),invoiceChooser(t,true)+card('<div class="pad">'+h+'</div>')+extra+(!t.occ&&!t.debt?(activeCurrency(t.c)&&(!t.to||activeCurrency(t.to))?minor('editTx:'+id,'Upraviť pohyb'):archivedCurrencyNote()):debt?minor('debt:'+debt.id,'Detail dlhu'):'')+del('tx',id,t.occ?'Vrátiť medzi nezaplatené':'Odstrániť pohyb'))
}
function filters(){
 show('Filtrovať pohyby',select('a','Účet',[['','Všetky účty'],...accList()],accFilter)+select('c','Mena',[['','Všetky meny'],...currencies],curFilter)+select('kind','Typ',[['','Všetky'],['priv','Súkromné'],['biz','Podnikateľské']],kindFilter)+minor('clearFilters','Zrušiť filtre'),f=>{accFilter=f.a;kindFilter=f.kind;curFilter=f.c;closeAll();render()},'Použiť')
}
function labels(){
 show('Zdroje a kategórie',head('Od koho')+card(D.sources.map((v,i)=>row('label:sources:'+i,'in',esc(v))).join(''))+minor('label:sources','Pridať zdroj')+head('Výdavky')+card(D.cats.map((v,i)=>row('label:cats:'+i,'tag',esc(v))).join(''))+minor('label:cats','Pridať kategóriu'))
}
function labelForm(k,idx){
 let old=D[k][idx];
 show(k==='cats'?'Kategória':'Zdroj príjmu',field('name','Názov',old,'required')+(old?info('Zmena názvu sa prejaví aj v starších pohyboch.')+(D[k].length>1?del(k,idx):''):''),
 f=>commit('Zoznam upravený',d=>{let v=f.name.trim();check(v&&v!=='__custom__'&&!d[k].includes(v),'Zadaj iný názov.');let key=k==='cats'?'cat':'source';
 if(old){d[k][idx]=v;for(let t of d.tx)if(t[key]===old)t[key]=v}else d[k].push(v)}))
}
function upsert(d,k,obj){let idx=d[k].findIndex(x=>x.id===obj.id);if(idx<0)d[k].push(obj);else d[k][idx]=obj}
function trading(){
 let rows=D.tx.filter(t=>t.prop);
 show('Trading',payoutAction()+head('Moje účty','prop',ic('plus',17)+' Účet')+
 card(D.props.map(p=>row('propDetail:'+p.id,'trend',prop(p.id),esc(p.note)||p.c,total(pack(rows.filter(t=>t.prop===p.id),t=>flow(t)[0]-flow(t)[1])))).join('')||empty('Priprav si účty ešte pred prvým payoutom.','prop','Pridať účet'))+
 head('Prop firmy','firm','Pridať')+card(D.firms.map(f=>row('firm:'+f.id,'bank',esc(f.name))).join('')||empty('Žiadne firmy.'))+head('História','new:refund','Refundácia')+txList(rows,80,'trading'))
}
function firmForm(id,again=''){
 let o=lookup(D.firms,id)||{id:uid()};
 show('Prop firma',field('name','Názov firmy',o.name,'required','Napr. E8')+(id?del('firms',id):''),f=>commit('Firma uložená',d=>{check(!d.firms.some(x=>x.name===f.name.trim()&&x.id!==o.id),'Firma už existuje.');upsert(d,'firms',{id:o.id,name:f.name.trim()})},{after:()=>again?propForm('',again,o.id):trading()}))
}
function propForm(id,k='',firmId=''){
 let o=lookup(D.props,id)||{id:uid()};
 if(!D.firms.length)return firmForm('',k||'open');
 show('Tradingový účet',select('firm','Prop firma',D.firms.map(f=>[f.id,f.name]),o.firm||firmId)+btn('firm::'+(k||'open'),'Pridať firmu','link')+field('name','Názov účtu',o.name,'required','Napr. 100k #1')+curr(o.c||'USD')+note(o.note)+(id?del('props',id):''),f=>commit('Tradingový účet uložený',d=>upsert(d,'props',{id:o.id,name:f.name.trim(),note:f.note.trim(),firm:f.firm,c:f.c}),{after:()=>k&&k!=='open'?txForm(k,null,o.id):trading()}))
}
function propDetail(id){
 let p=lookup(D.props,id),rows=D.tx.filter(t=>t.prop===id);
 show(prop(id),info(esc(p.note))+card('<div class="pad">'+line('Mena účtu',p.c)+line('Payouty',originals(pack(rows,t=>flow(t)[0])))+line('Odložené na dane',originals(pack(rows,reserve)))+(rows.some(t=>t.k!=='pay')?line('Po ďalších pohyboch',total(pack(rows,t=>flow(t)[0]-flow(t)[1]))):'')+'</div>')+duo(primary('new:pay:'+id,'Payout'),minor('prop:'+id,'Upraviť účet'))+head('História','new:refund:'+id,'Refundácia')+txList(rows,80,'prop:'+id))
}
function sales(){
 let rows=D.tx.filter(t=>t.k==='sale');
 show('Moje predaje',primary('new:sale','Zapísať predaj')+head('Spolu')+card('<div class="pad">'+line('Počet predajov',rows.length)+line('Môj čistý zisk',total(pack(rows,t=>t.n)))+'</div>')+head('História')+txList(rows,80,'sale'))
}


function nextBills(b,lo=now){
 let first=lo>b.start?lo:b.start,items=schedule(b,first,'2199-12-31',3);
 return items.length?items.map((o,i)=>line(i?'Ďalší termín':'Termín',deadline(o))).join(''):info('Žiadne ďalšie termíny.')
}
function billPlan(b){return b.mode==='month'?'Mesačne · '+b.from+(b.from===b.until?'':'. – '+b.until)+'. deň':b.mode==='days'?'Interval '+b.every+' dní':'Jednorazovo'}

function billForm(id='',replace=false){
 let b=lookup(D.bills,id)||{id:uid(),start:month(dt),from:1,until:7,every:14,span:1},mode=b.mode||'month';
 let last=D.tx.filter(t=>t.occ?.startsWith(b.id+'_')).map(t=>t.occ.split('_')[1]).sort().pop();
 let first=replace?[shift(b.start,1),month(now),last?shift(last,1):''].sort().pop():b.start;
 let html=field('name','Názov platby',b.name,'required','Napr. internet')+duo(numField('n','Suma',b.n),curr(b.c))+
 select('mode','Opakovanie',[['month','Každý mesiac'],['days','Každých X dní'],['once','Jednorazovo']],mode)+
 '<div id="monthly">'+field('startMonth','Od mesiaca',first.slice(0,7),'type="month" required pattern="[0-9]{4}-[0-9]{2}"')+duo(daysField('from','Od dňa',b.from||1),daysField('until','Do dňa',b.until||7))+info('Ak deň v mesiaci chýba, platí posledný deň mesiaca.')+'</div>'+
 '<div id="otherDate">'+dateField('start','Prvý termín od',replace?first:id?b.start:dt,true)+'<div id="interval">'+daysField('every','Opakovať každých (dní)',b.every||14)+'</div>'+daysField('span','Počet dní na úhradu',b.span||1)+'</div>'+
 liveDiv+account(b.a,'a','Predvolený účet')+kind(b.kind)+note(b.note);
 function parsed(){
  let m=val('mode');
  return {id:replace?uid():b.id,name:val('name').trim(),n:asCents(val('n')),c:val('c'),a:val('a'),kind:val('kind'),note:val('note').trim(),mode:m,start:m==='month'?val('startMonth')+'-01':val('start'),from:+val('from'),until:+val('until'),every:m==='once'?36500:+val('every'),span:+val('span'),stop:replace?'':b.stop||''}
 }
 function change(){
  let m=val('mode');toggle('#monthly',m==='month');toggle('#otherDate',m!=='month');toggle('#interval',m==='days');
  let z=parsed(),ok=validDay(z.start)&&(m==='month'?z.from>0&&z.from<=z.until&&z.until<=31:z.span>0&&z.every>=z.span&&z.every<=36500);
  setHtml('#calc',ok?nextBills(z,m==='month'&&z.start<month(now)?month(now):z.start):'Skontroluj interval a dátumy.')
 }
 show(!id?'Nová platba':replace?'Zmeniť do budúcna':'Upraviť platbu',(replace?info('Staré termíny zostanú zachované do dňa pred začiatkom novej platby.'):'')+html,
 f=>commit('Platba uložená',d=>{
  let z=parsed();z.n=cents(f.n);
  if(replace){check(z.start>b.start&&(!last||z.start>last),'Začni až po poslednej vybavenej platbe.');lookup(d.bills,id).stop=plus(z.start,-1)}
  upsert(d,'bills',z)
 }), 'Uložiť platbu',change)
}
function plan(id){
 let b=lookup(D.bills,id),ts=D.tx.filter(t=>t.occ?.startsWith(id+'_'));
 show(esc(b.name),card('<div class="pad">'+line('Suma',money(b.n,b.c))+line('Opakovanie',billPlan(b))+line('Účet',acc(b.a))+line('Začiatok',day(b.start,true))+(b.stop?line('Koniec',day(b.stop,true)):'')+(b.note?line('Poznámka',esc(b.note)):'')+'</div>')+
 head('Ďalšie termíny')+card('<div class="pad">'+nextBills(b,now)+'</div>')+
 (!ts.length?minor('editBill:'+id,'Upraviť platbu'):'')+(!b.stop&&b.mode!=='once'?minor('replaceBill:'+id,'Zmeniť od nového termínu')+minor('stopBill:'+id,'Ukončiť opakovanie'):'')+
 (!ts.length?del('bills',id):head('História')+txList(ts,80,'bill:'+id)))
}
function getOcc(id){
 let [bid,start]=id.split('_'),b=lookup(D.bills,bid),o=schedule(b,start,start)[0];o.tx=D.tx.find(t=>t.occ===id);return o
}
function occDetail(id){
 let o=getOcc(id),b=o.b;
 show(esc(b.name),card('<div class="pad">'+line('Táto platba',deadline(o))+line('Suma',money(b.n,b.c))+line('Účet',acc(b.a))+(b.note?line('Poznámka',esc(b.note)):'')+'</div>')+
 (o.tx?minor('detail:'+o.tx.id,'Detail pohybu'):primary('payBill:'+id,'Označiť ako zaplatené')+minor('roll:'+id,'Presunúť do dlhu'))+
 head('Nasledujúce termíny')+card('<div class="pad">'+nextBills(b,plus(o.date,1))+'</div>')+minor('plan:'+b.id,'Nastavenia platby'))
}
function settle(id,roll){
 let o=getOcc(id),b=o.b,list=D.debts.filter(x=>x.side==='owe'&&x.c===b.c);
 if(!activeCurrency(b.c))return show('Mena platby',archivedCurrencyNote()+minor('plan:'+b.id,'Nastavenia platby'));
 let h=card('<div class="pad">'+line(esc(b.name),money(b.n,b.c))+line('Termín',deadline(o))+'</div>')+
 (roll?select('debt','Pridať do dlhu',[['','Vytvoriť nový dlh'],...list.map(v=>[v.id,v.name+' · '+v.person])])+'<div id="newPerson">'+field('person','Komu dlžím',b.name,'required')+'</div>'+info('Platba sa presunie do dlhu. Zostatok účtu sa zníži až pri splatení.'):account(b.a,'a','Zaplatené z účtu')+'<div id="available" class="hint"></div>')+
 dateField('date',roll?'Dátum presunu':'Zaplatené dňa',now)+note('')+(!roll?minor('roll:'+id,'Presunúť do dlhu'):'');
 show(roll?'Presun do dlhu':'Potvrdiť úhradu',h,f=>commit(roll?'Presunuté do dlhu':'Platba zapísaná',d=>{
  let t={id:uid(),name:b.name,k:roll?'roll':'bill',occ:id,date:f.date,kind:b.kind,n:b.n,c:b.c,note:f.note.trim()};
  if(roll){t.debt=f.debt||uid();if(!f.debt)d.debts.push({id:t.debt,person:f.person.trim(),name:b.name,start:f.date,n:0,side:'owe',c:b.c,rules:[],note:''})}
  else t.a=f.a;d.tx.push(t)
 }),roll?'Presunúť bez úhrady':'Zaplatené',()=>roll?toggle('#newPerson',!val('debt')):setHtml('#available',avail(val('a'),b.c)))
}
function stopBill(id){
 show('Ukončiť opakovanie',dateField('stop','Posledný deň vrátane',now,true)+info('Termíny so začiatkom po tomto dni prestanú vznikať. Už vybavené platby musia zostať v pláne.'),f=>commit('Opakovanie ukončené',d=>{let b=lookup(d.bills,id);check(f.stop>=b.start,'Dátum predchádza začiatku.');b.stop=f.stop}))
}
function debts(){
 function group(side){
  let rows=D.debts.filter(b=>b.side===side);
  return head(side==='owe'?'Dlhujem':'Dlžia mi')+card('<div class="pad">'+line('Zostáva',total(debtMap(D,side)))+'</div>'+rows.map(b=>{
   let z=debtState(D,b);return row('debt:'+b.id,z.rem?'debt':'ok',esc(b.name),esc(b.person)+' · '+(z.rem?(hidden?'':pct(z.paid,z.total)+' splatené'):'Vyrovnané'),money(z.rem,b.c,true),side==='owe'?'amber':'green')
  }).join(''))
 }
 show('Dlhy',primary('newDebt','Pridať dlh')+group('owe')+group('owed'))
}
function ruleFields(r){
 return numField('step','Suma navýšenia',r?.n)+daysField('every','Každých (dní)',r?.every||30)+dateField('first','Prvé navýšenie',r?.first||plus(now,30),true)+liveDiv
}
function ruleChange(){
 let dt=val('first'),n=+val('every');
 setHtml('#calc',validDay(dt)&&n>=1&&n<=36500?line('Prvé tri termíny',[0,1,2].map(i=>day(plus(dt,n*i),true)).join(' · ')):'Skontroluj dátum a interval.')
}
function getRule(f){return {n:cents(f.step),first:f.first,every:+f.every,stop:''}}
function debtForm(id=''){
 let b=lookup(D.debts,id)||{id:uid(),start:now},hasTx=D.tx.some(t=>t.debt===b.id),lock=hasTx||b.rules?.length;
 show(id?'Upraviť dlh':'Nový dlh',(!lock?select('side','Smer',[['owe','Dlhujem'],['owed','Dlžia mi']],b.side):'')+
 field('person','Komu dlžím / kto mi dlží',b.person,'required','Meno alebo firma')+field('name','Názov dlhu',b.name,'required','Napr. pôžička')+
 duo(numField('n','Počiatočný dlh',b.n),lock?field('cc','Mena',b.c,'readonly'):curr(b.c))+dateField('start','Vznik dlhu',b.start)+
 info('Počiatočný dlh nemení zostatky účtov. Ďalšie pôžičky a splátky môžeš zapisovať v detaile.')+
 (!id?select('auto','Automatické navyšovanie',[['no','Nie'],['yes','Áno, pevnou sumou']])+'<div id="rules">'+ruleFields()+'</div>':'')+note(b.note)+(id&&!hasTx?del('debts',id):''),f=>commit('Dlh uložený',d=>{
 let z={...b,name:f.name.trim(),person:f.person.trim(),n:cents(f.n,!!id),side:f.side||b.side,c:f.c||b.c,start:f.start,note:f.note.trim(),rules:b.rules||[]};
 if(f.auto==='yes')z.rules.push(getRule(f));
 upsert(d,'debts',z)
 },{after:()=>debtDetail(b.id)}),'Uložiť dlh',!id?()=>{toggle('#rules',val('auto')==='yes');ruleChange()}:null)
}
function debtDetail(id){
 let b=lookup(D.debts,id),z=debtState(D,b),m=n=>money(n,b.c),ts=D.tx.filter(t=>t.debt===id),rule=b.rules.find(r=>!r.stop);
 let entries=ts.map(t=>({date:t.date,html:txRow(t)}));
 for(let r of b.rules){
  let n=countGrowth(r,now);
  for(let i=n-1;i>=Math.max(0,n-100);i--){let date=plus(r.first,i*r.every);entries.push({date,html:row('growth:'+id,'sync','Automatické navýšenie',day(date,true),m(r.n),'amber')})}
 }
 show(esc(b.name),card('<div class="pad">'+line(b.side==='owe'?'Komu dlžím':'Kto mi dlží',esc(b.person))+line('Zostáva',m(z.rem))+line('Splatené',m(z.paid)+(hidden?'':' · '+pct(z.paid,z.total)))+
 '<div class="bar green"><i style="width:'+(z.total?100*z.paid/z.total:0)+'%"></i></div>'+line('Na začiatku',m(b.n))+line('Pridané ručne',m(z.total-z.auto-b.n))+line('Automaticky',m(z.auto))+(b.note?line('Poznámka',esc(b.note)):'')+'</div>')+
 duo(primary('debtTx:'+id+':repay','Splátka'),minor('debtTx:'+id+':add','Navýšiť'))+
 head('Navyšovanie')+card(row('growth:'+id,'sync',rule?m(rule.n)+' / '+rule.every+' dní':'Nastaviť interval',rule?'Ďalšie '+day(plus(rule.first,countGrowth(rule,now)*rule.every),true):'Pevná suma'))+
 minor('editDebt:'+id,'Upraviť dlh')+head('História')+card(dateSort(entries).map(e=>e.html).join('')+row('editDebt:'+id,'debt','Počiatočný dlh',day(b.start,true),m(b.n)))+
 (b.rules.some(r=>countGrowth(r,now)>100)?info('Zobrazených je posledných 100 navýšení z každého intervalu. Vo výpočte sú všetky.'):''))
}
function growthForm(id){
 let b=lookup(D.debts,id),r=b.rules.find(x=>!x.stop);
 let h=b.rules.map(x=>line(money(x.n,b.c)+' / '+x.every+' dní',day(x.first,true)+' – '+(x.stop?day(x.stop,true):'ďalej'))).join('');
 if(r)return show('Automatické navyšovanie',card('<div class="pad">'+h+'</div>')+info('Ukončením sa zachovajú doterajšie navýšenia. Potom môžeš nastaviť nový interval.'),()=>commit('Navyšovanie ukončené',d=>{lookup(d.debts,id).rules.find(x=>!x.stop).stop=now},{after:()=>debtDetail(id)}),'Ukončiť k dnešku');
 show('Nastaviť navyšovanie',h+ruleFields()+info('Suma sa pripočíta aj pri nulovom dlhu, kým navyšovanie neukončíš.'),f=>commit('Navyšovanie uložené',d=>{
  let b=lookup(d.debts,id);check(!b.rules.some(x=>x.stop>=f.first&&x.first<=x.stop),'Vyber deň po predchádzajúcom intervale.');b.rules.push(getRule(f))
 },{after:()=>debtDetail(id)}),'Uložiť',ruleChange)
}
function debtTx(id,k){
 let b=lookup(D.debts,id),rep=k==='repay',out=rep===(b.side==='owe'),rule=b.rules.some(x=>!x.stop);
 if(!activeCurrency(b.c))return show('Mena dlhu',archivedCurrencyNote());
 show(rep?'Zapísať splátku':'Navýšiť dlh',line(esc(b.name),money(debtState(D,b).rem,b.c))+numField('n','Suma ('+b.c+')')+dateField('date','Dátum',now)+
 select('a',out?'Z účtu':'Na účet',rep?accList():[['','Bez pohybu na účte'],...accList()])+'<div id="available" class="hint"></div>'+
 (rep&&rule?select('stop','Po úplnom splatení',[['yes','Ukončiť navyšovanie'],['no','Ponechať navyšovanie']]):'')+note(''),f=>commit(rep?'Splátka zapísaná':'Dlh navýšený',d=>{
  d.tx.push({id:uid(),date:f.date,k,n:cents(f.n),a:f.a,c:b.c,kind:'priv',debt:id,note:f.note.trim()});
  if(rep&&f.stop==='yes'&&debtState(d,b).rem===0)lookup(d.debts,id).rules.find(x=>!x.stop).stop=now
 },{after:()=>debtDetail(id)}),'Uložiť',()=>setHtml('#available',out&&val('a')?avail(val('a'),b.c):''))
}


function wallet(){
 let v=worth(D);
 show('Účty a hotovosť',card('<div class="pad">'+line('Na účtoch a v hotovosti',total(balance.total))+line('Z toho na dane',total(balance.lock))+line('Voľné peniaze',total(balance.free),'good')+line('Dlžia mi',total(debtMap(D,'owed')))+line('Dlhujem',total(debtMap(D,'owe')))+line('Čistý majetok',total(v))+'</div>')+
 info('Čistý majetok je súčet zostatkov a pohľadávok po odpočítaní tvojich dlhov. Rezerva na dane patrí do zostatku.')+
 duo(primary('new:move','Prevod / výmena'),minor('initial','Začiatočné sumy'))+
 head('Účty','editAccount','Pridať')+card(D.accounts.map(a=>row('account:'+a.id,a.id==='acc3'?'cash':'bank',esc(a.name),originals(balance.accounts[a.id].total,true),foreign(balance.accounts[a.id].total)&&eur(balance.accounts[a.id].total,D)!=null?total(balance.accounts[a.id].total,true):'')).join(''))+
 head('Podľa meny','rates','Kurzy')+card('<div class="pad">'+(noZero(balance.total).map(([c,n])=>line(c,money(n,c))+(balance.lock[c]?line('Voľné',money(balance.free[c],c),'good'):'')).join('')||line('EUR',money(0)))+'</div>'))
}
function initial(){
 show('Počiatočné zostatky',info('Zadaj sumy v eurách pred prvým zaznamenaným pohybom. Nezapočítajú sa ako príjem. Ďalšie meny pridáš v detaile účtu.')+
 D.accounts.map(a=>numField(a.id,esc(a.name),a.open.EUR,false)).join(''),f=>commit('Zostatky uložené',d=>{for(let a of d.accounts)a.open.EUR=cents(f[a.id]||'0',true)}))
}
function accountDetail(id){
 let a=lookup(D.accounts,id),s=balance.accounts[id],rows=D.tx.filter(t=>t.a===id||t.b===id);
 let cs=[...new Set(['EUR',...Object.keys(s.total)])];
 show(esc(a.name),cs.map(c=>card('<div class="pad">'+line('Zostatok · '+c,money(s.total[c]||0,c))+line('Rezerva na dane',money(s.lock[c]||0,c))+line('Voľné',money(s.free[c]||0,c),'good')+'</div>')).join('')+
 duo(minor('accountTx:'+id+':in','Príjem'),minor('accountTx:'+id+':out','Výdavok'))+
 minor('accountTx:'+id+':move','Prevod alebo výmena')+minor('editAccount:'+id,'Upraviť účet a zostatky')+head('História')+txList(rows,80,'account:'+id))
}
function opening(c,n){return '<div class="cost">'+curr(c,'opening','Mena')+numField('openingAmount','Na začiatku',n,false)+iconBtn('removeCost','minus','Odstrániť menu','flat')+'</div>'}
function editAccount(id){
 let a=lookup(D.accounts,id)||{id:uid(),open:{}};
 const entries=Object.entries(a.open),archived=entries.filter(([c])=>!activeCurrency(c));
 const rows=entries.filter(([c])=>activeCurrency(c)).map(([c,n])=>opening(c,n)).join('');
 show(id?'Upraviť účet':'Nový účet',field('name','Názov',a.name,'required')+info('Počiatočné sumy pred všetkými zápismi na účte. Zmenou prepočítaš aj históriu.')+
 archived.map(([c,n])=>line('Pôvodný zostatok',money(n,c))).join('')+
 '<div id="openings">'+(rows||(!archived.length?opening('EUR',0):''))+'</div>'+btn('opening',ic('plus',17)+' Pridať menu','link')+(id&&D.accounts.length>1?del('accounts',id):''),f=>commit('Účet uložený',d=>{
  let open=Object.fromEntries(archived);for(let row of $$('#openings .cost')){let c=row.querySelector('select').value;check(!(c in open),'Mena sa opakuje.');open[c]=cents(row.querySelector('input').value||'0',true)}
  upsert(d,'accounts',{id:a.id,name:f.name.trim(),open})
 }))
}
function taxScreen(){
 let parts=D.accounts.flatMap(a=>noZero(balance.accounts[a.id].lock).map(([c,n])=>!activeCurrency(c)?line(esc(a.name),money(n,c)):row('taxUse:'+a.id+':'+c,'lock',esc(a.name),c+' · Čerpať na dane',money(n,c),'violet'))).join('');
 show('Rezerva na dane',card('<div class="pad">'+line('Odložené spolu',total(balance.lock))+line('Predvolené percento',D.tax+' %')+'</div>')+
 info('Rezerva je súčasťou zostatku, ale nedá sa minúť bežným zápisom ani prevodom. Skutočnú daňovú povinnosť si určuješ samostatne.')+
 minor('taxPct','Zmeniť percento pre nové payouty')+head('Kde je rezerva')+card(parts||empty('Prvá rezerva vznikne pri payoute.','new:pay','Zapísať payout'))+head('História')+
 card(dateSort(D.tx.filter(t=>reserve(t))).map(t=>row('detail:'+t.id,t.k==='tax'?'out':'lock',txTitle(t),day(t.date,true)+' · '+acc(t.a),money(reserve(t),t.c),t.k==='tax'?'coral':'violet')).join('')||empty('Zatiaľ bez pohybov.')))
}
function currentRateDay(){
 return quotes.some(c=>D.rates[c])?D.rateDay:''
}
function rates(){
 const date=currentRateDay();
 show('Meny a kurzy',info('Základná mena je EUR. Kurzy sa stiahnu iba po stlačení tlačidla. Prepočet sa zmení aj pri starších zápisoch. Pôvodné sumy ostanú rovnaké.')+
 primary('refresh','Aktualizovať kurzy')+minor('manualRates','Zadať kurzy ručne')+head('Za 1 EUR')+
 card('<div class="pad">'+quotes.map(c=>line(c,D.rates[c]?num(D.rates[c],5):'—')).join('')+'</div>')+
 info(date?'Dátum kurzov · '+day(date,true):'Do načítania kurzov uvidíš sumy v pôvodných menách.')+
 info('Orientačné kurzy poskytuje Frankfurter. Požiadavka neobsahuje tvoje zostatky ani pohyby.'))
}
async function refreshRates(b){
 let version=rev;
 b.disabled=true;b.textContent='Aktualizujem…';
 try{
  const response=await fetch(Core.rateURL,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error();
  const result=Core.readRates(await response.json());
  if(rev===version&&b.isConnected)await commit('Kurzy aktualizované',d=>Core.setRates(d,result.rates,result.date),{after:rates})
 }catch(e){if(b.isConnected)errorMsg(Error('Kurzy sa nepodarilo stiahnuť. Posledné kurzy ostali uložené. Môžeš ich zadať aj ručne.'))}
 finally{b.disabled=false;b.textContent='Aktualizovať kurzy'}
}
function manualRates(){
 show('Ručné kurzy',info('Koľko jednotiek každej meny dostaneš za 1 EUR? Nepoužité meny môžu zostať prázdne.')+dateField('day','Dátum kurzov',now)+quotes.map(c=>field(c,c,D.rates[c]??'','inputmode="decimal"','—')).join(''),f=>commit('Kurzy uložené',d=>{
  const map={};
  for(const c of quotes)if(f[c])map[c]=rawNum(f[c]);
  Core.setRates(d,map,f.day)
 }))
}
const VERSION='1.3.1';
function settings(){
 show('Nastavenia',head('Vzhľad')+'<div class="chips themes">'+[['light','Svetlý'],['dark','Tmavý'],['system','Systém']].map(([key,v])=>btn('theme:'+key,v,D.theme===key?'sel':'')).join('')+'</div>'+
 card(paletteRow()+row('hide',hidden?'hidden':'eye',hidden?'Zobraziť sumy':'Skryť sumy v prehľadoch')+row('taxPct','shield','Rezerva na dane',D.tax+' % pri novom payoute','', 'violet')+row('labels','tag','Zdroje a kategórie'))+
 head('Moje údaje')+card(row('history','time','Vrátiť zmenu',historyList.length?esc(historyList[0].label):'Zatiaľ bez zmien')+row('backup','download','Záloha a obnova','Export a import CSV'))+
 head('Finance · '+VERSION)+card(row('update','sync','Skontrolovať aktualizácie')+row('offline','shield','Používanie offline',reg?.active?'Offline súbory sú pripravené':'Overiť dostupnosť'))+
 info('Zápisy zostávajú v úložisku tohto prehliadača. Pred zmenou zariadenia, prehliadača alebo odstránením aplikácie si vytvor CSV zálohu.'))
}
function historyScreen(){
 show('História zmien',info('Obnova vráti stav pred vybraným krokom vrátane všetkých neskorších úprav. Uchováva sa posledných 15 stavov na tomto zariadení.')+card(historyList.map((h,i)=>row('restore:'+i,'time',esc(h.label),new Date(h.date).toLocaleString('sk-SK'))).join('')||empty('Zatiaľ bez úprav.')))
}
function backup(){
 show('Záloha a obnova',info('Jeden CSV súbor obsahuje účty, zostatky, pohyby, stavy faktúr, dlhy, termíny, kurzy, nastavenia a poznámky. História vrátených krokov sa neprenáša. Záloha nie je šifrovaná.')+
 primary('export','Stiahnuť zálohu CSV')+minor('import','Obnoviť z CSV')+info('Na iPhone vyber v Súboroch umiestnenie „Na mojom iPhone“, ak chceš súbor len v zariadení. Na obnovenie použi pôvodný neupravený súbor Finance.'))
}
function exportCSV(){
 let data=Backup.write(D),link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob(['\ufeff',data],{type:'text/csv;charset=utf-8'}));link.download='Finance-'+now+'.csv';
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}
$('#upload').onchange=async e=>{
 let file=e.target.files[0];e.target.value='';if(!file)return;
 try{check(file.size<=32*1024*1024);let d=Backup.read(await file.text());
 confirmBox('Obnoviť zálohu?',esc(file.name)+' · Účty '+d.accounts.length+' · Pohyby '+d.tx.length+' · Dlhy '+d.debts.length+'. Obnova nahradí všetky aktuálne údaje. Predošlý stav zostane v histórii zmien.',()=>commit('Záloha obnovená',state=>Object.assign(state,Core.withAppearance(d)),{reset:true,restore:true}),'Nahradiť údaje')
 }catch(e){errorMsg(Error('Neplatná alebo upravená záloha Finance. Údaje sa nezmenili.'))}
};
function removeItem(k,id){
 let label=k==='tx'?'Odstrániť pohyb?':'Odstrániť položku?';
 confirmBox(label,k==='tx'?'Zostatky sa prepočítajú. Súvisiaca platba sa znova zobrazí ako nezaplatená.':'Krok môžeš vrátiť z histórie zmien.',()=>commit('Položka odstránená',d=>{
 if(['sources','cats'].includes(k)){d[k].splice(+id,1);return}
 let t=lookup(d[k],id);
 check(!(k==='accounts'&&(d.tx.some(t=>t.a===id||t.b===id)||d.bills.some(b=>b.a===id))||k==='props'&&d.tx.some(t=>t.prop===id)||k==='firms'&&d.props.some(p=>p.firm===id)),'Položku stále používa iný záznam.');
 d[k]=d[k].filter(o=>o.id!==id);
 if(k==='tx'&&t.k==='roll'){let b=lookup(d.debts,t.debt);if(b&&!b.n&&!b.rules.length&&!d.tx.some(x=>x.debt===b.id))d.debts=d.debts.filter(o=>o.id!==b.id)}
 },{reset:true}),'Odstrániť')
}
function incomeDetail(){
 let r=report(D,month(dt),end(dt)),prev=report(D,shift(dt,-1),plus(month(dt),-1));
 show('Príjmy · '+mn(dt),card('<div class="pad">'+line('Príjem',total(r.income))+noZero(r.income).map(([c,n])=>line(c,money(n,c))).join('')+line('Predošlý mesiac',total(prev.income))+(hidden?'':info(comparison(r.income,prev.income)))+'</div>')+
 (foreign(r.income)?minor('rates','Meny a kurzy'):'')+head('Zdroje')+
 breakdown(r.rows,t=>t.k==='pay'?firm(lookup(D.props,t.prop).firm):t.k==='sale'?'Predaj':esc(t.source),t=>flow(t)[0])+primary('new:in','Pridať príjem'))
}
function allList(k,id){
 let rows=D.tx.filter(t=>k==='trading'?t.prop:k==='prop'?t.prop===id:k==='account'?t.a===id||t.b===id:k==='bill'?t.occ?.startsWith(id+'_'):k==='bucket'?t.date>=id.split('_')[0]&&t.date<=id.split('_')[1]:t.k===k);
 show('Všetky pohyby',txList(rows,Infinity))
}
function newVersion(){confirmBox('Nová verzia je pripravená','Aktualizácia znova otvorí Finance. Uložené zápisy zostanú na tomto zariadení.',()=>{if(reg?.waiting){navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});reg.waiting.postMessage('activate')}else location.reload()},'Aktualizovať')}
async function update(b){
 b.disabled=true;
 try{
  if(!navigator.onLine)throw Error();
  let r=await fetch('./version.json?v='+Date.now(),{cache:'no-store'});let j=await r.json();if(!j.version)throw Error();
  if(reg){await reg.update();if(reg.installing)await new Promise(ok=>{let sw=reg.installing;sw.addEventListener('statechange',()=>{if(['installed','redundant','activated'].includes(sw.state))ok()});setTimeout(ok,6000)})}
  if(reg?.waiting||j.version!==VERSION)newVersion();else toastMsg('Máš aktuálnu verziu '+VERSION+'.')
 }catch(e){toastMsg('Aktualizáciu teraz nemožno overiť. Skús to online.')}finally{b.disabled=false}
}
function action(b){
 let [a,i,j]=b.dataset.a.split(':');
 switch(a){
 case 'close':return dismiss();
 case 'back':return back();
 case 'tab':if(i==='stats'&&tab!=='stats')statsDate=dt;return go(i);
 case 'month':return monthPicker();
 case 'year':$('#year').textContent=Math.min(2198,Math.max(1901,+$('#year').textContent+Number(i)));return;
 case 'today':case 'pickMonth':{let mo=a==='today'?month(now):$('#year').textContent+'-'+i+'-01';dt=month(now)===mo?now:mo;activeDate='';if(filter==='any')filter='all';closeAll();return render()}
 case 'week':return moveWeek(Number(i));
 case 'weekToday':return moveWeek(0);
 case 'clearDay':activeDate='';return render();
 case 'expand':expanded=!expanded;return render();
 case 'day':activeDate=activeDate===i?'':i;dt=i;return render();
 case 'hide':hidden=!hidden;closeAll();return render();
 case 'incomeDetail':return incomeDetail();
 case 'quick':case 'quickDay':quickDate=a==='quickDay'&&dt<=now?dt:'';return quick();
 case 'new':if(i==='fee')return;if(!modal.open)quickDate='';return txForm(i,null,j);
 case 'detail':return detail(i);
 case 'invoice':return markInvoices([i],j);
 case 'invoices':return invoiceList();
 case 'invoiceTab':return invoiceTab(i);
 case 'checkInvoices':return invoiceSelection(true);
 case 'batch':return markInvoices($$('#invoiceRows input:checked').map(n=>n.value),i);
 case 'payoutMove':{let p=lookup(D.tx,i);quickDate='';return txForm('move',null,'',p.a,p.c,i)}
 case 'editTx':{let t=lookup(D.tx,i);return txForm(t.k,t)}
 case 'cost':$('#costs').insertAdjacentHTML('beforeend',costRow());$('#costs .cost:last-child input').focus();return;
 case 'removeCost':b.closest('.cost').remove();if(changeHandler)changeHandler(null);return;
 case 'all':return allList(i,j);
 case 'filter':filter=i;render();$('#search').value=query;$('.chips .sel')?.scrollIntoView({block:'nearest',inline:'center'});return;
 case 'filters':return filters();
 case 'clearFilters':kindFilter=accFilter=curFilter=query='';filter='all';closeAll();return render();
 case 'journalMonth':filter='all';accFilter=curFilter=query=kindFilter='';return go('list');
 case 'periodMenu':return periodPicker();
 case 'currentPeriod':period='month';statsDate=now;closeAll();return render();
 case 'chart':chartMode=i;return redrawPanel('graph');
 case 'split':splitMode=i;showRest=false;return redrawPanel('split');
 case 'category':return statRows(splitMode,Number(i));
 case 'otherGroups':return otherGroups();
 case 'reveal':showRest=!showRest;return redrawPanel('split');
 case 'pointData':return pointReadout();
 case 'viewPoint':return pointReadout(Number(i));
 case 'statRows':return statRows(i);
 case 'moreStats':return detailStats(i);
 case 'methods':return show('Ako čítať štatistiky',info('Rozdiel je súčet príjmov po odpočítaní výdavkov od začiatku obdobia. Nie je to zostatok účtu. Grafy príjmov a výdavkov zobrazujú jednotlivé dni alebo obdobia.')+info('Pri predaji sa ráta tvoj podiel po nákladoch. Payout je príjem v celej prijatej sume. Peniaze odložené na dane sú súčasťou majetku, ale nemôžeš ich bežne minúť.')+info('Presuny, pôžičky a splátky sa do zárobku ani bežných výdavkov nerátajú. Refundácie znižujú výdavky. Prepočty na eurá používajú posledné uložené kurzy.')+minor('rates','Meny a kurzy'));
 case 'period':showRest=false;if(i!=='custom'){period=i;closeAll();return render()}
case 'custom':{let [lo,hi]=bounds();return show('Vlastné obdobie',dateField('lo','Od',lo,true)+dateField('hi','Do',hi,true),f=>{check(f.hi>=f.lo,'Skontroluj dátumy.');range=[f.lo,f.hi];period='custom';closeAll();render()},'Zobraziť')}
 case 'step':showRest=false;statMove(Number(i));return render();

 case 'labels':return labels();
 case 'label':return labelForm(i,j);
 case 'trading':quickDate='';return trading();
 case 'prop':return propForm(i,j);
 case 'firm':return firmForm(i,j);
 case 'propDetail':return propDetail(i);
 case 'sales':quickDate='';return sales();
 case 'bills':return bills();
 case 'billMonth':dt=shift(dt,Number(i));if(month(now)===dt)dt=now;activeDate='';closeAll();render();return bills();
 case 'occ':return occDetail(i);
 case 'plan':return plan(i);
 case 'newBill':return billForm();
 case 'editBill':return billForm(i);
 case 'replaceBill':return billForm(i,true);
 case 'stopBill':return stopBill(i);
 case 'payBill':return settle(i,false);
 case 'roll':return settle(i,true);
 case 'debts':return debts();
 case 'newDebt':return debtForm();
 case 'editDebt':return debtForm(i);
 case 'debt':return debtDetail(i);
 case 'debtTx':return debtTx(i,j);
 case 'growth':return growthForm(i);
 case 'wallet':quickDate='';return wallet();
 case 'account':return accountDetail(i);
 case 'accountTx':return txForm(j,null,'',i);
 case 'initial':return initial();
 case 'editAccount':return editAccount(i);
 case 'opening':{
  let used=$$('#openings select').map(x=>x.value),next=currencies.find(c=>!used.includes(c));
  if(!next||used.length>=currencies.length)return toastMsg('Na účte môžeš mať každú zo šiestich mien iba raz.');
  $('#openings').insertAdjacentHTML('beforeend',opening(next));return
 }
 case 'tax':quickDate='';return taxScreen();
 case 'taxUse':return txForm('tax',null,'',i,j);
 case 'taxPct':return show('Rezerva na dane',field('tax','Podiel z nového payoutu (%)',D.tax,'inputmode="decimal" required')+info('Už odložené peniaze sa tým nezmenia.'),f=>commit('Percento uložené',d=>{d.tax=rawNum(f.tax)}));
 case 'rates':return rates();
 case 'refresh':return refreshRates(b);
 case 'manualRates':return manualRates();
 case 'palette':return paletteSheet();
 case 'fxMonth':return payoutMonth();
 case 'settings':return settings();
 case 'theme':return commit('Vzhľad zmenený',d=>{d.theme=i});
 case 'history':return historyScreen();
 case 'restore':{let h=historyList[i];return confirmBox('Obnoviť predošlý stav?',esc(h.label)+' · '+new Date(h.date).toLocaleString('sk-SK'),()=>commit('Stav obnovený',d=>Object.assign(d,Core.withAppearance(h.d)),{reset:true,restore:true}),'Obnoviť')}
 case 'undo':return undo();
 case 'backup':return backup();
 case 'export':return exportCSV();
 case 'import':$('#upload').click();return;
 case 'delete':return removeItem(i,j);
 case 'update':return update(b);
 case 'reload':return location.reload();
 case 'offline':return show('Používanie offline',info(reg?.active?'Súbory aplikácie sú uložené pre prácu offline. Kurzy a kontrola aktualizácií vyžadujú internet.':'Offline spustenie ešte nie je potvrdené. Otvor Finance v Safari cez internet a skús to znova.')+info('Na iPhone otvor stránku v Safari a v ponuke Zdieľať zvoľ Pridať na plochu. Prvé spustenie z plochy urob online. Zálohu CSV si odkladaj aj mimo aplikácie.'))
 }
}
document.addEventListener('click',e=>{let b=e.target.closest('button[data-a],.ring circle[data-a]');if(!b||busy||closing)return;try{action(b)}catch(err){console.error(err);errorMsg(err)}});
document.addEventListener('input',e=>{if(e.target.id==='search'){query=e.target.value;$('#results').innerHTML=movements()}});
function wake(){
 let next=today();if(next===now||modal.open)return;
 if(dt===now)dt=next;if(statsDate===now)statsDate=next;now=next;render()
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake()});
async function boot(){
 try{
  await openDB();bindWeekNavigation();render();setInterval(wake,60000);
  if('serviceWorker' in navigator&&location.protocol!=='file:'){
   try{reg=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})}catch(e){console.warn('Offline inštalácia sa nepodarila.')}
  }
 }catch(e){
 console.error(e);el.innerHTML='<header><h1>Finance</h1></header>'+card('<div class="pad">'+info('Údaje sa nepodarilo otvoriť. Skontroluj úložisko a skús Finance otvoriť v Safari. Údaje neboli prepísané.')+primary('reload','Skúsiť znova')+'</div>')
 }
}
boot();

