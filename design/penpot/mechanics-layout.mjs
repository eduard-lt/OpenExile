// Draws the shared Mechanics layout as a real Penpot file, with Penpot's own library.
import * as penpot from "@penpot/library";
import { writeFileSync } from "node:fs";
import { glyphs } from "../../src/mechanics/glyphs.ts";
import { mechanics, shelves } from "../../src/mechanics/list.ts";

const C = { wood0:"#0f0c0a",wood1:"#17130f",wood2:"#201a15",wood3:"#2a231c",wood4:"#352c23",grain:"#3a3027",grainS:"#54473a",
  text:"#ede4d3",text2:"#b3a58f",text3:"#958870",label:"#eee5cf",edge:"#c9bb9b",ink:"#1c1712",ink2:"#5b4e3d",ok:"#8fbf7a",warn:"#e0a54a" };
const p = penpot.createBuildContext();
const fill=(c,o=1)=>[{fillColor:c,fillOpacity:o}];
const stroke=(c,w=1,o=1)=>[{strokeColor:c,strokeWidth:w,strokeStyle:"solid",strokeOpacity:o,strokeAlignment:"center"}];
const rect=(name,x,y,width,height,f,{r=0,s,sw=1,o=1,so=1}={})=>p.addRect({name,x,y,width,height,r1:r,r2:r,r3:r,r4:r,fills:f?fill(f,o):[],strokes:s?stroke(s,sw,so):[]});
const svg=(name,d,{f,fo=1,s,sw=1.5}={})=>p.addPath({name,content:d,fills:f?fill(f,fo):[],strokes:s?stroke(s,sw):[]});
const move=(d,x,y,k)=>d.replace(/(-?[\d.]+) (-?[\d.]+)/g,(_,a,b)=>`${(x+a*k).toFixed(2)},${(y+b*k).toFixed(2)}`).replace(/ (?=[-\d])/g," ");
const glyph=(name,x,y,size,color,{fo=.28,sw=1.5}={})=>{const g=glyphs[name],k=size/32;p.addGroup({name:`Picture: ${name}`});
  svg("Fill",move(g.fill,x,y,k),{f:color,fo});svg("Line",move(g.line,x,y,k),{s:color,sw});p.closeGroup();};
const text=(t,x,y,w,{size=14,color=C.text,weight=400,align="left",lh=1.35,lines=1}={})=>{
  const a={fontId:"sourcesanspro",fontFamily:"sourcesanspro",fontVariantId:weight===400?"regular":"bold",fontWeight:String(weight),fontSize:String(size),fontStyle:"normal",lineHeight:String(lh),letterSpacing:"0",textDecoration:"none",textTransform:"none",textAlign:align,fills:fill(color)};
  p.addText({name:t.slice(0,40),x,y,width:w,height:Math.ceil(size*lh*lines),growType:"fixed",content:{type:"root",children:[{type:"paragraph-set",children:[{type:"paragraph",...a,children:[{...a,text:t}]}]}]}});};
const lines=(t,w,size)=>{let n=1,l=0;for(const word of t.split(" ")){const ww=word.length*size*.49;if(l&&l+ww>w){n++;l=0;}l+=ww+size*.25;}return n;};
const chevron=(x,y,open,c=C.text3)=>svg("Chevron",open?`M${x},${y}L${x+5},${y+5}L${x+10},${y}`:`M${x},${y-2}L${x+5},${y+3}L${x},${y+8}`,{s:c});
const arrow=(x,y,down)=>svg("Arrow",down?`M${x-5},${y}L${x},${y+5}L${x+5},${y}`:`M${x},${y-6}L${x+6},${y}L${x},${y+6}`,{s:C.text3,sw:2});
const drawer=(x,y,w,h,title)=>{rect("Group",x,y,w,h,C.wood2,{r:8,s:C.grain});if(title)text(title,x+16,y+14,w-32,{size:16,weight:700});};

