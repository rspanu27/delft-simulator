// words.js: keeps names and chat decent. English and Dutch first, and the worst of a dozen other languages heard on campus.
//
// It sees through capitals, accents, look-alike letters (Cyrillic, 1337), stretched letters, l o o s e letters, wo rds in pieces
// and one letter starred out, and leaves innocent words alone that happen to contain a rude one. No list is ever complete: players
// can also hide each other (worker.js). Try it, or add a word: node tools/words.mjs
//
// The lists are written with every letter shifted by 13, so nobody has to read them here.
const LISTS = {
  word: 'shpx shpxf fuvg phag phagf ovgpu chffl chffvrf cravf pbpx pbpxf gvgf gvggvrf obbof phzf wvmm qvyqb uragnv encr encrq encvfg encvat crqb crqbf cnrqb ergneq ergneqf ergneqrq pbba pbbaf fcvp fcvpf xvxr xvxrf puvax puvaxf tbbx tbbxf cnxv cnxvf anmv anmvf xxx xlf nff nffrf snt sntf gjng gjngf cevpx cevpxf juber fgsh tgsb ahqrf ahqr gubg zvys nany nahf intvan pyvg jnax onfgneq onfgneqf genaal genaavrf arteb artebf vaprfg xhg xhgwr xhgwrf xhggra yhy yhyyra grevat syvxxre syvxxref artre artref xrpu xrpuf fyrg fyrgwr fyrggra gvrgra glshf xbyrer tiq ubre ubrera ubregwr znxnx znxnxra avxxre avxxref zbatbby zbatbyra ubzbsvry sbgmr jvpufre fpuynzcr fpujhpugry xnanxr xnanxra chgr chgrf avdhr arter fnybcr chgn chgnf chgb chgbf zvreqn wbqre pnmmb gebvn sebpvb zvapuvn puhw pvcn nzx chyn zhvr shgh shghg phein pbnvr mrov tnaqh fhxn cbeen sbqn ivnqb shx shxf shxx shxre shxref shxvat shxva shxrq shxbss shxlbh phzzvat phzzrq fuvgf fuvggl fuvggvre fuvggvrfg fuvggvat fuvggre fuvggref fuvggrq jnaxf anmvfz cbea cbeaf ubrevt wronal wronar',
  start: 'shpx spx sipx phag avtt fyhg jube snttbg encvfg xhg grevat glshf cyrhevf xnaxre avxxre zbatbby arhx tbqire syvxxre xybbgm raphy chgnva pbaane pbaanff avdh fpurvff nefpuy uheraf jvpuf sbgm xhej cvreqby bebfch fvxgve lneenx cvmq xnuon funezbhg fuvgr fuvgu fuvgs fuvgf fuvgo fuvgy jnaxr jnaxv ubrer cbeab cbeauh cbeafg',
  part: 'shpx zbgures ohyyfuvg ovgpu avttre avttn snttbg nffubyr nefrubyr pbpxfhpx qvpxurnq zlqvpx qvpxcvp oybjwbo unaqwbo wrexbss phzfubg crqbcuvy cnrqbcuvy crqbsvry gbjryurnq enturnq jrgonpx uvgyre xvyylbhefrys fhpxzl juber fyhggl xnaxre xybbgmnx xhgjvws xhgubre ubrerambba ubrerawbat tbqireqbz trarhxg irexenpug mnaqartre cvaqnartre grevatyvwre glshfyvwre uherafbua nefpuybpu fpurvffr zvfftroheg raphyre pbaaneq fnybcr ongneqr obhtabhy uvwhrchgn uvwbqrchgn znevpba craqrwb pnoeba tvyvcbyyn pnenyub ohprgn chggnan fgebam inssnaphy pbtyvba xhejn fxhejlf wronp cvreqby bebfch fvxgve fvxrevz lneenx cvmqn znqnepubq ourapubq orurapubq puhgvln funezbhgn xbfbznx oylng oywnq cvmqrp pnbavzn блят бляд хуй хуе пизд ебат ебан пидор ubefrfuvg qvcfuvg ncrfuvg ongfuvg qbtfuvg ubylfuvg bufuvg rngfuvg',
  fine: 'fphagubecr fuvgnxr fuvvgnxr nfuvgn fjnax jnaxry xhgnvfv xhgpu ubren zbatbbyf zbatbbyfr arhxvepura arhxbyya jvpuvgn xnaxnxrr artrera trartrreq fuvggnu fhffrk rffrk zvqqyrfrk pbpxcvg pbpxgnvy pbpxngbb nffnffva pynff cnff tenff tynff onff znffn avdno shxhbxn shxhfuvzn shxh cbeavp avtryyn avtry avtre xhejrany jvpugvt wronyv nffvfg nffbpvngr nffvtazrag xhgnl xhgyh xhgyhuna xhgyhnl xhgynl xhgfny xhgho xhgohqqva xhggl xhggv xhggna xhggre avdhr syvxxreg syvxxrera syvxxreraq syvxxreyvpug avttyv chggnaan arhxbz',
  split: 'shpx shpxf shpxre shpxref shpxrq shpxvat fuvg fuvgf fuvggl phag phagf ovgpu ovgpurf avttre avttref avttn avttnf snttbg snttbgf xnaxre fyhg fyhgf', // the ones people cut in pieces
};
const shift = s => s.replace(/[a-z]/g, c => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97));

