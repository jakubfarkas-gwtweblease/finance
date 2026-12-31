'use strict';
const Core = (() => {
const currencies=Object.freeze(['EUR','USD','GBP','THB','CZK','AED']);
const quotes=Object.freeze(currencies.slice(1));
const rateURL='https://api.frankfurter.dev/v2/rates?base=EUR&quotes='+quotes.join(',');
const activeCurrency=c=>currencies.includes(c);
// Old devices and CSVs may still contain these codes. Never offer them as choices.
const retired=new Set(['CHF','PLN','HUF','CAD','AUD','NZD','SGD','NOK','SEK','DKK']);
const validRate=r=>Number.isFinite(r)&&r>0&&r<1e7;
function readRates(rows){
 check(Array.isArray(rows));
 const rates={};
 let date='';
 for(const item of rows){
  if(item?.base!=='EUR'||!quotes.includes(item.quote))continue;
  check(validRate(item.rate)&&validDay(item.date)&&!Object.hasOwn(rates,item.quote));
  rates[item.quote]=item.rate;
  if(item.date>date)date=item.date
 }
 check(quotes.every(c=>Object.hasOwn(rates,c)));
 return {rates,date}
}
function setRates(d,rates,date){
 const codes=Object.keys(rates);
 check(codes.every(c=>quotes.includes(c)&&validRate(rates[c])),'Zadaj kladný kurz pre každú vyplnenú menu.');
 check(!codes.length||validDay(date),'Skontroluj dátum kurzov.');
 // Clearing a manual entry removes only that active quote. Preserve old valuations.
 for(const c of quotes){
  if(Object.hasOwn(rates,c))d.rates[c]=rates[c];else delete d.rates[c]
 }
 d.rateDay=codes.length?date:''
}
const types={in:'Príjem',out:'Výdavok',sale:'Predaj',pay:'Payout',fee:'Challenge',refund:'Refundácia',move:'Prevod',tax:'Úhrada z rezervy',bill:'Platba',roll:'Presun do dlhu',add:'Navýšenie dlhu',repay:'Splátka'};
const expenseCats=['Potraviny','Jedlo vonku','Doprava','Bývanie','Oblečenie','Elektronika','Zdravie','Darčeky','Predplatné','Podnikanie','Iné'];
const uid=()=> 'x'+crypto.getRandomValues(new Uint32Array(3)).join('');
const copy=d=>JSON.parse(JSON.stringify(d));
const gradients=Object.freeze({rose:'Rose',glacier:'Glacier',sage:'Sage',iris:'Iris',amber:'Amber',lagoon:'Lagoon'});
// Older snapshots have no gradient. Do not mutate them during CSV verification.
function withAppearance(d){
 return Object.hasOwn(d,'gradient')?d:{...d,theme:'dark',gradient:'rose'}
}
function fresh(){
 return {version:1,theme:'dark',gradient:'rose',tax:50,rates:{},rateDay:'',
 accounts:['Revolut','Tatra banka · osobný','Tatra banka · živnosť','Hotovosť'].map((name,i)=>({name,id:'acc'+i,open:{}})),
 sources:['Wolt','Bolt','Bistro','FTMO','Ostatné'],cats:expenseCats.slice(),firms:[{id:'ftmo',name:'FTMO'}],props:[],bills:[],debts:[],tx:[]};
}
const pad=n=>String(n).padStart(2,'0');
const iso=t=>new Date(t).toISOString().slice(0,10);
const today=()=>{let t=new Date();return t.getFullYear()+'-'+pad(t.getMonth()+1)+'-'+pad(t.getDate())};
const plus=(date,n)=>iso(Date.parse(date)+n*86400000);
const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
const month=date=>date.slice(0,7)+'-01';
const shift=(date,n)=>{let dt=new Date(month(date));dt.setUTCMonth(dt.getUTCMonth()+n);return iso(dt)};
const end=date=>plus(shift(date,1),-1);
const dayOf=(date,n)=>month(date).slice(0,8)+pad(Math.min(+end(date).slice(-2),n));
const week=date=>plus(date,-((new Date(date).getUTCDay()+6)%7));
const validDay=v=>typeof v==='string'&&/^(19|20|21)\d\d-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&iso(v)===v;
const lookup=(list,id)=>list.find(x=>x.id===id);
const moneyLimit=999999999999;
function check(cond,msg='Neplatné údaje. Skontroluj vyplnené polia.'){if(!cond)throw Error(msg)}
function cents(str,zero=false){
 str=String(str??'').trim().replace(/\s/g,'').replace(',','.');
 check(/^\d{1,10}(\.\d{1,2})?$/.test(str),'Suma musí byť číslo s najviac dvoma desatinnými miestami.');
 let v=Math.round(Number(str)*100);
 check(zero||v>0,'Suma musí byť väčšia ako nula.');return v
}
const has=(t)=>['in','sale','pay'].includes(t.k);
const invoiceLabels=Object.freeze({none:'Netreba',pending:'Chýba',done:'Hotová'});
const validInvoice=v=>typeof v==='string'&&Object.hasOwn(invoiceLabels,v);
// Older backups have no invoice property. Use the same defaults as the new income form.
function invoiceState(t){
 return has(t)?t.invoice??(t.kind==='biz'?'pending':'none'):''
}
function setInvoices(d,ids,status){
 const wanted=new Set(ids),rows=d.tx.filter(t=>wanted.has(t.id));
 check(validInvoice(status)&&rows.length>0&&rows.length===wanted.size&&rows.every(has),'Vyber príjmy a platný stav faktúry.');
 for(const t of rows)t.invoice=status
}
function flow(t){ // positive earned income and positive spending, refunds offset costs
 if(has(t))return [t.n,0];
 if(['out','bill','tax','fee'].includes(t.k))return [0,t.n];
 return [0,t.k==='refund'?-t.n:0];
}
function lump(o,c,n){o[c]=(o[c]||0)+n;return o}
function pack(rows,get){let out={};for(const r of rows)lump(out,r.c,get(r));return out}
function combine(...parts){let o={};for(let [map,sign] of parts)for(let [c,n] of Object.entries(map))lump(o,c,n*sign);return o}
function eur(map,d){
 let v=0;
 for(let [c,n] of Object.entries(map)){if(!n)continue;if(c!=='EUR'&&!d.rates[c])return null;v+=n/(c==='EUR'?1:d.rates[c])}
 return Math.round(v)
}
function payoutLeft(d,p,skip){return p.n-reserve(p)-d.tx.filter(t=>t.payout===p.id&&t.id!==skip).reduce((sum,t)=>sum+t.n,0)}
const reserve=t=>t.k==='pay'?Math.round(t.n*Math.round(t.pct*100)/10000):t.k==='tax'?-t.n:0;
const sorted=rows=>rows.slice().sort((a,b)=>a.date.localeCompare(b.date));
function ledger(d,until=today(),strict=false){
 let accounts={};for(let a of d.accounts)accounts[a.id]={total:{...a.open},lock:{}};
 function post(id,c,n,r){
   let a=accounts[id];lump(a.total,c,n);lump(a.lock,c,r);
   if(strict){
    check(a.lock[c]>=0,'V daňovej rezerve na tomto účte nie je dosť peňazí v mene '+c+'.');
    check(a.total[c]>=a.lock[c],a.lock[c]>0?'Tento pohyb by siahol na rezervu na dane ('+c+'). Skontroluj voľnú sumu aj dátum.':'Nedostatočný zostatok v '+c+'. Skontroluj dátum a počiatočný zostatok účtu '+lookup(d.accounts,id).name+'.');
    check(Number.isSafeInteger(a.total[c]),'Príliš vysoká suma.');
   }
 }
 for(let t of sorted(d.tx)){
   if(t.date>until||!t.a)continue;
   let [inc,exp]=flow(t),n=inc-exp;
   if(t.k==='move')n=-t.n;
   if(t.k==='add'||t.k==='repay')n=t.n*(lookup(d.debts,t.debt).side==='owe'?1:-1)*(t.k==='add'?1:-1);
   post(t.a,t.c,n,reserve(t));
   if(t.k==='move')post(t.b,t.to,t.got,0);
 }
 let total={},lock={};
 for(let a of Object.values(accounts)){a.free=combine([a.total,1],[a.lock,-1]);total=combine([total,1],[a.total,1]);lock=combine([lock,1],[a.lock,1])}
 return {accounts,total,lock,free:combine([total,1],[lock,-1])};
}
// Monthly windows clamp to the last calendar day. Relative intervals use UTC calendar days.
function schedule(b,lo,hi,limit=50000){
 let out=[],monthly=b.mode==='month',first=b.start;
 if(b.stop&&hi>b.stop)hi=b.stop;
 if(first>hi||hi<lo)return out;
 if(monthly)first=dayOf(lo>first?lo:first,b.from);
 else if(b.mode==='days'&&first<lo)first=plus(first,b.every*Math.max(0,Math.ceil(days(first,lo)/b.every)));
 for(let dt=first;dt<=hi&&out.length<limit;){
   let due=monthly?dayOf(dt,b.until):plus(dt,b.span-1);
   if(dt>=lo)out.push({id:b.id+'_'+dt,b,date:dt,due});
   if(b.mode==='once')break;
   dt=monthly?dayOf(shift(dt,1),b.from):plus(dt,b.every);
 }
 return out;
}
function occurrences(d,lo,hi,past=false){
 let map=new Map(d.tx.filter(t=>t.occ).map(t=>[t.occ,t]));
 let out=[];
 for(let b of d.bills)for(let item of schedule(b,past?b.start:lo,hi)){
   item.tx=map.get(item.id);
   if(item.date>=lo||!item.tx||(past&&item.due>=lo))out.push(item)
 }
 return out.sort((a,b)=>Number(!!a.tx)-Number(!!b.tx)||a.due.localeCompare(b.due))
}
function countGrowth(rule,dt){
 let through=rule.stop&&dt>rule.stop?rule.stop:dt;
 return through<rule.first?0:1+Math.floor(days(rule.first,through)/rule.every)
}
const growth=(b,date)=>b.rules.reduce((sum,r)=>sum+countGrowth(r,date)*r.n,0);
function debtState(d,b,date=today(),strict=false){
 let principal=b.start<=date?b.n:0,paid=0,auto=growth(b,date);
 for(let t of (strict?sorted(d.tx):d.tx)){
   if(t.debt!==b.id||t.date>date)continue;
   if(t.k==='repay')paid+=t.n;else principal+=t.n;
   if(strict)check(principal+growth(b,t.date)>=paid,'Splátka presahuje zostávajúci dlh k dátumu úhrady.');
 }
 return {total:principal+auto,paid,auto,rem:principal+auto-paid}
}
const debtMap=(d,side,date=today())=>pack(d.debts.filter(b=>b.side===side),b=>debtState(d,b,date).rem);
function worth(d,date=today()){return combine([ledger(d,date).total,1],[debtMap(d,'owed',date),1],[debtMap(d,'owe',date),-1])}
function report(d,lo,hi){
 let rows=d.tx.filter(t=>t.date>=lo&&t.date<=hi);
 let income=pack(rows,t=>flow(t)[0]),expense=pack(rows,t=>flow(t)[1]),balance=combine([income,1],[expense,-1]);
 return {rows,income,expense,balance}
}
const pos=n=>Number.isSafeInteger(n)&&n>0&&n<=moneyLimit;
const int=(n,max=36500)=>Number.isInteger(n)&&n>0&&n<=max;
const pct=n=>Number.isFinite(n)&&n>=0&&n<=100&&Math.abs(n*100-Math.round(n*100))<1e-6;
const str=v=>typeof v==='string'&&v.trim().length>0&&v.length<=500;
function validateStored(d,now=today()){return validate(d,now,d)}
function validate(d,now=today(),previous=null){
 // A normal edit may retain an archived currency only in its original field.
 const restored=d===previous,prior={};
 function before(key,id){
  if(!previous)return;
  prior[key]??=new Map(previous[key].map(o=>[o.id,o]));
  return prior[key].get(id)
 }
 const cur=(item,key,field='c')=>activeCurrency(item[field])||
  (retired.has(item[field])&&(restored||before(key,item.id)?.[field]===item[field]));
 check(d&&Object.getPrototypeOf(d)===Object.prototype&&Object.keys(withAppearance(d)).sort().join()===Object.keys(fresh()).sort().join());
 check(d.version===1&&['light','dark','system'].includes(d.theme)&&pct(d.tax));
 check(!Object.hasOwn(d,'gradient')||typeof d.gradient==='string'&&Object.hasOwn(gradients,d.gradient));
 check(!d.rateDay||validDay(d.rateDay));
 for(let [c,r] of Object.entries(d.rates))check(validRate(r)&&(quotes.includes(c)||(retired.has(c)&&previous?.rates[c]===r)));
 for(let k of ['sources','cats'])check(Array.isArray(d[k])&&d[k].length>0&&d[k].every(str));
 let ids=new Set();
 for(let k of ['accounts','firms','props','debts','bills','tx']){
  check(Array.isArray(d[k]));
  for(let o of d[k]){
   check(typeof o.id==='string'&&/^[a-zA-Z][a-zA-Z0-9]{0,80}$/.test(o.id)&&!(o.id in Object.prototype)&&!ids.has(o.id));ids.add(o.id);
   if(k!=='tx')check(str(o.name),'Vyplň názov.');
   if(o.note!=null)check(typeof o.note==='string'&&o.note.length<=1000);
  }
 }
 check(d.accounts.length>0);
 for(let a of d.accounts)for(let [c,v] of Object.entries(a.open))check((activeCurrency(c)||retired.has(c)&&(restored||before('accounts',a.id)?.open[c]===v))&&(pos(v)||v===0));
 for(let p of d.props)check(lookup(d.firms,p.firm)&&cur(p,'props'),'Vyber prop firmu a menu.');
 for(let b of d.bills){
   check(['priv','biz'].includes(b.kind)&&cur(b,'bills')&&lookup(d.accounts,b.a)&&pos(b.n)&&validDay(b.start)&&(!b.stop||validDay(b.stop)));
   check(['month','days','once'].includes(b.mode));
   if(b.mode==='month')check(b.start===month(b.start)&&int(b.from,31)&&int(b.until,31)&&b.until>=b.from,'Dni platby musia byť v poradí od 1 do 31.');
   else check(int(b.span)&&int(b.every)&&b.span<=b.every,'Okno platby nemôže byť dlhšie než interval.');
 }
 for(let b of d.debts){
   check(cur(b,'debts')&&validDay(b.start)&&b.start<=now&&(pos(b.n)||b.n===0)&&str(b.person)&&['owe','owed'].includes(b.side)&&Array.isArray(b.rules));
   for(let r of b.rules)check(validDay(r.first)&&r.first>=b.start&&pos(r.n)&&int(r.every)&&(!r.stop||validDay(r.stop)),'Skontroluj začiatok a interval navyšovania.');
 }
 let used=new Set(),moved=new Map();
 for(let t of d.tx){
   if(t.prop!=null)check(lookup(d.props,t.prop));
   if(t.to!=null)check(cur(t,'tx','to'));
   if(t.occ!=null)check(typeof t.occ==='string');
   check(typeof t.k==='string'&&Object.hasOwn(types,t.k)&&cur(t,'tx')&&validDay(t.date)&&t.date<=now,'Pohyb musí mať platnú menu a dátum najneskôr dnes.');
   check(t.k==='sale'?Number.isSafeInteger(t.n)&&Math.abs(t.n)<=moneyLimit:pos(t.n));
   check(!t.a?['roll','add'].includes(t.k):!!lookup(d.accounts,t.a),'Vyber účet.');
   check(t.kind==='biz'||t.kind==='priv');
   if(t.invoice!==undefined)check(has(t)&&validInvoice(t.invoice),'Neplatný stav faktúry pri pohybe.');
   if(t.k==='sale'){
    check(['Bazoš','Willhaben','Iné'].includes(t.origin)&&str(t.name)&&pos(t.price)&&pos(t.share)&&t.share<=t.price,'Tvoj podiel nesmie presiahnuť cenu predaja.');
    check(Array.isArray(t.costs)&&t.costs.every(z=>str(z.name)&&pos(z.n))&&t.n===t.share-t.costs.reduce((s,z)=>s+z.n,0),'Pri každom náklade zadaj dôvod aj sumu.');
   }
   if(t.k==='in')check(str(t.source),'Doplň, kto ti zaplatil.');
   if(t.k==='out')check(str(t.cat)&&str(t.name),'Doplň, na čo si minul peniaze.');
   if(t.k==='tax')check(str(t.name),'Napíš účel čerpania rezervy.');
   if(['pay','fee','refund'].includes(t.k))check(lookup(d.props,t.prop),'Vyber tradingový účet.');
   if(t.k==='pay')check(pct(t.pct),'Rezervu zadaj od 0 do 100 %.');
   if(t.payout!=null){
    let p=lookup(d.tx,t.payout);
    check(t.k==='move'&&p?.k==='pay'&&p.c===t.c&&p.a===t.a&&p.date<=t.date,'Pri tomto payoute je naviazaný prevod. Skontroluj účet, dátum a menu.');
    let n=(moved.get(p.id)||0)+t.n;
    check(n<=p.n-reserve(p),'Z payoutu už bola časť prevedená. Prevod presahuje zostávajúcu voľnú časť.');
    moved.set(p.id,n);
   }
   if(t.k==='move')check(lookup(d.accounts,t.b)&&cur(t,'tx','to')&&pos(t.got)&&(t.c!==t.to||t.a!==t.b&&t.got===t.n),'Pri rovnakej mene vyber dva rôzne účty a rovnakú sumu.');
   if(['bill','roll'].includes(t.k)){
    let [id,day]=String(t.occ).split('_'),b=lookup(d.bills,id);
    check(b&&validDay(day)&&schedule(b,day,day)[0]?.id===t.occ&&!used.has(t.occ)&&t.c===b.c&&t.n===b.n,'Platba už je vybavená alebo sa zmenil jej termín.');
    used.add(t.occ);
   }else check(!t.occ);
   if(['roll','add','repay'].includes(t.k)){
    let b=lookup(d.debts,t.debt);check(b&&b.c===t.c&&b.start<=t.date&&(t.k!=='roll'||(b.side==='owe'&&!t.a)),'Skontroluj menu a dátum vzniku dlhu.');
   }else check(!t.debt);
 }
 ledger(d,now,true);
 for(let b of d.debts)debtState(d,b,now,true);
 return d;
}
return {gradients,withAppearance,has,invoiceLabels,invoiceState,setInvoices,payoutLeft,currencies,quotes,activeCurrency,rateURL,readRates,setRates,types,uid,copy,fresh,pad,iso,today,plus,days,month,shift,end,dayOf,week,validDay,lookup,cents,check,flow,lump,pack,combine,eur,reserve,sorted,ledger,schedule,occurrences,countGrowth,growth,debtState,debtMap,worth,report,validate,validateStored};
})();
if(typeof module!=='undefined')module.exports=Core;