const RAIL=["Price check","Economy","Exchange routes","My listings"];
function frame(name,X,Y,W,H,narrow,draw){p.addBoard({name,x:X,y:Y,width:W,height:H,fills:fill(C.wood1)});
  let x=X+24,y=Y+56,w=W-48;
  if(narrow){rect("Top bar",X,Y,W,40,C.wood0);text("OpenExile",X+16,Y+11,200,{weight:700});rect("Page menu",X+W-190,Y+5,110,30,C.wood3,{r:5,s:C.grainS});text("Mechanics",X+W-178,Y+11,90,{size:13});}
  else{rect("Rail",X,Y,224,H,C.wood0);text("OpenExile",X+20,Y+14,180,{weight:700});
    text("Start",X+44,Y+59,150,{color:C.text2});rect("Open page",X+12,Y+84,200,32,C.label,{r:5,s:C.edge});[0,1].forEach(i=>[0,1].forEach(j=>rect("Mechanics icon",X+21+i*8,Y+93+j*8,6,6,null,{r:1,s:C.ink,sw:1.5})));text("Mechanics",X+44,Y+91,150,{weight:700,color:C.ink});
    text("Trade",X+20,Y+134,150,{size:12,weight:700,color:C.text3});RAIL.forEach((t,i)=>text(t,X+44,Y+160+i*32,150,{color:C.text2}));
    x=X+256;w=W-288;y=Y+56;}
  const end=draw(x,y,w)+24;console.log(name,"needs",end-Y,"has",H);p.closeBoard();}

/* Overview */
const TH=142;
function tile(m,x,y,w,hover){const ph=84;
  rect("Tile",x,y,w,TH,hover?C.wood3:C.wood2,{r:8,s:hover?C.text3:C.grain});
  rect("Picture ground",x+1,y+1,w-2,ph,m.colour,{r:7,o:hover?.2:.12});
  glyph(m.id,x+w/2-28,y+15,56,m.colour,{sw:1.8});
  if(m.tool){const tw=m.tool.length*6.4+14;rect("Has a tool",x+w-tw-8,y+8,tw,20,C.wood0,{r:4});text(m.tool,x+w-tw-8,y+10,tw,{size:12,align:"center",color:C.text2});}
  text(m.name,x+12,y+ph+10,w-20,{weight:700});text(m.line,x+12,y+ph+31,w-20,{size:12,color:C.text2,lines:2});}
function overview(narrow){return (x,y,w)=>{
  text("Mechanics",x,y,w,{size:20,weight:700,lh:1.2});text("Pick what you found. Every page starts with a picture, then what to do.",x,y+30,w,{color:C.text2,lines:narrow?2:1});y+=narrow?82:70;
  const n=narrow?2:4,g=12,tw=(w-(n-1)*g)/n;
  for(const s of shelves){const list=mechanics.filter(m=>m.shelf===s.id);text(s.name,x,y,w,{size:16,weight:700});y+=30;
    list.forEach((m,i)=>tile(m,x+(i%n)*(tw+g),y+Math.floor(i/n)*(TH+g),tw,!narrow&&m.id==="abyss"));y+=Math.ceil(list.length/n)*(TH+g)+14;}
  return y;};}

/* A mechanic's page */
function strip(x,y,w,id){const b=34,g=2;let cx=x,cy=y;const put=(draw,on)=>{if(cx+b>x+w+1){cx=x;cy+=b+g;}if(on)rect("Open mechanic",cx,cy,b,b,C.label,{r:5,s:C.edge});draw(cx,cy);cx+=b+g;};
  put((a,c)=>{for(const i of [0,1])for(const j of [0,1])rect("All",a+9+i*9,c+9+j*9,7,7,null,{r:1,s:C.text2,sw:1.5});});
  let last="";for(const m of mechanics){if(m.shelf!==last){if(cx!==x){svg("Shelf",`M${cx+4},${cy+8}L${cx+4},${cy+26}`,{s:C.grainS,sw:1});cx+=10;}last=m.shelf;}
    put((a,c)=>glyph(m.id,a+6,c+6,22,m.id===id?C.ink:C.text2),m.id===id);}
  return cy+b;}
