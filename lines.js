// Every spoken line of both games: {folder: {clip name: text}}. id(text) names its recording, so equal texts are recorded once.
const fs = require('fs'), vm = require('vm'), load = (f, out) => vm.runInNewContext(fs.readFileSync(`${__dirname}/${f}`, 'utf8') + ';(' + out + ')');
function content(file) {
  const { ITEMS, LINES, LINES_F } = load(file, '{ITEMS,LINES,LINES_F}'), t = {};
  ITEMS.forEach((l, i) => { t['l' + i] = l[1]; if (l[3]) t['w' + i] = l[3]; }); Object.assign(t, LINES); for (const k in LINES_F) t[k + '_f'] = LINES_F[k]; return t;
}
const NAMES = load('game/names.js', 'NAMES'), names = {}; for (const g in NAMES) NAMES[g].forEach((n, i) => names[g + i] = 'يَا ' + n.replace(/_/g, ' '));
module.exports = { sets: { letters: content('game/letters.js'), numbers: content('numbers/numbers.js'), names }, id: t => require('crypto').createHash('sha1').update(t).digest('hex').slice(0, 10) };
