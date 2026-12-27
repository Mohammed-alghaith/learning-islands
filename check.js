// Run: node check.js  (letters and numbers are complete, and every clip exists and is audible)
const fs=require('fs'),vm=require('vm'),assert=require('assert'),{promisify}=require('util'),run=promisify(require('child_process').execFile);
const load=(files,out)=>vm.runInNewContext(files.map(f=>fs.readFileSync(`${__dirname}/${f}`,'utf8')).join('')+';('+out+')');
const L=load(['game/letters.js','game/audio.js'],'{ITEMS,LINES,LINES_F,CLIPS}'),N=load(['numbers/numbers.js','numbers/audio.js'],'{ITEMS,LINES,LINES_F,CLIPS}'),P=load(['game/names.js','game/names-audio.js'],'{NAMES,NAME_CLIPS}');
assert.equal(L.ITEMS.map(l=>l[0]).join(''),'أبتثجحخدذرزسشصضطظعغفقكلمنهوي');
for(const l of L.ITEMS){assert(l[2].startsWith(l[0]),l[2]);assert.equal(l[3].replace(/[\u064B-\u0652]/g,''),l[2]);}
assert.equal(N.ITEMS.map(l=>l[0]).join(),Array.from({length:20},(_,i)=>i+1).join());
const want=[];for(const [f,G] of [['letters',L],['numbers',N]])for(const k of [...G.ITEMS.flatMap((l,i)=>l[3]?['l'+i,'w'+i]:['l'+i]),...Object.keys(G.LINES),...Object.keys(G.LINES_F).map(k=>k+'_f')])want.push([f,k,G.CLIPS[k]]);
for(const g in P.NAMES)P.NAMES[g].forEach((_,i)=>want.push(['names',g+i,P.NAME_CLIPS[g+i]]));
const n=want.length,tmp=fs.mkdtempSync(require('os').tmpdir()+'/clips-');
(async()=>{await Promise.all(Array.from({length:8},async()=>{while(want.length){const [f,k,c]=want.shift();assert(c,'missing '+k);
  const file=`${tmp}/${f}-${k}.mp3`;fs.writeFileSync(file,c,'base64');const {stderr:e}=await run('ffmpeg',['-i',file,'-af','volumedetect','-f','null','-']),v=+e.match(/max_volume: (\S+)/)?.[1],s=+(e.match(/Duration: 00:00:(\S+?),/)||[])[1];assert(v>-20&&s>.25&&s<8,`${f}/${k}: ${v}dB ${s}s`);}}));
  console.log('ok',n,'clips');})();