function how(m,x,y,w,narrow,open=true){
  chevron(x+2,y+8,open);text("How it works",x+20,y,w,{size:16,weight:700});y+=32;if(!open)return y;
  const n=m.picture.length;const top=y;
  if(narrow){rect("Group",x,y,w,n*72+8,C.wood2,{r:8,s:C.grain});m.picture.forEach((s,i)=>{const cy=y+12+i*72;rect("Ground",x+16,cy,48,48,m.colour,{r:8,o:.13});glyph(s.glyph,x+24,cy+8,32,m.colour);text(s.name,x+78,cy+4,w-94,{weight:700});text(s.text,x+78,cy+25,w-94,{size:13,color:C.text2});if(i<n-1)arrow(x+40,cy+54,true);});y+=n*72+8;}
  else{rect("Group",x,y,w,168,C.wood2,{r:8,s:C.grain});const cw=(w-32)/n;m.picture.forEach((s,i)=>{const cx=x+16+i*cw;rect("Ground",cx+cw/2-34,y+18,68,68,m.colour,{r:12,o:.13});glyph(s.glyph,cx+cw/2-22,y+30,44,m.colour,{sw:1.7});text(s.name,cx+6,y+98,cw-12,{weight:700,align:"center"});text(s.text,cx+10,y+120,cw-20,{size:13,color:C.text2,align:"center",lines:2});if(i<n-1)arrow(cx+cw-3,y+52);});y+=168;}
  y+=16;const k=narrow?1:2,sw=(w-32-(k-1)*24)/k;const hs=[];m.steps.forEach((s,i)=>{const r=Math.floor(i/k);hs[r]=Math.max(hs[r]??0,lines(s,sw-34,14)*19+10,32);});
  const h=46+hs.reduce((a,b)=>a+b,0)+8;drawer(x,y,w,h,"Do this");
  m.steps.forEach((s,i)=>{const r=Math.floor(i/k),cx=x+16+(i%k)*(sw+24),cy=y+46+hs.slice(0,r).reduce((a,b)=>a+b,0);rect("Step",cx,cy,22,22,C.wood4,{r:11});text(String(i+1),cx,cy+3,22,{size:12,weight:700,align:"center"});text(s,cx+34,cy+1,sw-34,{lines:lines(s,sw-34,14)});});
  return y+h;}
function numbers(m,x,y,w,narrow){if(!m.numbers)return y;const n=narrow?1:m.numbers.length,h=narrow?16+m.numbers.length*38:76;rect("Group",x,y,w,h,C.wood2,{r:8,s:C.grain});const cw=(w-32)/n;
  m.numbers.forEach(([a,b],i)=>{if(narrow){text(a,x+16,y+12+i*38,84,{size:18,weight:700});text(b,x+104,y+16+i*38,w-120,{size:13,color:C.text2});}else{text(a,x+16+i*cw,y+12,cw-8,{size:20,weight:700});text(b,x+16+i*cw,y+44,cw-12,{size:12,color:C.text2});}});return y+h;}
const PRICES=[["Omen of Whittling","4.2 div"],["Omen of Light","2.8 div"],["An Audience with the King","1.1 div"],["Omen of Abyssal Echoes","0.9 div"],["Omen of Sinistral Annulment","96 ex"]];
function worth(m,x,y,w,narrow){const top=y;const lw=narrow?w-32:(w-32-32)/2;let h=60;
  const L=m.leads?.length??0;h=narrow?50+(L?30+L*40+16:0)+PRICES.length*30+36:50+Math.max(L*40+22,PRICES.length*30+28);drawer(x,y,w,h,"Worth money");y+=48;
  text("Best drops today (sample)",x+16,y,lw,{size:12,weight:700,color:C.text3});PRICES.forEach(([a,b],i)=>{rect("Drop icon",x+16,y+22+i*30,24,24,C.wood3,{r:4});text(a,x+50,y+25+i*30,lw-120);text(b,x+16+lw-80,y+25+i*30,80,{weight:700,align:"right"});});
  if(L){const lx=narrow?x+16:x+16+lw+32;let ly=narrow?y+PRICES.length*30+40:y;text("Leads to",lx,ly,lw,{size:12,weight:700,color:C.text3});ly+=22;m.leads.forEach((t,i)=>{rect("Stop",lx,ly+i*40,lw,30,C.wood3,{r:5});(i===L-1?glyph("bosses",lx+6,ly+5+i*40,20,m.colour):p.addCircle({name:"Stop",x:lx+12,y:ly+11+i*40,width:8,height:8,fills:fill(m.colour),strokes:[]}));text(t,lx+36,ly+6+i*40,lw-44,{weight:i===L-1?700:400});if(i<L-1)arrow(lx+16,ly+32+i*40,true);});}
  return top+h;}
