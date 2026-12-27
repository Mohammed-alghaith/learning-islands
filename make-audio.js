// Packs the recordings in voice/out into the games as MP3. Record missing lines first: node make-audio.js jobs && ./voice/speak.sh out/jobs.json
// Then run: node make-audio.js
const fs = require('fs'), { promisify } = require('util'), run = promisify(require('child_process').execFile), { sets, id } = require('./lines.js'), dir = __dirname + '/voice/';
const picks = fs.existsSync(dir + 'picks.json') ? JSON.parse(fs.readFileSync(dir + 'picks.json')) : {}; // id -> seed of the best take, when it is not the first
const wav = t => `${dir}out/${id(t)}.${picks[id(t)] || 1}.wav`, OUT = { letters: ['game/audio.js', 'CLIPS', '48k'], numbers: ['numbers/audio.js', 'CLIPS', '48k'], names: ['game/names-audio.js', 'NAME_CLIPS', '32k'] };
if (process.argv[2] === 'jobs') { const jobs = {}; for (const s in sets) for (const t of Object.values(sets[s])) if (!fs.existsSync(wav(t))) jobs[id(t)] = t; fs.writeFileSync(dir + 'out/jobs.json', JSON.stringify({ jobs, steps: 16 })); return console.log(Object.keys(jobs).length, 'lines to record'); }
(async () => {
  for (const s in sets) {
    const todo = Object.keys(sets[s]), clips = Object.fromEntries(todo.map(k => [k, ''])), [out, name, rate] = OUT[s];
    await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) {
      const k = todo.shift(), slow = /^[lw]\d+$/.test(k) && s !== 'names' ? 'atempo=0.7,' : ''; // single words are said slower
      clips[k] = (await run('ffmpeg', ['-v', 'error', '-i', wav(sets[s][k]), '-af', slow + 'loudnorm=I=-16,apad=pad_dur=0.05', '-ar', '24000', '-ac', '1', '-b:a', rate, '-map_metadata', '-1', '-f', 'mp3', '-'], { encoding: 'buffer', maxBuffer: 1e7 })).stdout.toString('base64');
    } }));
    fs.writeFileSync(`${__dirname}/${out}`, `// Made by make-audio.js: MP3 clips as base64. Voice: SILMA TTS v1\nconst ${name} = ${JSON.stringify(clips, null, 1)};\n`); console.log(s, Object.keys(clips).length);
  }
})();
