export const phases=['Arrival','Sapphire & date','Time setting','Cerachrom bezel','Front assembly','Calibre 3235','Chromalight','Before the dive','Water entry','Depth rating','Final signature']
export const stops=[6,13,25,32,46,52,69,80,84,92,100]
export const boundaries=[0,10,18,30,36,49,59,72,80,87,95]
export function smooth(a:number,b:number,p:number){
 const x=Math.min(1,Math.max(0,(p-a)/(b-a)))
 return x*x*(3-2*x)
}
export function mechanism(p:number,time:number){
 const s=(a:number,b:number)=>smooth(a,b,p)
 const lift=s(18,21)-s(27.5,29.4)
 const pull=s(21,23)-s(27,27.5)
 const turn=s(23,27)
 const date=s(13.62,14)+s(15.62,16)
 const state=p<10?'NORMAL_TIMEKEEPING':p<18?'DATE_SETTING':p<23?'CROWN_UNSCREWING':p<27?'TIME_SETTING':p<29.4?'CROWN_RESEALING':p<30?'NORMAL_TIMEKEEPING':p<36?'BEZEL_ADJUSTMENT':p<55?'EXPLODED_INSPECTION':p<59?'REASSEMBLY':p<72?'LUME_DISPLAY':p<80?'PRE_DIVE':p<87?'WATER_ENTRY':p<95?'UNDERWATER':'FINALE'
 const minutes=609+time/60+61*turn
 return {state,date,seconds:Math.floor(time*8)/8+36,minutes,crownX:22.3+2*lift+2.3*pull,crownAngle:Math.PI*(4*lift+6*turn),bezel:Math.round(120*s(30.4,35.7))*Math.PI/60,lume:s(62,67)-s(72,76),night:s(59.5,66)-s(72,76),drop:43+13*(1-s(80,82))-43*s(82,84)-50*s(84,87)-45*s(87,95)}
}
