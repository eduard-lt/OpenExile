// Draws the Conquerors of Wraeclast tab as a real Penpot file: the battlefield picture and the
// army picker, filled with the app's own answers from src/mechanics/conquerors/army.ts.
import * as penpot from "@penpot/library";
import { writeFileSync } from "node:fs";
import { glyphs } from "../../src/mechanics/glyphs.ts";
import { mechanic } from "../../src/mechanics/list.ts";
import { armies, battlesFor, enemyTypes, field, firstTarget, plan, stayHome, tipsFor, troopGlyph, typesIn } from "../../src/mechanics/conquerors/army.ts";

const C = { wood0:"#0f0c0a",wood1:"#17130f",wood2:"#201a15",wood3:"#2a231c",wood4:"#352c23",grain:"#3a3027",grainS:"#54473a",
  text:"#ede4d3",text2:"#b3a58f",text3:"#958870",label:"#eee5cf",edge:"#c9bb9b",ink:"#1c1712",ink2:"#5b4e3d",warn:"#e0a54a" };
const m = mechanic("conquerors"), M = m.colour;
const p = penpot.createBuildContext();
const fill=(c,o=1)=>[{fillColor:c,fillOpacity:o}];
const stroke=(c,w=1,style="solid")=>[{strokeColor:c,strokeWidth:w,strokeStyle:style,strokeOpacity:1,strokeAlignment:"center"}];
const rect=(name,x,y,width,height,f,{r=0,s,sw=1,o=1,style}={})=>p.addRect({name,x,y,width,height,r1:r,r2:r,r3:r,r4:r,fills:f?fill(f,o):[],strokes:s?stroke(s,sw,style):[]});
const svg=(name,d,{f,fo=1,s,sw=1.5,style}={})=>p.addPath({name,content:d,fills:f?fill(f,fo):[],strokes:s?stroke(s,sw,style):[]});
const move=(d,x,y,k)=>d.replace(/(-?[\d.]+) (-?[\d.]+)/g,(_,a,b)=>`${(x+a*k).toFixed(2)},${(y+b*k).toFixed(2)}`).replace(/ (?=[-\d])/g," ");
const glyph=(name,x,y,size,color,{sw=1.6}={})=>{const g=glyphs[name],k=size/32;p.addGroup({name:`Picture: ${name}`});svg("Fill",move(g.fill,x,y,k),{f:color,fo:.28});svg("Line",move(g.line,x,y,k),{s:color,sw});p.closeGroup();};
const lines=(t,w,size)=>{let n=1,l=0;for(const word of t.split(" ")){const ww=word.length*size*.5;if(l&&l+ww>w){n++;l=0;}l+=ww+size*.25;}return n;};
const text=(t,x,y,w,{size=14,color=C.text,weight=400,align="left",lh=1.35}={})=>{const n=lines(t,w,size),h=Math.ceil(size*lh*n);
  const a={fontId:"sourcesanspro",fontFamily:"sourcesanspro",fontVariantId:weight===400?"regular":"bold",fontWeight:String(weight),fontSize:String(size),fontStyle:"normal",lineHeight:String(lh),letterSpacing:"0",textDecoration:"none",textTransform:"none",textAlign:align,fills:fill(color)};
  p.addText({name:t.slice(0,40),x,y,width:w,height:h,growType:"fixed",content:{type:"root",children:[{type:"paragraph-set",children:[{type:"paragraph",...a,children:[{...a,text:t}]}]}]}});return h;};
const drawer=(x,y,w,h,title,help)=>{rect("Group",x,y,w,h,C.wood2,{r:8,s:C.grain});if(title)text(title,x+16,y+14,w-32,{size:16,weight:700});if(help)text(help,x+16,y+38,w-32,{size:13,color:C.text2});};

