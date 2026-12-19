// 改自 Nice to Meet You, Wuhan 的“一句话找下一站”及 reception.mjs。
// 只把时间、兴趣、否定和节奏用于排站。历史内容始终来自 tour，不让路线估计变成史实。
(() => {
'use strict';
const {places,blockedQuestion}=window.tour;
const get=id=>places.find(x=>x.id===id);
// Same local street graph for route ordering, timing and the exported slide.
const leg=window.walkLeg=(a,b)=>{
 const [length,path]=walkData.legs[[a,b].sort().join('-')];
 return {length,path:a<b?path:[...path].reverse()}
};
const themes={
 rail:['铁路','Railways',/火车|铁路|铁道|列车|火车站|车站|机车|蒸汽|铁轨|铁道迷|轨道交通|交通史|train|rail|locomotive/i,['station','zhan'],['ping','power']],
 bank:['银行','Banks',/银行|金融|钱庄|钱币|金库|汇丰|bank|financ|money|hsbc/i,['hsbc','library'],['ping','bag']],
 trade:['商贸','Trade',/贸易|生意|货运|港口|外贸|商贸|商人|茶叶|茶商|茶道|口岸|商埠|码头|商战|商界|茶文化|租界|trade|commerce|merchants?|tea\b|port\b/i,['bag','ping','hsbc','library'],['station']],
 engineer:['工业','Industry',/工业|工厂|厂房|电力|路灯|打包|科技|技术|工程|industry|industria|engineering|electric|factory/i,['ping','power','zhan','station'],['bag']],
 family:['亲子','Family',/亲子|绘本|图书|儿童|孩子|亲子|少儿|带娃|小孩|阅读|小朋友|读书|连环画|kids?|family|child|books?|comics?/i,['library','station','power'],['ping','zhan']],
 history:['红色记忆','Revolutionary history',/革命|红色|会议|中共|工运|工会|党史|红色历史|revolution|meeting|trade union/i,['aug','central','union'],['power']],
 building:['建筑细节','Architecture',/建筑风格|拍照|摄影|红砖|砖墙|院子|古典|西式|建筑设计|老洋房|外墙|外观|立面|楼房|拱窗|塔堡|建造|architecture|design|photo|brick/i,['bag','zhan','station','ping'],['hsbc']],
 reuse:['老楼新用','New lives',/改造|变身|变化|再利用|活化|新用途|再生|更新|reuse|repurpos|restor/i,['library','ping','power','bag'],['zhan']],
 river:['江边','By the river',/江滩|沿江|江景|江边|长江|滨江|江畔|洪水|水运|river|waterfront/i,['hsbc','ping','bag'],['station']],
 classic:['老汉口','Old Hankou',/(?:随便|经典|随心|都行|随意|第一次|初来|精华|classic|first time|surprise me)/i,['bag','ping','hsbc','zhan'],['power','library']]
};
window.walkThemes=names=>Object.values(themes).filter(a=>names.includes(a[0]));
const number=raw=>{
 if(!raw)return 0;
 const s=raw.replace(/[两俩]/g,'二').replace('〇','零');
 if(/^\d+(\.\d+)?$/.test(s))return Number(s);
 const n=c=>'零一二三四五六七八九'.indexOf(c);
 let sum=0,part=0;
 for(const c of s){
  if(c==='百'||c==='十'){sum+=(part||1)*(c==='百'?100:10);part=0}
  else if(n(c)>=0)part=part*10+n(c);
 }
 return sum+part
};
function timeOf(text){
 const q=text.toLowerCase().replace(/\b(one|two|three|four|five|six|an?)\b/g,s=>({one:1,two:2,three:3,four:4,five:5,six:6,a:1,an:1}[s]))
   .replace(/(\d+) and (?:1 )?half hours?/g,'$1.5 hours').replace(/half (?:1 )?hour/,'30 min')
   .replace(/([一两二三四五六七八九十百零\d.]+)\s*个?半\s*(?:小时|钟头)/g,'$1小时30分钟')
   .replace(/(\d+|[一两二三四五六七八九十]+)\s*个?(?:小时|钟头)半/g,'$1小时30分钟')
   .replace(/半(?:个)?(?:小时|钟头)/g,'30分钟').replace(/一刻钟/g,'15分钟');
 const span=q.match(/([零一二两三四五六七八九十\d]{1,3})(?:[:点时])(\d{1,2}|半)?\s*(?:到|至|[-~—])\s*(?:下午|上午|中午|晚上)?\s*([一二两三四五六七八九十\d]{1,3})(?:[:点时])(\d{1,2}|半)?/);
 if(span){
   const m=t=>t==='半'?30:number(t);
   let d=(number(span[3])-number(span[1]))*60+m(span[4])-m(span[2]);
   if(d<0)d+=720;
   return d;
 }
 const h=q.match(/([零一两二三四五六七八九十百\d.]+)\s*(?:个)?(?:小时|钟头|hours?|hrs?\b|h\b)/);
 const m=q.match(/([零一两二三四五六七八九十百\d]+)\s*(?:分钟|分(?!别|行|钟楼)|minutes?|mins?\b)/);
 if(h||m)return Math.round(number(h?.[1])*60+number(m?.[1]));
 if(/半天|半日|一上午|一个?下午|一早上|half[\s-]*(?:1\s*)?day|morning|afternoon/.test(q))return 180;
 if(/一天|一整天|全天|all day|full day/.test(q))return 360;
 return null
}
function countOf(q){
 const s=q.replace(/三四|3[、-]?4/g,'四').replace(/两三|二三|2[、-]?3/g,'三')
  .replace(/\b(one|two|three|four|five|six)\b/gi,x=>({one:1,two:2,three:3,four:4,five:5,six:6})[x.toLowerCase()]);
 const m=s.match(/([一二两三四五六七八九十俩\d]+)\s*(?:座|栋|站(?!房|台)|处|个(?:地方|点|景点|位置|建筑|故事|去处|站)|幢|stops?|landmarks?|places?|buildings?|sites?)/i);
 return m?number(m[1]):null
}

function shortest(ids){
 let best,dist=Infinity;
 function walk(path,left,d){
  if(!left.length&&d<dist-1e-6){best=path;dist=d}
  for(const id of left)walk([...path,id],left.filter(x=>x!==id),d+(path.length?leg(path[path.length-1],id).length:0))
 }
 walk([],ids,0);
 return {stops:best.map(get),walk:Math.ceil(dist/65)}
}
window.planWalk=(q,previous)=>{
 if(blockedQuestion(q.replace(/路线|怎么走|route/gi,'')))return;
 const exact=places.find(x=>q.trim()===x.zh||q.toLowerCase().trim()===x.en.toLowerCase());
 if(exact)return {stops:[exact],budget:15,total:15,walk:0,chosen:[],related:new Set()};
 const minutes=timeOf(q),n=countOf(q);
 const intent=/推荐|安排|想看|想听|想去|喜欢|行程|顺路|路线|感兴趣|换成|逛|带我|only|interested|like |recommend|itinerary|tour|route/i.test(q);
 if(!intent&&minutes===null&&n===null&&(/哪年|何时|什么时候|为什么|[?？]|怎么|谁|几个|多少|讲讲|哪里|what|when|where|why|how|tell me/i.test(q)||previous&&!Object.values(themes).some(a=>a[2].test(q)&&q.length<=4)))return;
 const exclude=new Set();
 const clean=q.replace(/(?:不想|不要|不看|不喜欢|避开|排除|不去|不听|skip |no |avoid )([^，,。；、 ]{1,12})/gi,(_,s)=>{
  for(const a of Object.values(themes))if(a[2].test(s))a[3].forEach(i=>exclude.add(i));
  return ''
 });
 const chosen=Object.values(themes).filter(a=>a[2].test(clean));
 if(!chosen.length&&/老建筑|老房子|老街|老楼/.test(clean)&&intent)chosen.push(themes.building);
 if(!chosen.length){
  if(minutes===null&&!n&&!/推荐|随便|行程|路线|tour|route/i.test(q))return;
  chosen.push(...(previous?.chosen||[themes.classic]))
 }
 const budget=minutes??previous?.budget??180;
 const strict=/只(?:想)?(?:听|去|看|要|逛)|\bonly\b(?!\s*(?:have|half|\d))/i.test(clean)&&!n;
 const cap=Math.min(4,n|| (budget>=120?4:budget>=60?3:2));
 const ids=[],related=new Set();
 for(let i=0;i<4;i++)for(const a of chosen){
  const x=a[3][i];if(x&&!exclude.has(x)&&!ids.includes(x))ids.push(x)
 }
 if(!strict)for(const a of chosen)for(const x of a[4])if(!ids.includes(x)&&!exclude.has(x)){ids.push(x);related.add(x)}
 
 const stay=/少走|慢慢|老人|轻松|slow/i.test(q)?25:15;
 for(let size=cap;size>0;size--){
  // Prefer the highest ranked combination that fits the time available.
  for(let mask=1;mask<1<<ids.length;mask++){
   const options=ids.filter((x,i)=>mask&(1<<i));
   if(options.length!==size)continue;
   const plan=shortest(options),total=stay*options.length+plan.walk;
   if(total<=budget||size===1)return {...plan,budget,total,related,chosen};
  }
 }
};
})();