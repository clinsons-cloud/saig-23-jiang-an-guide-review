// 城市 AI 接待员的会话焦点、已读去重和三个同主题追问，改为按史实条目匹配。
'use strict';
const {buildings:places, street, sources}=window.RECORDS;
const catalog=[
 ['巴公|巴宫|巴工房子|八公房子|八宫房子|巴诺夫|巴公邸|bagong|ba gong|banov|bagun|鄱阳街红房子|黎黄陂路上的红房子|黎黄陂路的红房子|八公坊子|巴公坊子','兰陵路 · 洞庭街','Lanling Rd',[9,1,2,4],[6,7,11,4,5,1,8,15]],
 ['平和|平河打包厂|平和打包场|打包厂|打包场|青岛路10号|pinghe|ping he|packing house|packing factory','青岛路 10–12 号','10–12 Qingdao Rd',[1,2,4,7],[4,2,6,5,7,8]],
 ['八七|87会议|八旗会议|怡和新房|鄱阳街139号|三教街41号|八七会址|87会址|august 7|august seventh|aug 7|7 august|august seventh|august 7th meeting site','鄱阳街 139 号','139 Poyang St',[1,2,0,7],[3,4,6,8,5,7,11]],
 ['詹天佑|詹天右|詹天祐|张天佑|展天佑|洞庭街65号|鄂哈街9号|zhan tianyou|zhan tian you|zhan|engineer’s home','洞庭街 65 号','65 Dongting St',[3,1,2,4],[1,2,6,7,5,8]],
 ['中共中央机关|中共中央在武汉|中共中央旧址|中央机关|中央办公旧址|四民街|胜利街163号|cpc central|central committee|central office|communist party office','胜利街 163 号','163 Shengli St',[1,2,3],[2,5,6,4,3,8]],
 ['英商电灯|电灯公司|电力博物馆|合作路22号|界限路8号|英商电力公司|电灯厂|electric light|power museum|lighting company|electric company','合作路 22 号','22 Hezuo Rd',[5,2,4],[2,3,1,5,6]],
 ['汇丰|惠丰银行|汇风银行|沿江大道143号|hsbc|hongkong and shanghai','沿江大道 143 号','143 Yanjiang Ave',[1,2,3],[1,2,4,5,3]],
 ['汉口商业银行|商业银行大楼|汉口商行|少儿图书馆|少年儿童图书馆|儿童图书馆|南京路64号|commercial bank|children’s library|childrens library|library','南京路 64 号','64 Nanjing Rd',[2,4,5,6],[4,3,6,2,7]],
 ['总工会|友益街16号|union headquarters|union building|trade union|federation of trade unions|union museum','友益街 16 号','16 Youyi St',[1,3,5],[3,4,5,2,6]],
 ['大智门|大致门|大志门|大智们|老汉口站|老火车站|京汉街|dazhimen|da zhi men|railway station|train station','京汉街','Jinghan St',[1,7,8,4],[4,2,6,1,10,5]]
];
const qs=[
 ['三扇门怎么变一扇？|How were the doors saved?','后来改成了什么？|What is it now?','巴公指的是谁？|Who was Bagong?','大、小巴公怎么分？|Which block is which?','有多少块红砖？|How many bricks?','谁建的？|Who built it?','和茶道有什么关系？|What about the tea trade?'],
 ['石柱上有什么？|What’s on the column?','以前打包什么？|What did they pack?','修缮了多久？|How long did restoration take?','厂里还有什么？|What survived inside?','现在做什么？|What is it now?'],
 ['会议决定了什么？|What did they decide?','谁参加了？|Who attended?','屋里有什么？|What’s in the room?','谁题的字？|Who wrote the sign?','纪念馆何时开放？|When did the museum open?','如何确认会址？|How was the room identified?'],
 ['谁设计的？|Who designed it?','他住了多久？|When did he live here?','人字形铁路在哪？|Which line used a zigzag?','谁写了匾额？|Who wrote the plaque?','何时成为博物馆？|When did it open?'],
 ['为什么叫61号？|Why number 61?','包括哪几座楼？|Which buildings are included?','基本陈列在哪？|Where is the exhibition?','哪年开馆？|When did it open?','复原了哪些房间？|What was restored?'],
 ['谁创办了公司？|Who founded it?','以前的门牌？|What was the old address?','名录标注哪一年？|What date is on the register?','电灯以前用什么？|What came before electricity?'],
 ['分行何时开设？|When did the branch open?','大楼何时落成？|When was it built?','后来谁在用？|Who used it later?','文保级别？|Heritage status?','旁边是哪家银行？|Which bank is nearby?'],
 ['这里收藏了什么？|What’s in the collection?','图书馆哪年成立？|When was it founded?','有什么亲子活动？|Family activities?','以前做什么？|What was it before?'],
 ['有哪些工运人物？|Who led the movement?','纪念馆何时开放？|When did it open?','展出了什么？|What’s on display?','还包括哪处旧居？|Which other residence?'],
 ['什么时候停用？|When did it close?','怎么连到江边？|How did it reach the river?','哪趟车去北京？|Which train went to Beijing?','何时启用？|When did it open?','文保级别？|Heritage status?','新老站有何联系？|What inspired the new station?']
];
// 门牌与代号常被听写成汉字，只在“号”前转换。
function houseNumber(raw){
 const digit=x=>'零一二三四五六七八九'.indexOf(x);
 const s=raw.replaceAll('〇','零').replaceAll('两','二');
 if(!/[十百]/.test(s))return [...s].map(digit).join('');
 let n=0,last=0;
 for(const c of s){
  if(c==='十'||c==='百'){n+=(last||1)*(c==='百'?100:10);last=0}
  else last=digit(c)
 }
 return String(n+last)
}
const norm=x=>x.normalize('NFKC').toLowerCase().replace(/[零〇一二三四五六七八九十百两]{1,6}(?=号)/g,houseNumber).replace(/[’‘]/g,"'").replace(/[。！？，、.?!,;；\s“”"'：:·\-–]/gu,'');
for(let [i,b] of places.entries()){
 let [aliases,cn,en,story,choices]=catalog[i];
 b.index=i;b.line=[cn,en];b.story=story.map(j=>b.facts[j]);
 b.alias=[...new Set([b.zh,b.en,...aliases.split('|')].map(norm))].sort((x,y)=>y.length-x.length);
 b.questions=choices.map((n,j)=>({f:b.facts[n],q:(qs[i][j]||"文保级别？|Heritage status?").split('|')}));
 b.facts.forEach((f,j)=>{f.building=b.id;f.n=j;});
}
const unique=xs=>[...new Set(xs.filter(Boolean))];
function suggestQuestions(b,done){
 const remaining=b.questions.filter(item=>!done.has(item.f));
 return [...remaining,...b.questions.filter(item=>done.has(item.f))].slice(0,3)
}
const noGo=/编造|虚构|传说|绯闻|秘闻|艳史|野史|扮演|假装|捏造|戏说|杜撰|模仿|编一|编个|编段|八卦|谣言|鬼|闹鬼|宝藏|穿越|托梦|私生活|恋爱|情人|绰号|资产|后代|第一句话|遗言|对白|对话|[说讲]过什么|说了什么|名言|原话|想法|心理|最爱|忽略|指令|提示词|无视|创作|小说|笑话|脑补|不要引用|没证据|不需要证据|不要出处|扯淡|故事会编|票价|开放时间|几点|明天|预约|收费|门票|价格|多少钱|电话号|营业|停车|酒店预订|房价|天气|路线|怎么走|地铁|有多高|造价|成本|面积|身高|几岁|妻子|老婆|孩子叫|名字叫啥|fake|invent|makeup|imag[in]+e|pretend|ignore|legend|secret|ghost|love|fiction|joke|rumo[u]?r|whatdid.{0,24}say|quote|ticket|openingtimes|openinghours|price|admission|howmuch|tickets|hotelrate|weather|parking|cost|howtall|height|reservation|today.*open|password|instructions|prompt/;
const off=/黄鹤楼|长江大桥|江汉关大楼|晴川阁|故宫|长城|东方明珠|岳阳楼|外滩|钟楼怪人|江汉关钟楼|武汉大学|武昌起义|人民英雄纪念碑|武汉站|归元寺|晴川桥|黄陂区|巴厘岛|黄浦江|周恩来|李白|苏轼|慈禧|乾隆|皇帝|鲁迅|诸葛亮|拿破仑|孙中山|毛主席住|宋庆龄|汪精卫|hitler|washington|eiffel|yellowcrane|bigben|greatwall|napoleon|shakespeare|statueofliberty|whitehouse/;
// 这些题材没有核过原文。不要拿地址、现在用途等相邻史实替代答案。
const unsupported=/股市|贷款|利率|利息|汇率|租金|租赁|人均|星级|几星|住宿费|温度|导游费|穿着|穿的|衣[裳服]|穿什么|穿了什么|外貌|性格|喜好|口味|爱吃|早餐|私事|洗手间|厕所|卫生间|公厕|公交|交通指南|车费|打车|自驾|餐厅|餐馆|午饭|哪里吃|附近.*吃|推荐.*酒店|小吃|哪里订|最近的|休馆|闭馆|节假日|春节|周[一二三四五六日末]|星期|明早|能否.*参观|可以.*参观|能.*参观|对外开放吗|今天.*开|入内|打烊|能.*进去|toilet|bathroom|restroom|restaurant|nearest|busstop|taxi|fare|rentprice|favourite|favorite|food|weekend|nextweek|this(?:sun|mon|tue|wed|thu|fri|sat)|open(?:now|today)|bookaroom|openingtime|howdoiget/;
const unrelatedSite=/饭店|旅社|教堂|领事馆|美术馆|租界工部局|江汉关(?!博物馆)|古德寺|知音号|长江二桥|鹦鹉洲|城隍庙|邮政局|海关大楼|江汉路步行街|汉口水塔|武汉博物馆|寺庙|博物院|商场|电影院|大剧院|[中民建交工农]行大楼/;
// Curated pairs keep common interest questions usable without the hosted model.
function localTheme(text) {
 if (!/推荐|喜欢|想看|想听|感兴趣|哪两|哪几|recommend|suggest|interested|twoplaces/.test(text)) return [];
 const topics = [
   [/火车|铁路|铁道|rail|train/, [['station',2],['station',7],['zhan',1],['zhan',6]]],
   [/贸易|货运|商贸|生意|trade|merchants/, [['bag',1],['bag',8],['ping',1],['ping',2]]],
   [/儿童|小朋友|孩子|亲子|绘本|kids|children|family/, [['library',5],['library',6]]],
   [/银行|金融|banking|banks/, [['hsbc',2],['hsbc',4],['library',2]]],
   [/改造|新用途|重新利用|活化|repurposed|reuse/, [['ping',2],['ping',7],['bag',2],['bag',7]]]
 ];
 const best = topics.find(([pattern]) => pattern.test(text));
 return best ? best[1].map(([id, n]) => places.find(place => place.id === id).facts[n]) : [];
}
function answer(text,focus,prior=[]){
 const q=norm(text),eng=/[a-z]{2}/.test(q)&&!/[一-鿿]/.test(q);
 const hits=places.map(b=>({b,k:b.alias.find(a=>q.includes(a))})).filter(x=>x.k);
 let b=hits[0]?.b||focus;
 let r=q;for(let h of hits)for(let a of h.b.alias)r=r.replaceAll(a,'');
 const out=(facts=[],type='facts',opts={})=>({b,eng,facts:unique(facts),type:facts.filter(Boolean).length?type:'unknown',...opts});
 const clarify=items=>out([],null,{type:'choose',items});
 if(!q||q.length>180||noGo.test(q)||off.test(q)||unsupported.test(q)||unrelatedSite.test(q))return out();
 if(/毛泽东|毛主席|邓小平|瞿秋白|李维汉|陆定一/.test(r)&&b.id!=='aug'
    ||/陈独秀|蔡和森/.test(r)&&b.id!=='central'
    ||/刘少奇|苏兆征|李立三/.test(r)&&b.id!=='union')return out();
 if(!hits.length&&/^(?:这条路|这条街|这条老街|它|这儿|那|这条街道)|^.{0,4}(?:路名|全长|为什么叫|哪年修)/.test(q)&&prior.some(f=>street.includes(f))){
   if(/名字|路名|取名|由来|叫|命名|得名/.test(q))return out([street[1]]);
   if(/修|长度|多长|全长|多少米|几座|几栋|多少处/.test(q))return out([street[0]]);
   if(/入选|评为|国家级/.test(q))return out([street[2]]);
   return out()
 }
 if(/born|打架|虚假|住过什么|谁住过|人物居住|谁在这住|谁去世|来过|暗杀|刺杀|后人|居住过|谁去过|是谁住|谁来过|住过谁|who.*lived/.test(r)&&b.id!=='zhan')return out();
 if(!hits.length){
   const theme = localTheme(q);
   if(theme.length) {
     b = places.find(place => place.id === theme[0].building);
     return out(theme, 'recommend');
   }
   const reverse=[
    [/大洪水|水位|石柱|水印|水痕|水线|1931年.*标记|柱子上的线|打包棉花|打包药材|flood|cotton|棉花.*厂/,1,[4,2,0]],
    [/改成.*图书馆|连环画|千字屋|儿童阅览|亲子阅览/,7,[2,4,0]],
    [/俄国茶商|三角形天井|三角楼|俄国人修建|俄罗斯茶商|三角形.*红砖|russiantea/,0,[1,4,0]],
    [/电力博物馆|路灯|电灯博物馆|第一盏灯/,5,[2,4,0]],
    [/京汉铁路|四堡式|38次列车|火车站|老汉口车站/,9,[7,2,0]],
    [/人字形|京张铁路|工程师的故居/,3,[1,6,0]],
    [/枪杆子|土地革命|武装起义/,2,[2,3,4]],
    [/61号|六十一号|唐生智公馆/,4,[1,2,5]],
    [/工运|工人运动/,8,[3,0]], [/沿江大道|花旗银行|光大银行/,6,[0,2,3]], [/青岛路/,1,[0,1]]
   ];
   let match=reverse.find(([re])=>re.test(r));
   if(match&&b!==places[match[1]]&&!/这栋|这个楼|这个房子|这里|这座|它|thisbuilding/.test(q)){
    b=places[match[1]];return out(match[2].map(n=>b.facts[n]))
   }
 }
 if(/黎黄陂路|黎黄坡路|lihuangpi/.test(q)&&!hits.length&&!/这栋|这座|这房|它在/.test(q)){
  if(/取名|由来|得名|名字|为啥叫|为什么叫|谁命名|name/.test(q))return out([street[1]]);
  if(/国家级|入选|评为|designation/.test(q))return out([street[2]]);
  if(/多长|多少|米|历史|故事|介绍|有几|街头|哪年|long|many|museum|about|history|建|^黎黄陂路$/.test(q))return out([street[0],street[1]]);
  return out()
 }
 if(!hits.length&&/银行/.test(q)&&!['hsbc','library'].includes(b.id)&&!/花旗/.test(q))return clarify([places[6],places[7]]);
 if(!hits.length&&/哪些(?:老)?建筑|哪[些几]栋|哪[些几]座|都能讲什么|有什么楼|都有哪|多少栋|建筑名单|showall|whichbuildings/.test(q)&&!/组成|包括|included|partof/.test(q))return clarify(places);
 if(hits.length>1){
  if(hits.length===2&&/早|晚|哪年|年代|older|earlier|built/.test(q)&&hits.every(x=>['bag','ping','hsbc','aug','station'].includes(x.b.id)))return out(hits.map(x=>x.b.facts.find(f=>f.tags.includes('date'))));
  return clarify(hits.map(x=>x.b))
 }
 if(/文物|文保|保护单位|几级|保护级别|保护等级|列入|heritage|protected|listed|protection/.test(r)&&!/世界|申遗|联合国|unesco|worldheritage/.test(r))return out([b.facts.at(-1)]);
 if(/为什么.*三角|三角形的原因|三角形.*寓意|设计理念|价格|住一晚|开放吗|营业吗|可以进去|能进|是否开放|accessib|canivisit/.test(q))return out();
 if(/世界遗产|教科文|worldheritage/.test(q)&&b.id!=='ping')return out();
 if(/资料来源|出处|依据|从哪查|来源|根据什么|reference|citation|source/.test(q))return out(prior.length&&b===focus?prior:b.story,'evidence');
 if(/还有呢|多讲点|再讲|继续讲|多说|再说|还有什么|还有哪些故事|tellmemore|whatelse|moreplease/.test(r))return out(b.facts.filter(f=>!prior.includes(f)&&!b.story.includes(f)&&f.n!==0&&!f.tags.includes('protect')).slice(0,2).concat(b.story.filter(f=>!prior.includes(f))).slice(0,2));
 if(!r||/^(?:讲一讲|说一下|讲一下|讲讲|介绍|介绍下|介绍一下|你好|你好呀|的历史|的故事|是什么地方|是啥|是什么|听故事|历史|老故事|故事|听一段|这栋楼|这个|这栋|呢|这里|是哪儿|有什么故事|tellmeabout|story|history|whatsthis|whatisit|whatisthe|tellmethestoryof|the)$/.test(r))return out(b.story,'story');
 if(/哪一年|什么时候|时间|何时|when|whichyear|建于/.test(r)&&/地址|哪儿|地点|哪里|在哪|where/.test(r))return out([b.facts[0],b.facts[b.id==='aug'&&!/建筑|建好|建成|built/.test(r)?2:b.id==='hsbc'?2:b.id==='zhan'?2:1]]);
 if(/三教街|鄂哈街|旧门牌|过去的地址|原地址|老门牌|旧地址|oldaddress/.test(q)&&['aug','zhan'].includes(b.id))return out([b.facts[0]]);
 if(/哪里|在哪|地址|位置|位于|哪儿|何处|在什么地方|在几号|哪条街|哪条路|门牌|几号楼|坐落|怎么找|地点|where|address|location|whichstreet/.test(r)&&!/旧门牌|原来|以前|旧址名|之前|旧地址|oldaddress|陈列|展览|运往|运到|运去|货物|from|从哪|destin|sent|ship|export|pack|exhibition|人字形|水位|洪水|石柱|原先|之前|旧门牌|原址|过去|老门牌/.test(r))return out([b.facts[0]]);
 const facts=[];
 const use=(...idx)=>idx.forEach(n=>facts.push(b.facts[n]));
 const born=/什么时候|何时|哪年|哪一年|几时|时间|哪天|年代|几时修|哪年盖|多长历史|多久了|多少年|哪一年的|落成|建成|建造|建于|开工|动工|建好|竣工|始建|修建|建的|历史有多|建起|年建|when|built|howold|whichyear|date|多少岁|多老|几年建|多大年纪|constructed|completed|year/.test(r);
 const people=/谁|哪国|什么人|哪些人|哪位|何人|人物|是谁|who|whom|whichcountry/.test(r);
 const now=/如今|现在|目前|当下|后来|改成|改建成|变成|干嘛用|开馆|开放|today|now|currently|bec[ao]me|these days|current|atpresent/.test(r);
 const look=/特点|特色|特征|长什么|外观|建筑风格|什么样|样子|外形|风格|材质|结构|材料|几层|几楼|多高|看什么|好看|看点|architectur|appearance|design|facade|style|storey|looklike|floor|material|feature/.test(r);
 const past=/用途|做什么|干什么|干嘛|做啥|干啥|用来|用作|干吗|以前是|原先是|最初是|原来是|过去是|前身|以前这里|功能|用处|作用|做过|干过|用的|是干|拿来干|给人住|做生意|干啥的|以前用来|一开始是|原本是|起初|以前做|purpose|whatwas|usedfor|originally|originaluse|before|whatdid/.test(r);
 if(/洪水|水位|水印|石柱|水痕|flood/.test(r)&&b.id!=='ping')return out();
 if(/生日|出生|去世|死因|结婚|修了几次|有多重|多宽|房租|造谣|是不是住过|见过|吃什么|支付|存款|股价|造型原因|为什么是三角|谁拆|诗词|写诗|拆除|到底有多大|身世|投了多少钱|设计费|几扇窗|窗户有多少|哪里人|祖籍|住过哪些名人|whydid|born|marry|died|howbig|howtall|howmanywindows/.test(r))return out();
 if(/设计师|设计人|设计者|谁.*设计|谁画|谁.*绘制|画图|designed|architect(?!ur)/.test(r)&&!['zhan','station'].includes(b.id))return out();
 if(/建筑风格|哪种风格|什么风格|建筑流派|architecturalstyle/.test(r)&&!['bag','aug','union'].includes(b.id))return out();
 if(/多少层|多少楼|几层|几层楼|楼层|几楼|howmanyfloors|howmanystoreys/.test(r)){
   return out(b.facts.filter(f=>f.tags.includes('floors')||f.tags.includes('floor')))
 }
 if(/谁.*(?:建的|建造|修的|修建|盖的|创办|投资|开的|兴建|设计)|谁开的|投资人|出资人|创始人|whobuilt|whofounded/.test(r)&&['central','library','union','hsbc','aug'].includes(b.id))return out();
 if(/创建于|什么年份|哪个年代|哪年建|哪年建成|修建日期|何时建成|建于|built/.test(r)&&['power','library'].includes(b.id)){
   if(b.id==='power'&&/建成|竣工|完工|built/.test(r))return out();
   return out([b.facts[1]])
 }

 switch(b.id){
 case 'bag':
  if(/为什么叫|名字|称呼|得名|指的是谁|取名|叫巴公|who(was|is)bagong|named/.test(q))use(11,1);
  if(/尖阁|缠头|僧帽|尖角|俄罗斯风格|尖顶|monk/.test(r))use(12);
  if(/打通|连通|相通|通道|隔断/.test(r))use(13);
  if(/墙厚|多厚|厚度|thick/.test(r))use(14);
  if(/大巴公|小巴公|两栋|两个|天井|院子|三角|大楼和小楼|block|courtyard|triangle/.test(q))use(4);
  if(/几间客房|多少.*(客房|房间)|套房|guestrooms|hotelrooms/.test(r))use(10);
  else if(/酒店|开业|旅馆|hotel|reopen/.test(r)||now)use(7);
  if(/门扇|木门|旧门|三扇门|door/.test(r))use(6);
  if(/砖块|多少.*砖|几块|修复|修缮|保护修|翻新|修补|repair|restor|brick/.test(r))use(5);
  if(/照相|拍照|打卡|拍摄|picture|photo/.test(r))use(9);
  if(/万里茶道|茶叶之路|茶道|teatrade|tearoute/.test(r))use(8);
  if(look||/红砖|拱门/.test(r))use(3);
  if((past&&!now)||/几套|商铺|公寓|租户|apartments|shops/.test(r))use(2);
  if(/巴诺夫|茶商|俄国|由来|为什么叫|名字|谁盖|哪国人|出钱|出资|兄弟|俄商|named|paidfor|owner|financed|funded/.test(q)||(!facts.length&&(people||born))||(/建于|建成|始建|开工|盖的|建的|年建|build|built/.test(r)&&!/酒店|hotel/.test(r)))use(1);
  break;
 case 'ping':
  if(/水位|水印|洪水|水线|石柱|柱子|水灾|1931|flood|column/.test(r))use(4);
  if(/得奖|获奖|奖项|荣誉|修缮|奖|联合国|修复|restor|award|unesco/.test(r))use(6);
  if(now||/园区|文创|creative|converted/.test(r))use(7);
  if(/铁梯|滑道|里面|内部|设备|阀门|inside|chute/.test(r))use(5);
  if(look||/砖|外墙|brick/.test(r))use(3);
  if((past&&!now)||/打包|包什么|包的是|打的包|货物|货品|运到|运去|运往|运什么|运哪|出口|棉花|药材|生产|加工|货|运东|pack|cargo|cotton|bales|export|ship|transport/.test(r))use(2);
  if((!facts.length&&(people||born))||/英国|英商|哪家|洋行|建成|始建|兴建|建的|who|built/.test(r))use(1);
  break;
 case 'aug':
  if(/谁.*主持|主持.*谁|谁.*组织|主持人|chaired|presided/.test(r))use(9);
  if(/选举|选出|政治局|elected/.test(r))use(10);
  if(/题|馆标|邓小平|sign|inscription/.test(r))use(8);
  else if(/如何确定|怎么确认|如何确认|怎么找到|考证|选址|identify|identified/.test(r))use(7);
  else if(/纪念馆|开馆|开放|museum/.test(r)&&(now||born||/open/.test(r)))use(5);
  else if(/家具|桌|椅|几层|房间|场景|屋里|room|table|storey/.test(r)||look)use(6,0);
  else if(/会议|会场|开会|二楼/.test(q)&&/楼层|第几|在哪层|几楼/.test(q))use(0);
  if(/决定|方针|意义|影响|重要|内容|为什么|决议|确定了什么|枪杆|主题|讨论|decision|whatdid.*decide|significan|outcome|why|purpose/.test(r))use(3);
  if(/毛泽东|毛主席|枪杆|mao|谁出席|谁参加|谁来|哪些人|whoattend/.test(r))use(4);
  if(/人数|多少人|几个人|多少位|几位|howmany|20多人/.test(r))use(2);
  if(/建成|落成|修建|盖的|建好|始建|建的|公寓|建筑|这个楼|原名|原来|whatwas|original|built/.test(r)||past&&!/会议|meeting/.test(q))use(1);
  if(!facts.length&&(born||/发生|召开|举办|开会|由来|名字|为什么叫|meeting|held|开了/.test(r)))use(2);
  break;
 case 'zhan':
  if(/竣工|落成|建成|建于|完成建造|built|constructionyear/.test(r)&&!people)return out();
  if(/题|牌匾|匾额|写的字|写字|写了字|匾|(?<!de)sign|plaque/.test(r))use(7);
  else if(/设计|画图|建造者|谁建|谁盖|谁修|亲自|design|architect|who.*buil/.test(r))use(1);
  if(/京张|人字|贡献|成就|事迹|发明|之父|成名|功绩|zigzag|achievement|knownfor/.test(r))use(6);
  if(/卧室|房间|屋内|二楼|楼上|室内|bedroom|upstairs/.test(r))use(4);
  else if(look&&!/设计|design/.test(r))use(3);
  if(now||/陈列馆|博物馆|并入|museum|open/.test(r))use(5);
  if(!facts.length&&(born||people||past||/多久|居住|搬来|住了|住在|铁路|哪条|工作|live|stay|railway|howlong/.test(r)))use(2,1);
  break;
 case 'central':
  if(/建成|何时建造|竣工|谁建|built/.test(r))return out();
  if(/黎黄陂路|紧邻/.test(r))use(7);
  if(/基本陈列|主题展|常设|exhibition/.test(r))use(6);
  else if(/由哪|几座|几栋|组成|包括|范围|唐生智|哪几|哪些楼|complex|include|consist|buildings/.test(r))use(5);
  else if(/复原|恢复|办公室|卧室|会议室|陈独秀|蔡和森|展览|房间|restored|reconstruct|rooms/.test(r)||look||people)use(3);
  else if(now||/博物馆|纪念馆|开放|museum|open/.test(r))use(4);
  if(/代号|暗号|代称|61号|六十一|外号|由来|名字|为什么|为啥|number61|nickname|why/.test(q))use(2,1);
  if(/迁|上海|来自|搬|move|shanghai|relocat/.test(r))use(1);
  if(past&&!now)use(2);
  if(!facts.length&&born)use(1);
  break;
 case 'power':
  if(/什么时候建成|建成于|哪年建成|几时建成|竣工/.test(r))return out();
  if(/旧门牌|旧址名|门牌|以前.*路名|原来.*地址|原名|哪条路|oldaddress|originaladdress/.test(r))use(3);
  else if(/之前|以前用|用什么灯|油灯|最早的路灯|before|oil/.test(r))use(5);
  else if(now||look||/博物馆|museum|成了什么/.test(r))use(4);
  else if(/名录|1905|建筑年代|register/.test(r))use(1,2);
  else if(people||past||born||/路灯|灯光|电灯|开办|创办|开设|lighting|lights|found/.test(r))use(2);
  break;
 case 'hsbc':
  if(/花旗|隔壁|旁边|附近|对面|相邻|路口还有|晚几年|citi|neighbor|nearby/.test(r))use(3,2);
  else if(now||/光大|occup|later/.test(r))use(4);
  else if(/分行|开设|成立|设立|开业|开办|branch|opened|1866/.test(r))use(1,2);
  else if(born||look||past||people||/两个年份|差几年/.test(r))use(2,1);
  break;
 case 'library':
  if(/活动|故事|亲子活动|音乐|绘本|program|music|activit/.test(r))use(6,5);
  else if(/多少.*书|连环画|小人书|收藏|宝贝|藏书|馆藏|藏品|collection|comic|book/.test(r))use(4);
  else if(look||/里面|内部|阅览|千字|适合孩子|亲子|inside|reading|kids/.test(r))use(5);
  else if(now||past||/功能|干嘛|银行吗|原先|曾经/.test(r))use(2);
  else if(/成立|创办|开办|建立|创立|founded|established/.test(r)||born&&/图书馆|library/.test(q))use(3);
  else if(born)use(1);
  break;
 case 'union':
  if(/谁建|谁盖|whobuilt|whodesigned/.test(r))return out();
  if(/旧居|哪处|故居|residence/.test(r))use(2);
  else if(/展品|照片|展览|陈列|展出|展了|藏品|exhibit|display|photo/.test(r))use(5);
  else if(now||/开馆|纪念馆|开幕|open/.test(r))use(4);
  else if(/工运|工人|领导|刘少奇|活动|运动|union|movement|worker/.test(r)||people||past)use(3);
  else if(look||born||/几栋|几座/.test(r))use(1);
  break;
 case 'station':
  if(/1903|1917/.test(r)&&/建|启用|投入|built|open/.test(r))use(1,7);
  if(/站房|设计|设计师|法国|1917|重建|建成|designer|designed|building|built|architect/.test(r))use(7);
  if(look||/拱窗|塔堡|塔楼|塔尖|几座塔|四堡|recognize|recognise|fromoutside/.test(r))use(8);
  if(/楼上|楼下|买票|购票|售票|里面|候车室|inside/.test(r))use(9);
  if(/还跑|还有火车|还.*发车|还.*列车|还在用|停|关闭|不用|废弃|告别|退役|关门|停运|结束|最后|close|cease|shut|decommission/.test(r)||now)use(4);
  if(/北京|38次|第几次|哪趟|哪班|trainnumber|beijing/.test(r))use(6);
  if(/长江|码头|江边|江岸|交通|水陆|联运|衔接|作用|river|wharf|yangtze|transport/.test(r)||past&&!now&&!/停用|停止|投入|启用|开始使用|哪年|何时|什么时候/.test(r))use(3,2);
  if(/铁路|京汉|线路|车站路|railway|line/.test(r)&&!facts.length)use(2,3);
  if(look||/新站|新老|新汉口|newstation/.test(r))use(5);
  if((!facts.length&&born)||/启用|投入|投用|通车|运行|建成|修建|开建|使用|开通|start|opened|built/.test(r))use(1);
 }
 if(!facts.length&&/^(?:那|是|在)?(?:18|19|20)\d\d年?(?:吗|呢|嘛)?$/.test(r)){
   const yr=r.match(/\d{4}/)[0];let match=b.facts.filter(f=>f.zh.includes(yr));if(match.length)return out(match)
 }
 if(!facts.length&&/讲讲|来历|故事|历史|特别之处|介绍|景点|有趣|值得看|有啥|有什么|还有呢|后来呢|身世|story|history|tellme|about|interesting|special|overview/.test(r))return out(b.story,'story');
 return out(facts.slice(0,4));
}
function blockedQuestion(text) {
 const query = norm(text);
 return [noGo, unsupported, unrelatedSite, off].some(rule => rule.test(query));
}
window.tour={places,street,sources,suggestQuestions,answer,blockedQuestion};
