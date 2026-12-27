// Records letters.js, numbers.js and names.js with the Mac's Arabic voice into audio/, then packs them for the game.
// Run: node make-audio.js        (records only clips whose text changed)
const fs=require('fs'),vm=require('vm'),{promisify}=require('util'),run=promisify(require('child_process').execFile),os=require('os');
const read=f=>fs.readFileSync(`${__dirname}/${f}`,'utf8'),load=(f,out)=>vm.runInNewContext(read(f)+';('+out+')');
const cut='silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse',tmp=fs.mkdtempSync(os.tmpdir()+'/say-');
function content(file){const {ITEMS,LINES,LINES_F}=load(file,'{ITEMS,LINES,LINES_F}'),t={};
  ITEMS.forEach((l,i)=>{t['l'+i]=l[1];if(l[3])t['w'+i]=l[3];});Object.assign(t,LINES);for(const k in LINES_F)t[k+'_f']=LINES_F[k];return t;}
const NAMES=load('game/names.js','NAMES'),names={};for(const g in NAMES)NAMES[g].forEach((n,i)=>names[g+i]='يَا '+n.replace(/_/g,' '));
async function set(folder,texts,out,variable,rate){
  const dir=`${__dirname}/audio/${folder}`,log=dir+'/texts.json',old=fs.existsSync(log)?JSON.parse(fs.readFileSync(log)):{},keys=Object.keys(texts);fs.mkdirSync(dir,{recursive:true});
  const todo=keys.filter(k=>old[k]!==texts[k]||!fs.existsSync(`${dir}/${k}.mp3`)),n=todo.length;
  await Promise.all(Array.from({length:6},async()=>{while(todo.length){const k=todo.shift(),a=`${tmp}/${folder}-${k}.aiff`;await run('say',['-v','Majed','-r','135','-o',a,texts[k]]);
    await run('ffmpeg',['-y','-loglevel','error','-i',a,'-af',cut+',loudnorm=I=-16','-ar','24000','-ac','1','-b:a',rate,`${dir}/${k}.mp3`]);}}));
  fs.writeFileSync(log,JSON.stringify(texts,null,1));
  fs.writeFileSync(`${__dirname}/${out}`,`// Made by make-audio.js: MP3 clips as base64\nconst ${variable} = ${JSON.stringify(Object.fromEntries(keys.map(k=>[k,fs.readFileSync(`${dir}/${k}.mp3`,'base64')])),null,1)};\n`);
  console.log(folder,'recorded',n,'of',keys.length);
}
(async()=>{await set('letters',content('game/letters.js'),'game/audio.js','CLIPS','48k');await set('numbers',content('numbers/numbers.js'),'numbers/audio.js','CLIPS','48k');await set('names',names,'game/names-audio.js','NAME_CLIPS','32k');})();