const LOOKS = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '9': 'g', '@': 'a', '$': 's', '!': 'i', '|': 'i', '€': 'e', '£': 'l', '+': 't', 'ı': 'i', 'ł': 'l', 'ø': 'o', 'ß': 'ss', 'æ': 'ae', 'đ': 'd',
  'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'х': 'x', 'к': 'k', 'м': 'm', 'т': 't', 'н': 'h', 'в': 'b', 'і': 'i', 'ѕ': 's', 'ј': 'j' };
const LETTER = /\p{L}/u, once = w => w.replace(/(.)\1+/gu, '$1');
const plain = ch => { const c = ch.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase(); return LOOKS[c] ?? c; };
const list = k => shift(LISTS[k]).split(' ').filter(Boolean).map(w => [...w].map(plain).join(''));
const WORD = new Set(list('word')), START = list('start'), PART = list('part'), FINE = list('fine'), SPLIT = new Set(list('split')), ALL = [...WORD, ...START, ...PART];
const WORD1 = new Set([...WORD].filter(w => once(w).length > 3).map(once)), START1 = START.map(once), PART1 = PART.map(once), SPLIT1 = new Set([...SPLIT].map(once)); // the same with double letters taken together

function rude(w) {
  if (w.length < 3 || FINE.some(f => w === f || (f.length > 5 && w.startsWith(f)))) return false;
  if (WORD.has(w) || START.some(s => w.startsWith(s)) || PART.some(s => w.includes(s))) return true;
  const o = once(w); if (o.length === w.length) return false; // no double letters
  return (/(.)\1\1/u.test(w) ? WORD1 : SPLIT1).has(o) || START1.some(s => s.length > 4 && o.startsWith(s)) || PART1.some(s => s.length > 3 && o.includes(s)); // three in a row: any word. Two: only the worst ("rapped" is a word)
}
const starred = w => { const k = [...w].filter(c => c === '*').length; if (!k || w.length < 3 || k > w.length / 2) return false; const r = new RegExp('^' + [...w].map(c => (c === '*' ? '.' : c)).join('') + '$', 'u'); return ALL.some(a => a.length === w.length && r.test(a)); };

// the words of a text: { w: as it reads, a, b: where it stands }
function words(chars) {
  const out = []; let cur = null;
  chars.forEach((ch, i) => {
    const c = plain(ch), sign = !LETTER.test(ch) && ch !== '*'; let use = LETTER.test(c) || ch === '*';
    if (use && sign && /[!|+€£]/.test(ch)) use = !!cur && i + 1 < chars.length && LETTER.test(plain(chars[i + 1])); // "hi!" ends there, "sh!t" does not
    if (use) { if (!cur) out.push(cur = { w: '', a: i, b: i }); cur.w += c; cur.b = i; } else cur = null;
  });
  return out.filter(o => /\p{L}/u.test(o.w));
}
function marks(chars) {
  const W = words(chars), bad = W.filter(o => rude(o.w) || starred(o.w));
  for (let i = 0; i < W.length; i++) { // l o o s e letters
    let j = i, s = ''; while (j < W.length && W[j].w.length === 1 && (j === i || W[j].a - W[j - 1].b <= 3)) s += W[j++].w;
    if (j - i >= 3 && (WORD.has(s) || WORD.has(once(s)) || START.some(q => s.startsWith(q)) || PART.some(q => s.includes(q)))) bad.push({ a: W[i].a, b: W[j - 1].b });
    if (j > i) i = j - 1;
  }
  for (let i = 0; i < W.length - 1; i++) { // a word cut in pieces, with one space or sign between them. Not after an apostrophe: "that's hit it"
    if (/['’]/.test(chars[W[i].a - 1] || '')) continue; let s = W[i].w; for (let j = i + 1; j < W.length && j < i + 6 && W[j].a - W[j - 1].b === 2 && !/['’]/.test(chars[W[j].a - 1]) && s.length < 8; j++) if (SPLIT.has(s += W[j].w)) bad.push({ a: W[i].a, b: W[j].b });
  }
  return bad;
}

const LINK = /(?:https?:\/\/|www\.)\S+|\b[\w-]+(?:\.[\w-]+)*\.(?:com|net|org|nl|be|de|io|gg|me|co|tv|xyz|ru|cn|link|app|info|uk|fr|eu|ly|to|ai|dev|site|online|shop)\b(?:\/\S*)?/gi, MAIL = /\S+@\S+\.\S+/g, PHONE = /(?:\+|\b00|\b0)\d(?:[\s().-]*\d){7,}/g;
const tidy = (s, max) => [...String(s ?? '').normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}\u2028\u2029]/gu, ' ').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim()].slice(0, max).join('');

// a chat message as others may read it: { text, bad: something was taken out for its words }
export function cleanChat(s, max = 120) {
  const chars = [...tidy(s, max).replace(MAIL, '…').replace(LINK, '…').replace(PHONE, '…')], bad = marks(chars);
  for (const { a, b } of bad) for (let i = a; i <= b; i++) if (chars[i] !== ' ') chars[i] = '*';
  return { text: chars.join(''), bad: bad.length > 0 };
}
const NOT = ['admin', 'administrator', 'moderator', 'server', 'system'];
// a name, or '' when it will not do
export function cleanName(s) {
  const n = tidy(tidy(s, 40).replace(/[^\p{L}\p{M}\p{N} _.\-']/gu, ''), 18); if (!/[\p{L}\p{N}]/u.test(n)) return '';
  const all = words([...n]).map(o => o.w).join(''); if (marks([...n]).length || PART.some(q => all.includes(q)) || NOT.includes(all) || LINK.test(n)) { LINK.lastIndex = 0; return ''; }
  LINK.lastIndex = 0; return n;
}
