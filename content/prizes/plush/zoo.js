const animal = (name,shape,[fur,inner,bib,ribbon],bodyMass,headMass,friction,fuzz=.040) => ({
  names:[name],shape,colors:[{fur,inner,bib,ribbon}],bodyMass,headMass,friction,fuzz
});

export const zoo = {
  giraffe:animal('버터 기린','giraffe',[0xefb957,0xa16b40,0xffe6a6,0x925430],.071,.039,.84),
  elephant:animal('잔잔한 코끼리','elephant',[0x648aa3,0xbdb9c7,0xabbccc,0xd69aab],.103,.075,.96),
  hippo:animal('모브 하마','hippo',[0x897aa6,0xb98fae,0xf0c7d3,0x6c5679],.104,.066,.94),
  zebra:animal('줄무늬 얼룩말','zebra',[0xe1d5b9,0x504d59,0xf2e5ca,0x373742],.075,.041,.82),
  rhino:animal('자갈 코뿔소','rhino',[0x81938b,0x576c67,0xdfcba7,0x536356],.103,.085,.96),
  crocodile:animal('이끼 악어','crocodile',[0x5b8654,0x427451,0xd5ce89,0x37634d],.092,.054,.86),
  whale:animal('파랑 고래','whale',[0x477fa8,0x315d82,0xcee5e6,0x78b8c8],.082,.067,.75),
  octopus:animal('산딸기 문어','octopus',[0xba5777,0x9f4266,0xf2acaf,0xf7ccbe],.067,.073,.91),
  constellationGiraffe:{...animal('별자리 기린','giraffe',[0x314b80,0x7b8dbb,0xd5e1eb,0xe6eafa],.071,.039,.84),special:true,motif:'stars'},
  cloudElephant:{...animal('구름 코끼리','elephant',[0x79aeca,0xe1a6b9,0xe1ecf3,0xfff2d7],.103,.075,.96),special:true,motif:'clouds'},
  abyssShark:{...animal('심해 상어','shark',[0x213c60,0x367f87,0xc1ddd7,0x6fd1c6],.086,.055,.77),special:true,motif:'waves'},
  coralTurtle:{...animal('산호 거북이','turtle',[0x83a794,0xe47671,0xf4d9b9,0xf8b3b1],.090,.040,.95),special:true,motif:'coral'}
};

export const zooKinds = [
  'giraffe','elephant','shark','turtle','otter','penguin','fox','hippo','lion','panda',
  'crocodile','zebra','rhino','octopus','whale','duck','frog','kitten','bunny','teddy',
  'constellationGiraffe','cloudElephant','abyssShark','coralTurtle'
];