function doubts(m,x,y,w){const d=["Patch 1.0.1. From player guides, not yet checked in the game.",...(m.doubts??[])];text("Patch and doubts",x,y,w,{size:13,weight:700,color:C.text2});y+=22;for(const t of d){const n=lines(t,w,13);text(t,x,y,w,{size:13,color:C.text3,lines:n});y+=n*18+4;}return y;}
function page(id,narrow,{open=true,tool}={}){const m=mechanics.find(e=>e.id===id);return (x,y,w)=>{
  y=strip(x,y,w,id)+20;rect("Ground",x,y,56,56,m.colour,{r:10,o:.13});glyph(m.id,x+10,y+10,36,m.colour,{sw:1.7});
  text(m.name,x+70,y+6,w-70,{size:20,weight:700,lh:1.2});text(m.line,x+70,y+32,w-70,{color:C.text2});y+=76;
  y=how(m,x,y,w,narrow,open)+16;
  if(open)y=numbers(m,x,y,w,narrow)+(m.numbers?16:0);if(tool)y=tool(x,y,w)+16;
  if(m.pages){text("Also in OpenExile",x,y+6,130,{size:13,color:C.text2});let bx=x+130;for(const g of m.pages){const bw=g.name.length*6.8+24;rect("Button",bx,y,bw,30,C.wood3,{r:5,s:C.grainS});text(g.name,bx,y+6,bw,{size:13,align:"center"});bx+=bw+8;}y+=46;}
  if(m.prices||m.leads)y=worth(m,x,y,w,narrow)+20;
  return doubts(m,x,y,w);};}
const slot=(t,h)=>(x,y,w)=>{drawer(x,y,w,h,t);text("The existing page's controls go here, unchanged.",x+16,y+h/2,w-32,{color:C.text3,align:"center"});return y+h;};

p.addFile({name:"OpenExile - Mechanics layout"});
for(const [n,c] of Object.entries(C))p.addLibraryColor({name:n,path:"OpenExile",color:c,opacity:1});
for(const m of mechanics)p.addLibraryColor({name:m.name,path:"Mechanic pictures",color:m.colour,opacity:1});
p.addPage({name:"Shared layout"});
frame("Overview wide",0,0,1180,1270,false,overview(false));
frame("Overview narrow",1280,0,480,1890,true,overview(true));
frame("Mechanic wide - Breach",1860,0,1180,970,false,page("breach",false));
frame("Mechanic narrow - Breach",3140,0,480,1460,true,page("breach",true));
frame("Temple - guide folded",3720,0,1180,850,false,page("temple",false,{open:false,tool:slot("Temple planner",460)}));
frame("Ritual - guide open",5000,0,1180,1220,false,page("ritual",false,{tool:slot("Favours: highlight price and watch list",200)}));
p.addPage({name:"Pictures"});
p.addBoard({name:"All pictures",x:0,y:0,width:1000,height:640,fills:fill(C.wood1)});
Object.keys(glyphs).forEach((g,i)=>{const x=24+(i%10)*96,y=24+Math.floor(i/10)*120;const m=mechanics.find(e=>e.id===g);rect("Ground",x,y,80,80,m?.colour??C.text2,{r:10,o:.13});glyph(g,x+12,y+12,56,m?.colour??C.text2,{sw:1.8});text(g,x,y+86,80,{size:12,color:C.text2,align:"center"});});
p.closeBoard();p.closePage();p.closeFile();
writeFileSync(process.argv[2],Buffer.from(await penpot.exportAsBytes(p)));
