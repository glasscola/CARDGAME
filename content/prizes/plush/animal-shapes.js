const part = (at,size,options={}) => ({at,size,...options});
const feet = (x,y,z,size) => [-z,z].flatMap(side=>[-x,x].map(front=>
  part([front,y,side],size,{tone:'inner',role:'foot',mass:.012})));
const pair = (x,y,z,size,options={}) => [-1,1].map(side=>
  part([x,y,side*z],size,{...options,roll:side*(options.roll ?? 0)}));
const tail = (at,size,roll=0) => part(at,size,{roll,role:'tail',mass:.014});
const head = (at,size) => part(at,size,{role:'head'});
const body = size => part([0,0,0],size,{role:'body'});
const fin = (at,size,roll=0,tone='fur') => part(at,size,{roll,tone,role:'fin',mass:.009});
const ear = (at,size,roll=0) => part(at,size,{roll,role:'ear',mass:.009});
const snout = (at,size,tone='bib') => part(at,size,{tone,role:'snout',mass:.015});

const giraffe = [
  body([.29,.19,.165]),head([-.31,.55,.006],[.145,.105,.125]),
  part([-.221,.315,0],[.105,.305,.10],{roll:.24,role:'neck',mass:.037}),
  ...feet(.19,-.235,.107,[.065,.18,.065]),
  ...pair(-.256,.573,.116,[.085,.045,.062],{role:'ear',tone:'inner'}),
  ...pair(-.303,.66,.064,[.028,.067,.027],{role:'horn',tone:'inner',mass:.004}),
  snout([-.418,.515,.006],[.094,.065,.093]),tail([.30,-.02,0],[.032,.10,.033],.38)
];
const elephant = [
  body([.29,.245,.204]),head([-.251,.095,0],[.185,.188,.17]),
  ...feet(.17,-.198,.117,[.091,.16,.083]),
  ...pair(-.206,.106,.169,[.151,.198,.052],{role:'ear',mass:.012}),
  part([-.42,-.037,.005],[.081,.161,.077],{roll:-.21,role:'trunk',mass:.025}),
  part([-.484,-.141,.005],[.091,.063,.067],{roll:.30,role:'trunk',mass:.012}),
  tail([.296,-.075,0],[.036,.099,.034],.38)
];
const shark = [
  body([.392,.167,.195]),head([-.286,.001,0],[.258,.144,.177]),
  fin([-.007,.179,0],[.101,.156,.052],-.32),
  ...pair(-.07,-.072,.168,[.159,.052,.117],{role:'fin',mass:.01}),
  tail([.344,.006,0],[.145,.084,.086]),
  fin([.477,.098,0],[.083,.148,.041],-.50),fin([.476,-.062,0],[.064,.104,.037],.46)
];
const turtle = [
  body([.302,.168,.244]),head([-.308,-.032,0],[.124,.094,.112]),
  ...feet(.174,-.095,.186,[.103,.062,.108]),
  part([.047,.054,0],[.279,.18,.228],{role:'shell',tone:'inner',mass:.044}),tail([.296,-.081,0],[.082,.034,.039],.20)
];
const otter = [
  body([.191,.312,.147]),head([0,.289,.021],[.147,.133,.125]),
  ...[-1,1].map(s=>ear([s*.127,.355,.020],[.047,.046,.036])),
  ...[-1,1].map(s=>part([s*.118,.015,.118],[.056,.133,.074],{roll:s*.51,role:'foot',mass:.012})),
  ...[-1,1].map(s=>part([s*.102,-.269,.032],[.077,.092,.085],{role:'foot',mass:.011})),
  tail([.076,-.383,-.036],[.067,.189,.069],.58)
];
const penguin = [
  body([.234,.313,.208]),head([0,.245,.013],[.175,.162,.160]),
  ...[-1,1].map(s=>fin([s*.211,-.026,.008],[.064,.172,.085],s*.34)),
  ...[-1,1].map(s=>part([s*.10,-.294,.081],[.093,.058,.129],{role:'foot',tone:'accent',mass:.014})),
  snout([0,.22,.165],[.066,.039,.067],'accent')
];
const fox = [
  body([.248,.160,.151]),head([-.227,.124,.024],[.154,.135,.135]),
  ...feet(.145,-.176,.102,[.061,.107,.063]),
  ...pair(-.237,.240,.094,[.057,.105,.045],{role:'ear',point:true}),
  snout([-.347,.080,.026],[.108,.063,.093]),
  tail([.284,.034,.01],[.106,.242,.105],-1.14)
];
const hippo = [
  body([.276,.19,.193]),head([-.235,.063,0],[.168,.150,.166]),
  ...feet(.148,-.172,.122,[.085,.112,.077]),
  ...pair(-.173,.193,.104,[.049,.051,.035],{role:'ear'}),
  snout([-.363,-.012,0],[.165,.117,.161],'inner'),tail([.270,-.021,0],[.053,.041,.038])
];
const zebra = [
  body([.269,.157,.152]),head([-.278,.262,0],[.151,.100,.101]),
  part([-.194,.151,0],[.099,.199,.091],{roll:.40,role:'neck',mass:.022}),
  ...feet(.169,-.181,.100,[.059,.145,.059]),
  ...pair(-.237,.347,.077,[.042,.071,.032],{role:'ear'}),
  snout([-.385,.212,0],[.085,.056,.078],'inner'),tail([.273,-.031,0],[.035,.101,.032],.58)
];
const rhino = [
  body([.290,.203,.185]),head([-.255,.042,0],[.182,.148,.150]),
  ...feet(.166,-.175,.106,[.087,.126,.078]),
  ...pair(-.190,.162,.091,[.041,.069,.038],{role:'ear'}),
  part([-.381,.147,0],[.056,.100,.051],{roll:.34,role:'horn',point:true,tone:'bib',mass:.012}),
  snout([-.362,-.029,0],[.116,.090,.124],'inner')
];
const crocodile = [
  body([.306,.125,.172]),head([-.218,.044,0],[.157,.112,.138]),
  snout([-.358,-.001,0],[.206,.078,.132]),
  ...feet(.159,-.113,.155,[.097,.052,.093]),
  tail([.315,.01,0],[.197,.067,.079]),tail([.469,.026,0],[.114,.047,.053],.20)
];
const whale = [
  body([.366,.194,.206]),head([-.249,.032,0],[.213,.177,.198]),
  ...pair(-.027,-.068,.178,[.136,.053,.111],{role:'fin',mass:.010}),
  tail([.346,.031,0],[.168,.083,.092]),
  ...pair(.494,.057,.089,[.104,.055,.134],{role:'fin',mass:.008})
];
const octopus = [
  body([.194,.170,.176]),head([0,.127,.01],[.215,.213,.188]),
  ...Array.from({length:8},(_,i)=>{
    const a=i*Math.PI/4;
    return part([.187*Math.cos(a),-.133,.174*Math.sin(a)],[.106,.073,.109],{role:'foot',tone:i%2 ? 'fur' : 'inner',mass:.009});
  })
];
const duck = [
  body([.252,.166,.188]),head([-.168,.202,.018],[.147,.144,.132]),
  ...pair(.016,.022,.151,[.147,.092,.052],{role:'fin',mass:.010}),
  ...pair(-.03,-.153,.091,[.102,.042,.073],{role:'foot',tone:'accent'}),
  snout([-.292,.156,.02],[.092,.034,.084],'accent'),
  tail([.203,.089,0],[.093,.071,.101],.53)
];
const frog = [
  body([.201,.137,.195]),head([-.096,.091,0],[.184,.109,.163]),
  ...pair(-.157,.171,.108,[.058,.057,.053],{role:'eyeBump',mass:.006}),
  ...pair(.123,-.062,.133,[.141,.097,.113],{role:'foot',mass:.016}),
  ...pair(-.131,-.086,.147,[.081,.045,.091],{role:'foot',mass:.010})
];
const lion = [
  ...fox.slice(0,6),
  ...pair(-.224,.236,.099,[.058,.053,.050],{role:'ear'}),
  snout([-.337,.085,.023],[.085,.062,.089]),
  tail([.305,-.016,.015],[.037,.163,.038],-.92)
];
const panda = [
  body([.239,.258,.191]),head([0,.214,.016],[.204,.167,.167]),
  ...[-1,1].flatMap(s=>[
    ear([s*.147,.337,.014],[.073,.074,.049]),
    part([s*.187,-.055,.026],[.079,.131,.093],{role:'foot',tone:'inner',roll:s*.42}),
    part([s*.112,-.239,.095],[.093,.074,.108],{role:'foot',tone:'inner'})
  ])
];

export const animalShapes = {giraffe,elephant,shark,turtle,otter,penguin,fox,hippo,zebra,rhino,crocodile,whale,octopus,duck,frog,lion,panda};
export const uprightAnimals = new Set(['otter','penguin','panda']);
export const sideFacing = new Set(['giraffe','elephant','shark','turtle','fox','hippo','zebra','rhino','crocodile','whale','duck','frog','lion']);
