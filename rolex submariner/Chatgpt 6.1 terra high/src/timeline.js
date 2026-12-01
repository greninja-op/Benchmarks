// Deterministic progress-controlled state; ambient seconds are handled separately.
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const ease=(a,b,p)=>{let t=clamp((p-a)/(b-a));return t*t*(3-2*t)};
export const pulse=(a,b,c,d,p)=>ease(a,b,p)*(1-ease(c,d,p));
export const phases=[
 {id:'arrival',start:0,end:.1,label:'Arrival in the studio'},
 {id:'date',start:.1,end:.18,label:'Date and sapphire'},
 {id:'crown',start:.18,end:.3,label:'Crown and time'},
 {id:'bezel',start:.3,end:.36,label:'The ceramic bezel'},
 {id:'front',start:.36,end:.49,label:'Anatomy, front'},
 {id:'rear',start:.49,end:.59,label:'Architecture, rear'},
 {id:'lume',start:.59,end:.72,label:'Chromalight'},
 {id:'predive',start:.72,end:.8,label:'Before the dive'},
 {id:'impact',start:.8,end:.87,label:'The moment of impact'},
 {id:'depth',start:.87,end:.95,label:'Depth and performance'},
 {id:'finale',start:.95,end:1,label:'The final signature'}];
export function sample(p){p=clamp(p);let phase=phases.find((x,i)=>p>=x.start&&(p<x.end||i===phases.length-1));return {p,phase:phase.id,phaseLabel:phase.label,phaseIndex:phases.indexOf(phase),date:p<.14?28:p<.16?29:30,crown:ease(.18,.23,p)*(1-ease(.26,.30,p)),setting:p>=.23&&p<.28,settingTurn:ease(.23,.27,p),bezel:Math.floor(ease(.30,.34,p)*12)/60*Math.PI*2,explosion:ease(.36,.46,p)*(1-ease(.55,.59,p)),rear:pulse(.47,.52,.54,.59,p),lume:pulse(.59,.68,.70,.74,p),water:ease(.76,.80,p),submerged:ease(.81,.88,p),depth:ease(.87,.94,p),final:ease(.95,1,p)} }
