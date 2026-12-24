// Try the word filter (server/words.js), or teach it a word.
//   node tools/words.mjs "a sentence"                 shows what others would read, and whether it would do as a name
//   node tools/words.mjs --add word|start|part|fine|split x  a whole word, the start of one, anywhere in one, an innocent word, or one people cut in pieces
// After adding, put the server online again (server/README.md).
import fs from 'node:fs';
const file = new URL('../server/words.js', import.meta.url), [a, kind, w] = process.argv.slice(2), rot = s => s.replace(/[a-z]/g, c => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97));
if (a === '--add') {
  let s = fs.readFileSync(file, 'utf8'); const r = new RegExp(`(\\n  ${kind}: '[^']*)'`); if (!w || !r.test(s)) throw new Error('say: --add word|start|part|fine|split <the word>');
  fs.writeFileSync(file, s.replace(r, (m, q) => `${q} ${rot(w.toLowerCase())}'`)); console.log(`added to ${kind}`);
} else {
  const { cleanChat, cleanName } = await import(file); console.log('chat:', cleanChat(a).text); console.log('name:', cleanName(a) || '(not allowed)');
}