/* The battlefield picture */
const ROWS=[["bow","staff","staff","bow"],["sword","shield","shield","sword"],["sword","shield","shield","sword"],["bow","heart","staff","bow"]];
function picture(x,y,w,narrow){
  const lab=narrow?0:132,cw=narrow?72:78,ch=44,g=6,fw=4*cw+3*g,fx=x+16+lab;const h=narrow?486:232;rect("Group",x,y,w,h,C.wood2,{r:8,s:C.grain});
  const names=[["Their back row","Archers, casters"],["Their front row","Shields, melee"],["Your front row","Shields, melee"],["Your back row","Archers, healers"]];
  let cy=y+(narrow?40:18);if(narrow){text("Enemy",x+16,y+14,200,{size:12,weight:700,color:C.text3});}
  const at=[];ROWS.forEach((row,i)=>{at.push(cy);const mine=i>1,c=mine?M:C.text2;row.forEach((k,j)=>{rect(mine?"Your troop":"Enemy troop",fx+j*(cw+g),cy,cw,ch,mine?M:C.wood3,{r:5,o:mine?.16:1,s:!mine&&i===0?C.edge:undefined});glyph(k,fx+j*(cw+g)+cw/2-13,cy+9,26,c);});
    if(!narrow){text(names[i][0],x+16,cy+4,lab-12,{size:13,weight:700,color:mine?C.text:C.text2});text(names[i][1],x+16,cy+22,lab-12,{size:12,color:C.text3});}
    cy+=ch+(i===1?22:g);});
  if(narrow)text("Your army",x+16,cy,200,{size:12,weight:700,color:C.text3});
  const ax=fx+fw+12,by=at[3]+ch/2,ty=at[0]+ch/2;svg("Your way in",`M${ax-6},${by}C${ax+44},${by} ${ax+44},${ty} ${ax+2},${ty}`,{s:C.label,sw:2.5,style:"dashed"});svg("Arrow head",`M${ax+9},${ty-7}L${ax},${ty}L${ax+9},${ty+7}`,{s:C.label,sw:2.5});
  rect("You",ax+16,(by+ty)/2-13,40,26,C.label,{r:5});text("You",ax+16,(by+ty)/2-9,40,{size:13,weight:700,color:C.ink,align:"center"});
  const mini=(mx,my,title,note,on)=>{const s=26,q=4;[0,1].forEach(r=>[0,1,2,3].forEach(c=>{const self=r===1&&c===1;rect(self?"Troop":"Neighbour",mx+c*(s+q),my+r*(s+q),s,s,self?C.label:on(r,c)?M:C.wood3,{r:4,o:self||!on(r,c)?1:.75});}));text(title,mx+132,my+2,130,{weight:700});text(note,mx+132,my+22,narrow?w-170:150,{size:13,color:C.text2});};
  const mx=narrow?x+16:ax+96,m0=narrow?y+290:y+18;text("Some troops help or hurt only these:",mx,m0,290,{size:13,color:C.text2});
  mini(mx,m0+34,"Adjacent","The ones touching it",(r,c)=>(r===0&&c===1)||(r===1&&(c===0||c===2)));mini(mx,m0+118,"Aligned","Its whole row and column",(r,c)=>r===1||c===1);
  return y+h;}
function stepsAndNumbers(x,y,w,narrow){const k=narrow?1:2,sw=(w-32-(k-1)*24)/k,hs=[];m.steps.forEach((s,i)=>{const r=Math.floor(i/k);hs[r]=Math.max(hs[r]??0,lines(s,sw-34,14)*19+10,32);});const h=46+hs.reduce((a,b)=>a+b,0)+8;drawer(x,y,w,h,"Do this");
  m.steps.forEach((s,i)=>{const r=Math.floor(i/k),cx=x+16+(i%k)*(sw+24),cy=y+46+hs.slice(0,r).reduce((a,b)=>a+b,0);rect("Step",cx,cy,22,22,C.wood4,{r:11});text(String(i+1),cx,cy+3,22,{size:12,weight:700,align:"center"});text(s,cx+34,cy+1,sw-34);});y+=h+16;
  const nh=narrow?16+m.numbers.length*38:76;rect("Group",x,y,w,nh,C.wood2,{r:8,s:C.grain});m.numbers.forEach(([a,b],i)=>{if(narrow){text(a,x+16,y+12+i*38,84,{size:18,weight:700});text(b,x+104,y+16+i*38,w-120,{size:13,color:C.text2});}else{const cw=(w-32)/3;text(a,x+16+i*cw,y+12,cw-8,{size:20,weight:700});text(b,x+16+i*cw,y+44,cw-12,{size:12,color:C.text2});}});return y+nh;}

