// A small, static view of the portfolio's crossing swells landscape.
// This illustration does not encode incident or severity data.
import {LANDSCAPES} from '../js/loss-landscapes.js';
const canvas=document.querySelector('#terrain');
const ctx=canvas.getContext('2d');
if(ctx){
  const height=LANDSCAPES[1].height;
  const steps=96;
  const project=(i,j)=>{
    const x=(i/steps-.5)*7.4,z=(j/steps-.5)*7.4,h=height(x,z);
    return [360+(9*x-7*z)*5.8,249+(7*x+9*z)*2.84-h*65,h];
  };
  function stroke(a,b,color,width){
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();
  }
  const mesh=Array.from({length:steps+1},(_,i)=>Array.from({length:steps+1},(_,j)=>project(i,j)));
  canvas.width=1440;canvas.height=800;ctx.scale(2,2);
  for(let i=0;i<steps;i++)for(let j=0;j<steps;j++){
    const a=mesh[i][j],b=mesh[i+1][j],c=mesh[i+1][j+1],d=mesh[i][j+1];
    const h=c[2],light=Math.min(7,Math.max(-12,36*(a[2]-b[2]-d[2]+c[2])+16*(b[2]-d[2])));
    const shade='rgb('+(211+14*h+light)+','+(224+5*h+light)+','+(228-10*h+light)+')';
    ctx.beginPath();ctx.moveTo(a[0],a[1]);for(const p of [b,c,d])ctx.lineTo(p[0],p[1]);ctx.closePath();
    ctx.strokeStyle=ctx.fillStyle=shade;ctx.lineWidth=1.6;ctx.stroke();ctx.fill();
    if(i%4===0)stroke(a,d,'#789c964b',1.5);
    if(j%4===0)stroke(a,b,'#789c964b',1.5);
  }
}
