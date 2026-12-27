// Names: the small filter of the game's old leaderboard, now for whatever shows a name.
// A small filter, not a moderation system: common English and Greek (Latin and
// Greek script) obscenities and slurs, after undoing accents, l33t and spacing.
// Substrings for words that rarely sit inside innocent ones; whole tokens for
// short ones that do (class, peacock, grape, spice).
const PART=['fuck','fuk','phuck','phuk','shit','cunt','nigg','fagg','faggot','retard','whore','slut','bitch','nazi','hitler','kike',
  'wank','twat','pussy','porn','penis','vagina','dildo','malak','poutan','gamis','gamot','gamw','poust','kariol','arxid','skata',
  'μαλακ','πουταν','γαμησ','γαμω','πουστ','σκατ','αρχιδ','καριολ','μουνι'];
const WORD=['ass','arse','fag','cum','sex','tit','tits','kkk','dick','cock','rape','spic','chink','hoe','mouni','gamo'];
const LEET={0:'o',1:'i','!':'i',3:'e',4:'a','@':'a',5:'s',$:'s',7:'t',8:'b',9:'g'};
const squeeze=s=>s.replace(/(.)\1+/gu,'$1');
export function rude(name){
  const plain=name.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').replace(/[0-9!@$]/g,c=>LEET[c]??c);
  const tokens=plain.split(/[^\p{L}]+/u).filter(Boolean),joined=tokens.join(''),squeezed=squeeze(joined);
  return PART.some(w=>joined.includes(w)||squeezed.includes(squeeze(w)))||tokens.some(t=>WORD.includes(t)||WORD.includes(squeeze(t)));
}
// Trimmed, one line, 2 to 16 characters of letters, digits, spaces and . _ ' -,
// starting with a letter or digit. Returns the name to store, or null.
export function cleanName(raw){
  if(typeof raw!=='string'||raw.length>64)return null;
  if(/[\p{Cc}\p{Cf}\u2028\u2029]/u.test(raw))return null;
  const name=raw.normalize('NFKC').trim().replace(/\s+/gu,' ');
  const n=[...name].length;
  if(n<2||n>16)return null;
  if(!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._'-]*$/u.test(name))return null;
  return rude(name)?null:name;
}