/* The army picker */
function tool(x,y,w,narrow,{army="campaign",battle,types=[],without=[]}){
  const b=battlesFor(army).find(e=>e.name===battle);const on=b?typesIn(b):types;const {picks,open}=plan(on,army,b,without),f=field(picks);
  const top=y,mark=()=>{};let H=narrow?tool.hn:tool.hw;drawer(x,y,w,H,"Army picker","Tap what the enemy has. You get four troops and where to stand them.");y+=narrow?84:70;
  let cx=x+16;const segW=armies.map(a=>a.name.length*7+24);rect("Your army",cx,y,segW.reduce((a,c)=>a+c,4),32,C.wood0,{r:5,s:C.grainS});cx+=2;armies.forEach((a,i)=>{const s=a.id===army;if(s)rect("Chosen",cx,y+2,segW[i],28,C.label,{r:4});text(a.name,cx,y+7,segW[i],{size:13,weight:s?700:400,color:s?C.ink:C.text2,align:"center"});cx+=segW[i];});
  if(narrow){y+=42;cx=x+16;}else cx=x+w-16-250;rect("Battle",cx,y,250,32,C.wood3,{r:5,s:C.grainS});text(b?b.name:army==="campaign"?"Pick the battle":"Pick the castle",cx+12,y+7,200,{color:C.text});svg("Chevron",`M${cx+228},${y+14}L${cx+233},${y+19}L${cx+238},${y+14}`,{s:C.text2});y+=46;
  const n=narrow?4:8,g=8,tw=(w-32-(n-1)*g)/n,th=78;enemyTypes.forEach((t,i)=>{const s=on.includes(t.id),tx=x+16+(i%n)*(tw+g),ty=y+Math.floor(i/n)*(th+g);rect("Enemy type",tx,ty,tw,th,s?C.label:C.wood3,{r:5,s:s?C.edge:C.grainS});glyph(t.glyph,tx+tw/2-17,ty+9,34,s?C.ink:C.text2);text(t.name,tx+2,ty+52,tw-4,{size:12,weight:s?700:400,color:s?C.ink:C.text,align:"center"});});y+=Math.ceil(8/n)*(th+g)+10;
  const fw=narrow?w-32:440,lab=44,cw=(fw-lab-18)/4,ch=66;let ly=y;
  const goal=b&&firstTarget(b);rect("Enemy side",x+16,ly,fw,34,C.wood0,{r:5,s:C.grain,style:"dashed"});rect("You",x+22,ly+6,36,22,C.label,{r:4});text("You",x+22,ly+9,36,{size:12,weight:700,color:C.ink,align:"center"});
  text(goal?`Kill ${goal.name} first: ${goal.why}`:on.length?"Run past their front, kill the back row":"An all-round army. Tap an enemy to sharpen it.",x+68,ly+8,fw-74,{size:13});ly+=44;
  for(const [row,name] of [["front","Front"],["back","Back"]]){text(name,x+16,ly+24,lab-4,{size:12,weight:700,color:C.text2});f[row].forEach((q,j)=>{const qx=x+16+lab+j*(cw+6);rect(`${name} row`,qx,ly,cw,ch,M,{r:5,o:.16});glyph(troopGlyph(q.troop),qx+cw/2-13,ly+7,26,M);text(q.troop.name,qx+3,ly+36,cw-6,{size:12,align:"center",lh:1.2});});ly+=ch+6;}
  text("Fewer columns? Leave out the outer ones.",x+16,ly+2,fw,{size:12,color:C.text3});ly+=26;
  let rx=narrow?x+16:x+16+fw+20,ry=narrow?ly+4:y;const rw=narrow?fw:w-32-fw-20;
  for(const q of picks){const rh=58;rect("Bring",rx,ry,rw,rh,C.wood3,{r:5});glyph(troopGlyph(q.troop),rx+10,ry+15,28,M);text(q.troop.name,rx+48,ry+8,rw-90,{weight:700});text((q.from==="outpost"?"Outpost. ":"")+q.why[0],rx+48,ry+31,rw-90,{size:12,color:C.text2});rect("Don't have it",rx+rw-36,ry+16,26,26,C.wood4,{r:4});svg("Cross",`M${rx+rw-27},${ry+25}L${rx+rw-19},${ry+33}M${rx+rw-19},${ry+25}L${rx+rw-27},${ry+33}`,{s:C.text2});ry+=rh+6;}
  let ny=Math.max(ly,ry)+6;const home=b&&stayHome(b);const note=(t,c)=>{svg("Mark",`M${x+22},${ny+3}L${x+28},${ny+14}L${x+16},${ny+14}Z`,{s:c,f:c,fo:.3});ny+=text(t,x+38,ny,w-54,{size:13,color:C.text})+8;};
  if(home)note(`Leave ${home.tag} at home: double damage from ${home.enemies.join(" and ")}.`,C.warn);for(const t of tipsFor(open))note(t,C.text3);
  if(without.length){text(`Left out: ${without.join(", ")}`,x+16,ny+4,w-150,{size:13,color:C.text2});rect("Button",x+w-116,ny,100,28,C.wood3,{r:5,s:C.grainS});text("Bring back",x+w-116,ny+5,100,{size:13,align:"center"});ny+=36;}
  console.log("  tool needs",ny+8-top,"has",H);return top+H;}

