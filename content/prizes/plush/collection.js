const appearance = (fur,inner,bib,ribbon)=>({fur,inner,bib,ribbon});

function animal(name,base,options,colors) {
  return {
    names:[name], bodyMass:base==='round' ? .078 : .065, headMass:.062, friction:.86, fuzz:.052,
    body:base==='round' ? [.277,.267,.183] : [.249,.287,.166],
    head:[.244,.207,.176], ears:'round', earHeight:.432, earAt:.158,
    muzzle:false, decoration:'', special:false, ...options,
    colors:colors.map(palette=>appearance(...palette))
  };
}

export const collection = {
  fox:animal('단풍 여우','long',{ears:'pointed',earHeight:.472,head:[.247,.198,.182],decoration:'fox',fuzz:.048},[
    [0xd26b36,0xf8bc89,0xf7e1c6,0x42677c],[0xc15f48,0xfac5a7,0xf6e0cd,0x527a65]
  ]),
  panda:animal('대나무 판다','round',{head:[.257,.221,.193],decoration:'panda',muzzle:true},[
    [0xe5dbcd,0x2e3941,0xf3e7d7,0x2a8d6a],[0xf1e6d8,0x434851,0xf8ebdc,0x507562]
  ]),
  koala:animal('유칼립투스 코알라','round',{earSize:[.139,.113,.088],earAt:.207,decoration:'koala',fuzz:.072},[
    [0x8896a4,0xbcc9cc,0xe4e1dd,0x559070],[0xa3a6b5,0xc5becd,0xe9e0e7,0x7c649c]
  ]),
  raccoon:animal('숲속 라쿤','long',{ears:'pointed',earHeight:.437,decoration:'raccoon'},[
    [0xa18f83,0xd8baaa,0xefe1d1,0x5a576d],[0x8994a4,0xbab7bf,0xe5e6e2,0x88503e]
  ]),
  fawn:animal('점박이 사슴','long',{ears:'long',earSize:[.079,.140,.070],earHeight:.438,earAt:.195,decoration:'fawn',muzzle:true},[
    [0xc09667,0xe9b6a0,0xf1dbbb,0x766670],[0xaf7e60,0xe1a895,0xead5b8,0x3b7667]
  ]),
  hamster:animal('호두 햄스터','round',{head:[.258,.241,.203],earSize:[.068,.067,.050],earHeight:.43,decoration:'hamster',body:[.295,.243,.202]},[
    [0xd5a16a,0xefbd94,0xf4dfbc,0xb54e54],[0xb78368,0xf0b69c,0xf9e3cd,0x50778b]
  ]),
  otter:animal('조개 수달','long',{earSize:[.069,.070,.057],earAt:.17,earHeight:.412,decoration:'otter',muzzle:true,head:[.238,.208,.168]},[
    [0x997058,0xc3977d,0xe7caae,0x358298],[0xa68168,0xd5aa90,0xedd6ba,0x4c6892]
  ]),
  puppy:animal('늘어진 귀 강아지','round',{ears:'floppy',earSize:[.091,.158,.078],earHeight:.348,earAt:.225,decoration:'puppy',muzzle:true},[
    [0xe0b885,0xa46747,0xf6dbb9,0x416f94],[0xbd8a65,0x85583f,0xead2b5,0x638354]
  ]),
  lamb:animal('구름 양','round',{ears:'floppy',earSize:[.085,.126,.078],earHeight:.369,earAt:.22,decoration:'lamb',fuzz:.092},[
    [0xe8ddc9,0xd8ad9b,0xf2e4d2,0x8b73a8],[0xd5c5cc,0xcda4a8,0xeee1e7,0x789e91]
  ]),
  lion:animal('해바라기 사자','round',{head:[.243,.204,.182],earSize:[.078,.078,.054],decoration:'lion',muzzle:true,fuzz:.085},[
    [0xdfaa61,0xbd6c3a,0xfae2b7,0x3c7c74],[0xd49653,0xa9573e,0xf3d2a1,0x566d9c]
  ]),
  penguin:animal('얼음 펭귄','round',{ears:'hidden',head:[.235,.193,.171],decoration:'penguin',body:[.288,.275,.204],fuzz:.032},[
    [0x596d8a,0x344d67,0xf3ecdf,0xd58c4d],[0x68778a,0x48596f,0xf1e9df,0xba6b5c]
  ]),
  owl:animal('달숲 올빼미','round',{ears:'pointed',earSize:[.082,.087,.062],earHeight:.46,decoration:'owl',head:[.260,.231,.186]},[
    [0xac886e,0x775747,0xefdbc0,0xb98b41],[0x9384a6,0x66566f,0xe9dce6,0xc09660]
  ]),
  duck:animal('레몬 오리','round',{ears:'hidden',head:[.238,.211,.183],decoration:'duck',body:[.281,.249,.208],fuzz:.035},[
    [0xf2ca66,0xdf9253,0xf7e1ac,0xd8a34e],[0xf4dba0,0xe49d55,0xffebbc,0x609990]
  ]),
  frog:animal('연잎 개구리','round',{earAt:.154,earHeight:.417,earSize:[.091,.090,.071],head:[.259,.182,.187],decoration:'frog',fuzz:.029},[
    [0x83ab6e,0xc7d8a4,0xdee5b8,0xde8b80],[0x7bb1a0,0xa6d0b8,0xdcead0,0xe5af67]
  ]),
  axolotl:animal('복숭아 아홀로틀','long',{ears:'frill',earSize:[.086,.132,.054],earHeight:.351,earAt:.218,head:[.268,.178,.180],decoration:'axolotl',fuzz:.037},[
    [0xe8aeb6,0xd87592,0xf6dde4,0x856cab],[0xddbadf,0xa677c3,0xf1e1ee,0x5c849f]
  ]),
  turtle:animal('이끼 거북이','round',{ears:'hidden',head:[.199,.186,.150],body:[.297,.247,.205],decoration:'turtle',fuzz:.035},[
    [0x97ae70,0x686d49,0xe7e5ae,0x6e8f52],[0x8fbbb0,0x557f75,0xe2e4bb,0xc29850]
  ]),
  shark:animal('파도 상어','long',{ears:'hidden',head:[.256,.221,.191],decoration:'shark',body:[.242,.29,.177],fuzz:.031},[
    [0x6f92b4,0x547a9e,0xe6edf0,0x407e91],[0x8c90ad,0x656f94,0xece7ed,0x9484b0]
  ]),
  moonRabbit:animal('은하 토끼','long',{ears:'long',earSize:[.082,.207,.069],earHeight:.529,decoration:'moon',muzzle:true,special:true,fuzz:.067},[
    [0x9a98cf,0xd2b6e9,0xe7def7,0xf6d193],[0x8882bd,0xc8ade8,0xeadff2,0xf5d799]
  ]),
  cometDragon:animal('혜성 용','long',{ears:'pointed',earHeight:.459,head:[.253,.202,.183],decoration:'dragon',special:true},[
    [0x626eaa,0xdb9b80,0xe9c5ab,0xf3c878],[0x647e9f,0xcb9ac4,0xe2cee6,0xf6d394]
  ]),
  auroraBear:animal('오로라 곰','round',{earSize:[.098,.104,.079],decoration:'aurora',muzzle:true,special:true,fuzz:.086},[
    [0x7eb9b0,0x9c7fbe,0xf0e2f0,0xf7d590],[0xa49ace,0x81b8b4,0xe5eaef,0xf7d99b]
  ]),
  captainPenguin:animal('별빛 선장 펭귄','round',{ears:'hidden',decoration:'captain',fuzz:.035,special:true},[
    [0x415a7c,0x334765,0xf4ebd7,0xf0c86b],[0x4d5978,0x3d4e6b,0xf1e7d7,0xf5ca75]
  ])
};
