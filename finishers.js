'use strict';
// Move slots belong to individual cards. Sound numbers use the existing eight-cue bank.
const finishers=[
 {id:1,slot:6,style:'spectrum',color:'#71ecff',sound:3},
 {id:2,slot:5,style:'cutter',color:'#a4ffdc',sound:1},
 {id:21,slot:6,style:'boulders',color:'#d09c66',sound:1},
 {id:51,slot:6,style:'tandem',color:'#9bff97',sound:1},
 {id:101,slot:6,style:'hammer',color:'#b1c7e0',sound:1},
 {id:101,slot:3,style:'vulcan',color:'#ffc976',sound:5},
 {id:116,slot:6,style:'shell',color:'#ff9a61',sound:7},
 {id:121,slot:6,style:'satellite',color:'#9c93ff',sound:3},
 {id:150,slot:6,style:'funnels',color:'#ff777b',sound:3}
];
function playFinisher(field,recipe,from,aim,victims,source,contact,tail){
 const canvas=document.createElement('canvas');
 canvas.className='finisher';canvas.setAttribute('aria-hidden','true');
 canvas.width=field.clientWidth;canvas.height=field.clientHeight;field.append(canvas);
 const ctx=canvas.getContext('2d'),start=performance.now(),duration=(contact+tail)/speed;
 let frame=0;
 const [sx,sy]=from,[tx,ty]=aim,dx=tx-sx,dy=ty-sy,dir=Math.sign(dx)||1;
 const scale=Math.min(1,canvas.width/700),color=recipe.color;
 function line(x1,y1,x2,y2,width,ink){
  ctx.strokeStyle=ink;ctx.lineWidth=Math.max(1,width*scale);
  ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
 }
 function ring(x,y,r,w,ink){
  ctx.beginPath();ctx.strokeStyle=ink;ctx.lineWidth=Math.max(1,w*scale);
  ctx.arc(x,y,Math.max(.1,r*scale),0,Math.PI*2);ctx.stroke();
 }
 function polygon(x,y,r,ink,rotation,sides){
  ctx.beginPath();
  for(let i=0;i<sides;i++){const a=rotation+i*2*Math.PI/sides;const px=x+Math.cos(a)*r*scale,py=y+Math.sin(a)*r*scale;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}
  ctx.closePath();ctx.fillStyle=ink;ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#212837';ctx.stroke();
 }
 function paint(now){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const time=(now-start)*speed,travel=Math.min(1,time/contact),after=Math.max(0,(time-contact)/tail);
  const x=sx+dx*travel,y=sy+dy*travel;
  ctx.globalAlpha=Math.min(1,Math.max(0,(1-after)*1.6));
  const arc=Math.sin(Math.PI*travel)*36*scale;
  switch(recipe.style){
   case 'spectrum':
   case 'satellite': {
    const dual=recipe.style==='satellite';
    const reach=Math.max(0,Math.min(1,(travel-.48)/.52));
    ring(sx,sy,5+14*Math.min(1,travel*2),2,color);
    if(reach)for(const offset of dual?[-7,7]:[0]){
     const yy=sy+offset*scale;
     line(sx,yy,sx+dx*reach,yy+dy*reach,dual?10:15,color);
     line(sx,yy,sx+dx*reach,yy+dy*reach,3,'#f5ffff');
    }
    break;
   }
   case 'cutter': {
    const t=after?1-after:travel,px=sx+dx*t,py=sy+dy*t-arc;
    ctx.save();ctx.translate(px,py);ctx.rotate(time*.019);ctx.strokeStyle=color;ctx.lineWidth=5*scale;
    ctx.beginPath();ctx.arc(0,0,14*scale,0,Math.PI*1.6);ctx.stroke();ctx.restore();
    break;
   }
   case 'boulders':
    for(const [i,offset] of [-1,1].entries()){const v=Math.min(1,travel*(i?1:1.3));polygon(sx+dx*v,sy+dy*v-Math.sin(v*Math.PI)*(40+i*22)*scale+offset*6*scale,13+i*2,color,v*4+i,7)}
    break;
   case 'tandem':
    for(const offset of [-1,1]){const py=y-arc+offset*12*scale;line(x-dir*36*scale,py-11*scale,x,py,7,color);
     if(travel<1&&source.naturalWidth){ctx.save();ctx.translate(x,py);ctx.scale(dir,1);ctx.drawImage(source,-23*scale,-27*scale,49*scale,49*scale);ctx.restore()}}
    break;
   case 'hammer':
    for(let j=1;j<=10;j++){const t=j/10;ring(sx+(x-sx)*t,sy+(y-sy)*t+Math.sin(Math.PI*t)*10*scale,3.4,2,color)}
    polygon(x,y,15,color,time*.01,8);
    for(let j=0;j<8;j++){const a=j*Math.PI/4+time*.01;line(x+Math.cos(a)*12*scale,y+Math.sin(a)*12*scale,x+Math.cos(a)*20*scale,y+Math.sin(a)*20*scale,4,color)}
    break;
   case 'vulcan':
    for(let j=0;j<6;j++){const t=(travel*1.9+after*.9-j*.14);if(t<0||t>1)continue;line(sx+dx*t,sy+dy*t+j%2*4,sx+dx*t-dir*12*scale,sy+dy*t+j%2*4,3,color)}
    break;
   case 'shell':
    if(travel<1){line(x-dir*35*scale,y-arc+7*scale,x,y-arc,6,color);polygon(x,y-arc,6,'#f8d4aa',0,6)}
    else for(let j=0;j<7;j++){const a=j*2.4;polygon(tx+Math.cos(a)*after*46*scale,ty+Math.sin(a)*after*46*scale,12*(1-after),j%2?color:'#ffe399',a,8)}
    break;
   case 'funnels':
    for(let j=0;j<4;j++){
     const a=j*1.57+.4,opening=Math.min(1,travel*1.6),px=sx+dx*.48*opening+Math.cos(a)*53*scale*opening,py=sy+dy*.48*opening+Math.sin(a)*48*scale*opening;
     polygon(px,py,6,color,a,4);
     if(travel>.64){const t=Math.min(1,(travel-.64)/.36);line(px,py,px+(tx-px)*t,py+(ty-py)*t,2,'#ffb7cf')}
    }
    break;
  }
  if(time>=contact)for(const [vx,vy] of victims){
   ring(vx,vy,7+after*35,3*(1-after)+1,color);
   for(let j=0;j<8;j++){const a=j*Math.PI/4,dist=9+after*32;line(vx+Math.cos(a)*dist*scale,vy+Math.sin(a)*dist*scale,vx+Math.cos(a)*(dist+7)*scale,vy+Math.sin(a)*(dist+7)*scale,2,color)}
  }
  ctx.globalAlpha=1;
  if(now-start<duration&&!skip)frame=requestAnimationFrame(paint);
 }
 frame=requestAnimationFrame(paint);
 return ()=>{cancelAnimationFrame(frame);canvas.remove()};
}
