// Original vector motifs, deliberately not documentary reconstructions.
function facade(i,small=false){
const [brick,shade,edge,roof,sky,sun]=[
 ['#b65a3d','#804333','#f4cda0','#824037','#a6cfc7','#fae1a2'],
 ['#b16947','#874a36','#ebc597','#374c4b','#c3d9c7','#f9d88d'],
 ['#b98263','#854f41','#f7d6a4','#4c554b','#9ac9c8','#ffdf98'],
 ['#f1e0ba','#b7aa8d','#fff0d8','#465654','#bbd4bc','#fff2c5'],
 ['#b67757','#915745','#f1c998','#623e36','#efc995','#fff3cc'],
 ['#b57352','#8a513b','#f8ddaa','#355654','#9bbfc1','#ffe1a1'],
 ['#d5ba90','#947f66','#ffebc2','#426463','#bdcfc5','#ffe09b'],
 ['#d5ad84','#9f7958','#f8daac','#805044','#b7d1c7','#fff2bc'],
 ['#cf9b76','#a57856','#f6e2bf','#644a3e','#c0d1bb','#ffe9a2'],
 ['#e0bb86','#b38e63','#fff0bd','#42585c','#93bfc5','#ffe6a2']
][i];
let seed=211+i*127,rand=()=>((seed=seed*16807%2147483647)/2147483647),s='',u=(small?'m':'a')+i;
const p=(d,fill,extra='')=>'<path d="'+d+'" fill="'+fill+'" '+extra+'/>',
 r=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>',
 c=(x,y,size,fill)=>'<circle cx="'+x+'" cy="'+y+'" r="'+size+'" fill="'+fill+'"/>',
 line=(d,col,width=1)=>p(d,'none','stroke="'+col+'" stroke-width="'+width+'"'),
 g=(t,a)=>'<g transform="'+t+'">'+a+'</g>',
 at=(x,y,a)=>g('translate('+x+' '+y+')',a);
s+='<defs><linearGradient id="'+u+'" x2="0" y2="1"><stop stop-color="'+sky+'"/><stop offset="1" stop-color="#fff1d1"/></linearGradient><pattern id="'+u+'b" width="23" height="12" patternUnits="userSpaceOnUse"><path d="M0 0H23M0 6H23M5 0V6M16 6V12" stroke="#f5cc95" opacity=".24" stroke-width=".8"/></pattern></defs>';
s+=r(-430,0,1760,364,'url(#'+u+')')+c(i%2?680:218,119,76,sun);
for(let j=0;j<16;j++){let x=rand()*900,y=20+rand()*160;s+=p('M'+x+' '+y+'q16 -8 36 -4q12 -14 33 -3l63 7Z','#fffbdf','opacity=".52"')}
for(let j=0;j<32;j++){let x=rand()*900,y=196+rand()*94;s+=r(x,y,32+rand()*82,340-y,j%2?'#90b4a7':'#99bbae')}
for(let j=0;j<5;j++)s+=at((i%2?120:670)+j*29,57+j%3*17,line('M0 0q6 -2 11 5q4 -8 13 -8','#415654',1.7));
s+=r(-430,333,1760,31,'#bcac89')+p('M0 339L440 327L900 341V350L460 343L0 350Z','#e6cea6');
function wall(w,h,cols,rows,light,arch){
 let a=r(0,-h,w,h,light?brick:shade)+r(0,-h,w,h,'url(#'+u+'b)')+r(-6,-h-6,w+12,7,edge)+r(-2,-h,w+4,6,roof)+r(0,-h+6,w,4,shade)+r(0,-11,w,11,shade);
 const ww=w/cols,hh=(h-10)/rows;
 for(let k=0;k<rows;k++){
  let y=-h+13+k*hh;
  a+=r(0,y-10,w,4,edge);
  for(let j=0;j<cols;j++){
   let x=j*ww+ww*.22,fw=ww*.56,fh=hh*.68,arc=arch||k===rows-1;
   let glass=rand()>.78?'#d0a05d':'#284749';
   a+=at(x,y,p('M0 '+fh+'V'+(arc?fw*.42:0)+(arc?'q'+fw/2+' '+(-fw*.8)+' '+fw+' 0':'h'+fw)+'V'+fh+'Z',glass,'stroke="'+edge+'" stroke-width="3"')+
   r(1,fh*.48,fw-2,1.6,edge)+r(fw*.5-1,2,1.6,fh-2,edge)+r(-4,fh+1,fw+8,4,edge)+r(2,fh+5,fw+3,3,shade));
   a+=r(j*ww+1,y-6,3,hh-6,light?edge:brick);
   if(k===1&&[0,2,3,8].includes(i)){
    a+=r(x-6,y+fh-13,fw+12,2,'#423b2e')+r(x-6,y+fh,fw+12,2,'#423b2e');
    for(let l=0;l<=fw+12;l+=5)a+=r(x-6+l,y+fh-13,1,13,'#423b2e')
   }
  }
 }
 return a
}
function dome(w,h){return p('M'+(-w)+' 0C'+(-w)+' '+(-h*.83)+' -9 '+(-h*.65)+' 0 '+(-h)+'C9 '+(-h*.65)+' '+w+' '+(-h*.83)+' '+w+' 0Z',roof)+line('M0 '+(-h+3)+'Q'+(-w*.55)+' '+(-h*.55)+' '+(-w*.45)+' 0M0 '+(-h+2)+'Q'+(w*.55)+' '+(-h*.55)+' '+w*.45+' 0',shade,2)+r(-1,-h-14,2,18,roof)+c(0,-h-12,3,roof)}
function spire(x,h,w){return at(x,333,at(-w/2,0,wall(w,h,1,3,true,true))+at(0,-h-5,p('M'+(-w*.6)+' 0L0 -72L'+(w*.6)+' 0Z',roof)+r(-1,-86,2,15,roof)+r(-w*.56,-4,w*1.12,4,edge)))}
if(i===0){
 s+=g('translate(117 313) matrix(1 .089 0 .97 0 0) skewY(-18)',wall(303,172,6,3,true,true)).replace('matrix(1 .089 0 .97 0 0) skewY(-18)','matrix(1 .089 0 1 0 0)');
 s+=g('translate(493 340) matrix(1 -.071 0 1 0 0)',wall(305,174,6,3,false,true));
 s+=p('M114 135L420 76L420 166Z',brick)+p('M493 76L801 135L493 166Z',shade);
 s+=line('M110 133L420 74M493 74L804 133',edge,7);
 for(let k=0;k<6;k++){let hh=k*12; s+=at(136+k*48,147-hh,r(0,0,22,10+hh*.75,roof)+r(9,0,3,10+hh*.75,edge))+at(750-k*46,147-hh,r(0,0,22,10+hh*.75,roof)+r(9,0,3,10+hh*.75,edge))}
 s+=at(413,342,wall(88,262,2,4,true,true))+at(457,76,dome(48,57))+r(404,70,106,7,edge)+r(409,77,96,4,roof);
 s+=at(398,203,r(0,0,117,6,edge)+r(0,-21,117,2,roof));for(let j=0;j<20;j++)s+=r(399+j*6,183,2,20,roof);
 s+=p('M395 262H521L506 244H410Z','#275b53')+r(394,262,128,6,edge)
}else if(i===1){
 s+=r(611,44,36,154,shade)+r(606,39,46,11,brick)+r(615,57,6,135,brick);
 for(let k=0;k<3;k++){let h=154+22*(k===1);s+=at(125+212*k,333,wall(210,h,4,2,k!==2,false)+at(0,-h-8,p('M-6 0L105 -66L216 0Z',brick)+line('M-6 0L105 -66L216 0',roof,9)+c(105,-24,15,edge)+c(105,-24,11,roof)))}
}else if(i===9||i===5){
 s+=at(178,333,wall(546,156,10,2,true,true));
 for(const x of (i===9?[194,349,553,708]:[440])) s+=spire(x,217,i===5?108:63);
 if(i===9)s+=at(385,333,wall(132,192,2,2,true,true))+at(451,137,p('M-73 0Q0 -99 73 0Z',brick)+c(0,-18,16,edge)+c(0,-18,12,roof));
 else s+=c(440,151,22,edge)+line('M440 135V151L452 154',roof,4)
}else if(i===6||i===7){
 s+=at(175,335,wall(550,208,10,3,false,false));
 s+=at(466,134,p('M-310 -5H278L-11 -80Z',edge)+p('M-260 -12L-11 -68L226 -12Z',brick)+r(-300,1,578,20,edge)+r(-298,21,574,5,roof));
 for(let j=0;j<8;j++){let x=192+j*74;s+=at(x,154,r(-4,0,32,164,edge)+r(16,0,10,164,brick)+r(-11,1,46,12,edge)+r(-9,151,42,12,edge)+r(-14,162,54,8,edge))}
 s+=r(153,324,596,6,edge)+r(143,330,616,6,shade)+r(133,336,636,6,edge)
}else{
 let h=i===3?155:191,w=i===3?410:574;
 s+=at(450-w/2,335,wall(w,h,i===3?6:10,i===3?2:3,true,i===8)+at(0,-h-5,p('M-15 0L47 -56H'+(w-47)+'L'+(w+15)+' 0Z',roof)+r(30,-59,w-60,5,edge)));
 for(let x of [450-w/2+37,450+w/2-134])s+=at(x,336,wall(96,h+12,2,i===3?2:3,false,false)+at(0,-h-14,p('M-8 0L48 -47L104 0Z',brick)+line('M-8 0L48 -47L104 0',edge,6)+c(48,-16,8,roof)));
 s+=r(422,266,56,69,roof)+r(449,266,2,69,edge)+r(410,259,80,9,edge)
}
function tree(x,y,size){
 let a=p('M-8 4L-2 -180H3L9 4Z','#435343')+line('M0 -80L-42 -137M0 -113L49 -170','#46513a',7);
 for(let j=0;j<60;j++){
  let dx=rand()*155-77,dy=rand()*98-49;
  if(dx*dx/6200+dy*dy/2600>1)continue;
  a+=c(dx,dy-161,19+rand()*26,['#30594a','#3c6a53','#538265','#78945a'][Math.min(3,Math.floor((-dy+52)/32+rand()))])
 }
 return g('translate('+x+' '+y+') scale('+size+')',a)
}
let oldSeed=seed;if(!small) s+=tree(-290,340,1.5)+tree(-194,342,1.11)+tree(-80,343,1.14)+tree(1017,342,1.22)+tree(1126,341,1)+tree(1233,342,1.41);
seed=oldSeed;s+=tree(86,343,1.19)+tree(814,337,1.04)+tree(182,347,.66)+tree(881,349,1.43)+tree(6,341,.76);
for(let x of [250,681])s+=at(x,342,r(-2,-110,4,110,'#374c46')+r(-6,-11,12,11,'#374c46')+p('M-7 -105H7L11 -131H-11Z','#ffe69d','stroke="#374c46" stroke-width="3"')+p('M-15 -131L0 -144L15 -131Z','#374c46')+c(0,-144,3,'#374c46'));
for(let j=0;j<64;j++){let x=rand()*900;s+=r(x,344+rand()*20,rand()*39,1.4,j%2?'#e0c9a4':'#a3967a')}
return '<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="'+(small?'214 0 472 364':'0 0 900 364')+'" preserveAspectRatio="xMidYMid slice"><title>AI 生成的江岸建筑意象插画，非复原图</title><metadata>AI-generated vector illustration for Jiang’an guide, 2026-12-18</metadata>'+s+'</svg>';
}