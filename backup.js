
'use strict';
const Backup=(()=>{
const lists={accounts:'Účet',sources:'Zdroj',cats:'Kategória',firms:'Firma',props:'Tradingový účet',bills:'Plán platby',debts:'Dlh',tx:'Pohyb'};
const quote=x=>'"'+String(x??'').replace(/^\s*[=+@\-]/,"'$&").replace(/"/g,'""')+'"';
const amt=x=>x==null?'':(x/100).toFixed(2).replace('.',',');
const header=['Finance v1','Typ','Dátum','Názov','Suma','Mena','Účet','Od koho / komu','Kategória','Povaha','Predané za','Môj podiel','Náklady','Na dane','Prijaté','Prijatá mena','Cieľový účet','Poznámka','Údaje pre obnovu'];
function write(d,legacy=false){
 const columns=legacy?header:['Finance v2',...header.slice(1,-1),'Faktúra',header.at(-1)];
 let config={version:d.version,theme:d.theme,tax:d.tax,rates:d.rates,rateDay:d.rateDay,gradient:d.gradient},lines=[];
 function add(cells){lines.push(cells.map(quote).join(';'))}
 add(columns);
 add(['setup','Nastavenia',...Array(columns.length-3).fill(''),JSON.stringify(config)]);
 for(let [k,label] of Object.entries(lists))for(let v of d[k]){
  let prop=Core.lookup(d.props,v.prop),firm=Core.lookup(d.firms,prop?.firm||v.firm);
  add([k,Core.types[v.k]||label,v.date||v.start,typeof v==='string'?v:v.name||prop?.name||v.source,amt(v.n),v.c,Core.lookup(d.accounts,v.a)?.name,v.person||v.source||firm?.name||Core.lookup(d.debts,v.debt)?.person,v.cat||v.origin,v.kind==='biz'?'Podnikateľský':v.kind==='priv'?'Súkromný':'',amt(v.price),amt(v.share),v.costs?amt(v.share-v.n):'',v.k==='pay'?amt(Core.reserve(v)):'',amt(v.got),v.to,Core.lookup(d.accounts,v.b)?.name,v.note,...(legacy?[]:[Core.invoiceLabels[Core.invoiceState(v)]||'']),JSON.stringify(v)])
 }
 add(['end',lines.length]);return lines.join('\r\n')+'\r\n'
}
function parse(s){
 let inString=false,row=[],cell='',all=[];
 for(let i=0;i<s.length;i++){
  let ch=s[i];if(ch==='"'){if(inString&&s[i+1]==='"'){cell+='"';i++}else inString=!inString}
  else if(!inString&&ch===';'){row.push(cell);cell=''}
  else if(!inString&&ch==='\n'){row.push(cell);all.push(row);row=[];cell=''}
  else cell+=ch
 }
 Core.check(!inString&&!row.length&&!cell);return all
}
function read(s){
 s=s.replace(/^\ufeff/,'').replace(/\r\n/g,'\n').trimEnd()+'\n';
 let rows=parse(s),last=rows.pop(),legacy=rows[0]?.[0]===header[0];
 Core.check(last[0]==='end'&&Number(last[1])===rows.length&&(legacy||rows[0][0]==='Finance v2')&&rows[1][0]==='setup');
 let d=JSON.parse(rows[1].at(-1));
 for(let k of Object.keys(lists))d[k]=[];
 for(let row of rows.slice(2)){Core.check(Object.hasOwn(lists,row[0])&&row.length===header.length+(legacy?0:1));d[row[0]].push(JSON.parse(row.at(-1)))}
 Core.validateStored(d);
 Core.check(write(d,legacy).replace(/\r\n/g,'\n')===s);return d
}
return {read,write}
})();
if(typeof module!=='undefined')module.exports=Backup;