function page(name,X,Y,W,H,narrow,t,th){p.addBoard({name,x:X,y:Y,width:W,height:H,fills:fill(C.wood1)});let x=X+16,y=Y+56,w=W-32;
  if(narrow){rect("Top bar",X,Y,W,40,C.wood0);text("OpenExile",X+16,Y+11,200,{weight:700});}else{rect("Rail",X,Y,224,H,C.wood0);text("OpenExile",X+20,Y+14,180,{weight:700});rect("Open page",X+12,Y+84,200,32,C.label,{r:5});text("Mechanics",X+44,Y+91,150,{weight:700,color:C.ink});x=X+256;w=W-288;}
  rect("Ground",x,y,56,56,M,{r:10,o:.13});glyph("conquerors",x+10,y+10,36,M);text(m.name,x+70,y+6,w-70,{size:20,weight:700,lh:1.2});text(m.line,x+70,y+32,w-70,{color:C.text2});y+=76;
  text("How it works",x+20,y,w,{size:16,weight:700});svg("Chevron",`M${x+2},${y+8}L${x+7},${y+13}L${x+12},${y+8}`,{s:C.text3});y+=32;
  y=picture(x,y,w,narrow)+16;y=stepsAndNumbers(x,y,w,narrow)+16;tool.hw=tool.hn=th;y=tool(x,y,w,narrow,t)+20;
  text("Patch and doubts",x,y,w,{size:13,weight:700,color:C.text2});y+=22;for(const d of ["Patch 1.0.1. Not yet checked in the game.",...m.doubts])y+=text(d,x,y,w,{size:13,color:C.text3})+4;
  console.log(name,"needs",y+24-Y,"has",H);p.closeBoard();}

p.addFile({name:"OpenExile - Conquerors army picker"});for(const [n,c] of Object.entries(C))p.addLibraryColor({name:n,path:"OpenExile",color:c,opacity:1});
p.addPage({name:"Conquerors of Wraeclast"});
page("Wide - Menacing Ritual Site",0,0,1180,1480,false,{battle:"Menacing Ritual Site"},+(process.env.A??560));
page("Wide - Karui vs Sanguar, one left out",1280,0,1180,1480,false,{army:"karui",battle:"Sanguar castle",without:["Skeleton Spriggan"]},560);
page("Wide - nothing tapped",2560,0,1180,1480,false,{},560);
page("Narrow - Garrisoned Estate",3840,0,480,2270,true,{battle:"Garrisoned Estate"},900);
p.closePage();p.closeFile();writeFileSync(process.argv[2],Buffer.from(await penpot.exportAsBytes(p)));
