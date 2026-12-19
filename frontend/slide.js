// 16:9 PNG generated entirely on the visitor's device.
window.showSlide=function(stops,plan,en){
 const $=id=>document.getElementById(id),t=(a,b)=>en?b:a;
 const c=document.createElement('canvas');c.width=1920;c.height=1080;
 const g=c.getContext('2d'),ink='#123f39',green='#007c69',orange='#c34917',paper='#fcfaf2';
 const legs=stops.slice(1).map((b,i)=>walkLeg(stops[i].id,b.id));
 const route=legs.flatMap(l=>l.path),pins=[route[0],...legs.map(l=>l.path.at(-1))];
 const xs=route.map(p=>p[0]),ys=route.map(p=>p[1]);
 const mid=a=>(Math.max(...a)+Math.min(...a))/2;
 const scale=Math.min(740/Math.max(1,Math.max(...xs)-Math.min(...xs)),754/Math.max(1,Math.max(...ys)-Math.min(...ys)),3);
 const xy=([x,y])=>[595+(x-mid(xs))*scale,528+(y-mid(ys))*scale];
 const meters=legs.reduce((s,l)=>s+l.length,0);
 function box(x,y,w,h,color,r=0){g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
 function txt(s,x,y,size,color=ink,bold=500,max=1100,align='left'){
  g.font=bold+' '+size+'px "PingFang SC","Microsoft YaHei",sans-serif';g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;g.fillText(s,x,y,max)
 }
 function line(points,color,w,dash=[]){
  g.beginPath();points.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.strokeStyle=color;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.setLineDash(dash);g.stroke();g.setLineDash([])
 }
 function badge(x,y,i,r){box(x-r-4,y-r-4,2*r+8,2*r+8,'white',r+4);box(x-r,y-r,2*r,2*r,i===0?ink:green,r);txt(i+1,x,y+1,r*1.24,'white',800,65,'center')}
 box(0,0,1920,1080,paper);box(0,0,1180,1080,'#e5e9dc');
 g.save();g.beginPath();g.rect(0,0,1180,1080);g.clip();
 const roads=walkData.roads.map(([n,h,a])=>[n,h,a.map(xy)]);
 for(const [,h,a] of roads)line(a,'#ccd5c6',[3,11,20][h]);
 for(const [,h,a] of roads)line(a,['#f5f6ec','#fffef9','#fff9dd'][h],[2,9,17][h]);
 const used=new Set(),repeat=[],arrows=[];
 for(const [name,h,a] of roads){
  if(!name||!h||used.has(name))continue;
  for(let i=1;i<a.length;i++){
   const [x,y]=a[i-1],[u,v]=a[i],X=(x+u)/2,Y=(y+v)/2;
   if(X<100||X>1080||Y<106||Y>960||Math.hypot(u-x,v-y)<name.length*20||arrows.some(p=>Math.hypot(p[0]-X,p[1]-Y)<140))continue;
   g.save();g.translate(X,Y);g.rotate(Math.atan2(v-y,u-x)+(u<x?Math.PI:0));txt(name,0,0,18,'#6c786e',500,145,'center');g.restore();used.add(name);arrows.push([X,Y]);break
  }
 }
 used.clear();
 for(const l of legs)line(l.path.map(xy),'white',22);
 for(const l of legs){
  line(l.path.map(xy),green,13);
  for(let i=1;i<l.path.length;i++){
   let a=l.path[i-1],b=l.path[i],key=[a.join(),b.join()].sort().join('/');
   if(used.has(key))repeat.push([a,b]);used.add(key)
  }
 }
 for(const l of legs){
  let best=0,arrow;
  for(let i=1;i<l.path.length;i++){
   const [x,y]=xy(l.path[i-1]),[u,v]=xy(l.path[i]),X=(x+u)/2,Y=(y+v)/2;
   const score=Math.min(Math.hypot(x-u,y-v),...pins.map(p=>{let [a,b]=xy(p);return Math.hypot(a-X,b-Y)-34}));
   if(score>best){best=score;arrow=[X,Y,Math.atan2(v-y,u-x)]}
  }
  if(arrow){g.save();g.translate(arrow[0],arrow[1]);g.rotate(arrow[2]);line([[-10,-12],[5,0],[-10,12]],'white',14);line([[-10,-12],[5,0],[-10,12]],ink,7);g.restore()}
 }
 let back=0;
 for(const [a,b] of repeat){back+=Math.hypot(a[0]-b[0],a[1]-b[1]);line([xy(a),xy(b)],'white',16);line([xy(a),xy(b)],orange,12,[7,6])}
 const labels={station:'大智门车站',library:'商业银行',ping:'平和打包厂',hsbc:'汇丰银行',power:'电灯公司',bag:'巴公房子',zhan:'詹天佑故居',aug:'八七会址',central:'中央机关旧址',union:'总工会旧址'};
 const occupied=[];
 pins.forEach((p,i)=>{
  const [x,y]=xy(p),s=en?stops[i].en:labels[stops[i].id],w=en?224:s.length*28+34;
  const choices=[];
  for(const dy of [0,-65,65,-125,125])for(const sign of [x>590?-1:1,x>590?1:-1]){
   const X=x+sign*(w/2+46),Y=y+dy;
   if(X<w/2+10||X>1170-w/2||Y<107||Y>955)continue;
   const near=(q,r)=>Math.abs(q[0]-X)<w/2+r&&Math.abs(q[1]-Y)<28+r;
   const score=occupied.filter(a=>near(a,a[2]/2)).length*1000+pins.filter(q=>near(xy(q),36)).length*200+route.filter(q=>near(xy(q),10)).length*20+Math.abs(dy)*.2;
   choices.push({X,Y,score})
  }
  const {X,Y}=choices.sort((a,b)=>a.score-b.score)[0]||{X:x,Y:y-64};
  occupied.push([X,Y,w]);line([[x,y],[X,Y]],ink,3);box(X-w/2,Y-27,w,54,'white',12);txt(s,X,Y,26,ink,700,w-24,'center')
 });
 pins.forEach((p,i)=>{
  const [x,y]=xy(p),r=Math.min(30,...pins.filter((_,j)=>j!==i).map(q=>{let [u,v]=xy(q);return Math.max(13,Math.hypot(u-x,v-y)/2-4)}));
  badge(x,y,i,r)
 });g.restore();
 box(35,32,425,61,ink,30);txt(t('武汉  /  江岸     ·     步行路线示意','WUHAN   /   JIANG’AN    •    WALK'),65,63,24,'white',700,366);
 txt('↑ N',1070,63,30,ink,800);
 const bar=scale<.8?200:scale<1.8?100:50;
 box(26,975,1126,80,paper,16);line([[54,1014],[54+bar*scale,1014]],ink,5);txt(bar+' m',69+bar*scale,1014,20);
 txt('© OpenStreetMap contributors  ·  openstreetmap.org/copyright  ·  ODbL',1126,1014,20,ink,500,784,'right');
 const ids=stops.map(x=>x.id).join(','),family=ids==='library,ping,power',rail=ids==='station,zhan,hsbc,library';
 const title=family?t('亲子探访 · 老楼里的发现','A family walk'):rail?t('火车与银行 · 老汉口','Railways & banks'):t('我的江岸漫步','My Jiang’an walk');
 txt(t('江岸慢慢讲    /    武汉','JIANG’AN    /    WUHAN'),1232,68,25,green,700);
 txt(title,1232,143,51,ink,800,643);
 txt(t(stops.length+' 站    ·    约 '+(meters/1000).toFixed(2)+' 公里    ·    步行约 '+Math.ceil(meters/65)+' 分钟',stops.length+' stops    ·    '+(meters/1000).toFixed(2)+' km    ·    ~'+Math.ceil(meters/65)+' min walk'),1232,214,29,green,600);
 const gap=564/stops.length;
 stops.forEach((b,i)=>{
  const y=287+i*gap;
  badge(1260,y,i,26);
  txt(t('第'+'一二三四'[i]+'站   '+b.zh,'Stop '+(i+1)+'   '+b.en),1306,y,32,ink,700,576);
  txt(t(b.title,b.subtitle),1306,y+44,26,'#566e66',500,570);
  if(legs[i])txt(t('↓   约 '+legs[i].length+' 米','↓   ~'+legs[i].length+' m'),1306,y+gap*.72,23,green,650)
 });
 if(back&&(family||rail)){
  const [x,y]=xy(pins[family?1:2]);
  g.beginPath();g.arc(x,y,39,0,Math.PI*2);g.strokeStyle=orange;g.lineWidth=5;g.stroke()
 }
 box(1220,831,656,119,'#f7e9d8',16);line([[1248,867],[1312,867]],orange,7,[10,8]);
 txt(back?t((family?'平和打包厂附近 · ':rail?'汇丰银行附近 · ':'')+'重复路段约 '+Math.round(back)+' 米','Repeated distance ~'+Math.round(back)+' m'):t('未发现重复路段','No repeated segments'),1330,867,28,orange,700,520);
 txt(t('按街道路网估算，现场请以路牌和通行条件为准','Street estimate only. Follow local signs and access rules.'),1248,916,23,ink,500,602);
 txt(t('外观游览参考  ·  2026.12.18','Exterior walk  ·  2026.12.18'),1232,1014,23,ink,500);
 const image=$('mapImage'),dialog=$('mapDialog'),save=$('downloadMap');
 image.className='';image.src=c.toDataURL('image/png');save.href=image.src;save.download=title+'.png';
 $('zoomMap').onclick=()=>image.classList.toggle('big');$('mapClose').onclick=()=>dialog.close();
 dialog.showModal();$('mapScroll').scrollTo(0,0)
}