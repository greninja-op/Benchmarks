export const chapters = [
  {start:0,end:.10,page:3,menu:'Arrival',title:'Submariner',eyebrow:'SUBMARINER DATE · 126613LB',copy:'Oystersteel, 18 ct yellow gold, and a dial that changes with the light.'},
  {start:.10,end:.18,page:4,menu:'The date',title:'Through sapphire',eyebrow:'OPTICS · CYCLOPS LENS',copy:'The curved lens magnifies the calendar at three o’clock.'},
  {start:.18,end:.30,page:5,menu:'The crown',title:'Set in motion',eyebrow:'MECHANICS · TRIPLOCK',copy:'The crown unscrews and pulls out. The seconds stop while the minute and hour hands move together.'},
  {start:.30,end:.36,page:6,menu:'The bezel',title:'Measure the dive',eyebrow:'CERAMIC · 60-MINUTE SCALE',copy:'Gold graduations mark a unidirectional Cerachrom bezel.'},
  {start:.36,end:.49,page:7,menu:'Front anatomy',title:'Inside the Oyster',eyebrow:'ENGINEERING · FRONT ASSEMBLY',copy:'Sapphire, bezel, hands, dial, and calendar separate along the assembly axis.'},
  {start:.49,end:.59,page:8,menu:'Rear anatomy',title:'Calibre 3235',eyebrow:'ENGINEERING · REAR ASSEMBLY',copy:'The rotor and bridges reveal the architecture of the self-winding movement.'},
  {start:.59,end:.72,page:9,menu:'Chromalight',title:'After the light',eyebrow:'LEGIBILITY · CHROMALIGHT',copy:'In darkness, blue luminescence picks out the markers, hands, and bezel pip.'},
  {start:.72,end:.80,page:10,menu:'Before the dive',title:'At the surface',eyebrow:'TRANSITION · DRY AIR',copy:'The assembled watch pauses above the waterline with the crown sealed.'},
  {start:.80,end:.87,page:11,menu:'Water entry',title:'Breaking the surface',eyebrow:'IMMERSION · WATER ENTRY',copy:'Ripples spread as the watch passes through the air–water boundary.'},
  {start:.87,end:.95,page:12,menu:'Depth',title:'300 m',eyebrow:'RATED WATER RESISTANCE',copy:'1,000 ft. A cinematic illustration of the manufacturer’s depth rating.'},
  {start:.95,end:1,page:13,menu:'Finale',title:'Submariner',eyebrow:'OYSTER PERPETUAL · SUBMARINER DATE',copy:'41 mm · Yellow Rolesor · Calibre 3235'}
] as const;
export const chapterStops=[.06,.14,.26,.32,.46,.52,.69,.795,.84,.93,1];
export const clamp=(n:number)=>Math.max(0,Math.min(1,n));
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export function smooth(a:number,b:number,x:number) {
  const t=clamp((x-a)/(b-a));
  return t*t*(3-2*t);
}
export function state(p:number,time:number) {
  p=clamp(p);
  const crownOut=.18*smooth(.185,.212,p)+.24*smooth(.214,.23,p)-
    .24*smooth(.265,.275,p)-.18*smooth(.275,.29,p);
  const winding=smooth(.229,.266,p);
  const hacked=p>=.23 && p<.284;
  const hold=smooth(.215,.23,p)*(1-smooth(.284,.304,p));
  const secondsClock=mix(time,9,hold);
  const dateStep=smooth(.133,.140,p)+smooth(.153,.160,p);
  const bezelSteps=Math.floor(smooth(.300,.332,p)*10+1e-8);
  const front=smooth(.363,.46,p)*(1-smooth(.502,.534,p));
  const rear=smooth(.474,.523,p)*(1-smooth(.55,.586,p));
  const dark=smooth(.601,.675,p)*(1-smooth(.710,.754,p));
  const wet=smooth(.764,.795,p);
  const impact=smooth(.810,.837,p);
  const depth=smooth(.83,.947,p);
  const phase=chapters.findLastIndex(c=>p>=c.start);
  const turn=2*Math.PI;
  return {progress:p,phase,crownOut,hacked,dateStep,bezelSteps,front,rear,dark,wet,impact,depth,
    waterLevel:-2.57,
    mode:['NORMAL_TIMEKEEPING','DATE_SETTING',crownOut<.002?'NORMAL_TIMEKEEPING':
      p<.23?'CROWN_UNSCREWING':p<.269?'TIME_SETTING':'CROWN_RESEALING','BEZEL_ADJUSTMENT','EXPLODED_INSPECTION',
      p<.55?'EXPLODED_INSPECTION':'REASSEMBLY','LUME_DISPLAY','PRE_DIVE','WATER_ENTRY','UNDERWATER','FINALE'][phase],
    crownRotation:(smooth(.184,.218,p)*2.25 + winding*2.7-smooth(.273,.295,p)*2.25)*turn,
    secondsRotation:-Math.floor(secondsClock*8)/480*turn,
    minuteRotation:-((8+time/60)/60+winding*.72)*turn,
    hourRotation:-((10+(8+time/60)/60)/12+winding*.72/12)*turn,
    rootY:1.12*smooth(.718,.799,p)-.87*smooth(.80,.823,p)-6.26*smooth(.819,.870,p)-1.9*smooth(.878,.945,p)
  };
}

// p, local yaw/pitch/roll, orbit distance, center target in watch-local coordinates.
export const views = [
  [0,-1.12,-.11,-1.52,6.40,0,.02,.12],
  [.06,-1.12,-.11,-1.52,6.40,0,.02,.12],
  [.10,-.08,.02,-.02,5.95,0,.02,.22],
  [.124,-.11,.04,.025,2.85,.47,.02,.38],
  [.166,-.10,.10,.02,2.47,.50,.00,.39],
  [.18,-.64,.24,-.29,3.48,.57,-.03,.12],
  [.23,-.89,.12,-.39,3.55,.76,-.025,.195],
  [.276,-.75,.18,-.30,3.43,.73,-.015,.165],
  [.30,-.47,.30,-.20,3.52,.025,.63,.26],
  [.331,-.41,.26,-.12,3.55,.025,.65,.270],
  [.36,-.80,.13,-.03,11.9,.0,.0,0],
  [.46,-1.19,.04,0,13.5,0,0,.98],
  [.488,-1.62,.01,-.02,14.1,0,0,.68],
  [.52,-2.49,-.12,-.06,13.25,0,0,-.93],
  [.551,-2.78,-.08,-.035,12.72,0,0,-.65],
  [.59,.02,.02,.0,10.40,0,.02,0],
  [.70,.02,.02,.0,10.40,0,.02,0],
  [.742,-.34,-.06,.06,12.9,0,-.05,0],
  [.797,-.50,.03,-.08,13.4,0,-.86,0],
  [.824,-.44,.03,-.13,13.5,0,-.60,0],
  [.853,-.39,-.02,-.21,13.7,0,.24,0],
  [.878,-.55,.11,-.28,13.2,0,.35,0],
  [.92,-.55,.10,-.22,12.4,0,.05,0],
  [.95,-.45,.09,-.17,12.1,0,.07,0],
  [1,0,0,0,12.1,0,.04,0]
] as const;
export function viewSegment(p:number) {
  const end=Math.max(1,views.findIndex((point,index)=>index>0 && p<=point[0]));
  const a=views[end-1],b=views[end];
  return {a,b,t:smooth(a[0],b[0],p)};
}
