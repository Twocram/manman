export interface ToneToken {
  text: string;
  tone: 0 | 1 | 2 | 3 | 4;
}

const TONE_1 = /[āēīōūǖĀĒĪŌŪǕ]/;
const TONE_2 = /[áéíóúǘÁÉÍÓÚǗ]/;
const TONE_3 = /[ǎěǐǒǔǚǍĚǏǑǓǙ]/;
const TONE_4 = /[àèìòùǜÀÈÌÒÙǛ]/;

export function detectSyllableTone(syllable: string): 0 | 1 | 2 | 3 | 4 {
  if (TONE_1.test(syllable)) return 1;
  if (TONE_2.test(syllable)) return 2;
  if (TONE_3.test(syllable)) return 3;
  if (TONE_4.test(syllable)) return 4;
  return 0;
}

/**
 * Splits a pinyin string into colored tokens by syllable (keeping spaces/punctuation intact).
 */
export function tokenizePinyin(pinyin: string): ToneToken[] {
  // Split while preserving spaces and punctuation, and also split joined multi-syllable words roughly
  const parts = pinyin.split(/(\s+|[.,!?;:()'"«»—–-]+)/);
  const tokens: ToneToken[] = [];

  for (const part of parts) {
    if (!part) continue;
    if (/^\s+$|^[.,!?;:()'"«»—–-]+$/.test(part)) {
      tokens.push({ text: part, tone: 0 });
      continue;
    }

    // If a token has multiple tone marks (e.g. "xièxie" or "míngtiān"), split by syllable boundaries
    const subParts = splitJoinedPinyin(part);
    for (const sub of subParts) {
      tokens.push({ text: sub, tone: detectSyllableTone(sub) });
    }
  }
  return tokens;
}

const SYLLABLE_REGEX =
  /(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(?:iang|iong|uang|ueng|ang|eng|ing|ong|iao|iou|uai|uei|ian|uan|üan|van|ai|ei|ao|ou|an|en|in|un|ün|ia|ie|ua|uo|üe|ve|er|[aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+)(?:ng|n|r)?/gi;

function splitJoinedPinyin(word: string): string[] {
  // Count vowels with tone marks or syllable nuclei — simple safe fallback if regex doesn't cover everything
  const matches = word.match(SYLLABLE_REGEX);
  if (!matches || matches.join('').length !== word.length) {
    return [word];
  }
  return matches;
}

export function extractChineseChars(text: string): string[] {
  return [...text].filter((ch) => /^[\u3400-\u9FFF\uF900-\uFAFF]$/.test(ch));
}

export interface PinyinGroupItem {
  base: string;
  tones: [string, string, string, string];
  /** Representative common characters for each tone so TTS pronounces the exact tone cleanly! */
  chars: [string, string, string, string];
  hint: string;
}

export const BEGINNER_PINYIN_GROUPS: { title: string; subtitle: string; items: PinyinGroupItem[] }[] = [
  {
    title: 'Базовые слоги',
    subtitle: 'Мягкое знакомство с четырьмя тонами на самых чистых слогах',
    items: [
      { base: 'ma', tones: ['mā', 'má', 'mǎ', 'mà'], chars: ['妈', '麻', '马', '骂'], hint: 'классика: мама / конопля / лошадь / ругать' },
      { base: 'ba', tones: ['bā', 'bá', 'bǎ', 'bà'], chars: ['八', '拔', '把', '爸'], hint: 'глухой «б», почти как мягкое «п» без придыхания' },
      { base: 'pa', tones: ['pā', 'pá', 'pǎ', 'pà'], chars: ['趴', '爬', '帕', '怕'], hint: '«п» с сильным выдохом (придыханием)' },
      { base: 'da', tones: ['dā', 'dá', 'dǎ', 'dà'], chars: ['搭', '答', '打', '大'], hint: 'между русскими «д» и «т», без придыхания' },
      { base: 'ta', tones: ['tā', 'tá', 'tǎ', 'tà'], chars: ['他', '谈', '塔', '踏'], hint: 'чёткое «т» с выдохом' },
      { base: 'ni', tones: ['nī', 'ní', 'nǐ', 'nì'], chars: ['妮', '泥', '你', '逆'], hint: 'мягкое «ни»' },
      { base: 'hao', tones: ['hāo', 'háo', 'hǎo', 'hào'], chars: ['蒿', '豪', '好', '号'], hint: 'лёгкий хриплый выдох «хао»' },
      { base: 'wo', tones: ['wō', 'wó', 'wǒ', 'wò'], chars: ['窝', '我', '我', '握'], hint: 'начинается с округлых губ «уо»' },
    ],
  },
  {
    title: 'Особые звуки: j / q / x и ü',
    subtitle: 'Очень мягкие согласные — кончик языка у нижних зубов',
    items: [
      { base: 'ji', tones: ['jī', 'jí', 'jǐ', 'jì'], chars: ['机', '急', '几', '记'], hint: 'мягкое «дзи» (улыбаемся губами)' },
      { base: 'qi', tones: ['qī', 'qí', 'qǐ', 'qì'], chars: ['七', '骑', '起', '气'], hint: 'мягкое «тси/чи» с сильным выдохом' },
      { base: 'xi', tones: ['xī', 'xí', 'xǐ', 'xì'], chars: ['西', '习', '洗', '细'], hint: 'мягкое «си», ближе к «щи»' },
      { base: 'yu', tones: ['yū', 'yú', 'yǔ', 'yù'], chars: ['迂', '鱼', '雨', '玉'], hint: 'губы трубочкой на «у», а говорим «и» (юй)' },
      { base: 'nü', tones: ['nǖ', 'nǘ', 'nǚ', 'nǜ'], chars: ['女', '女', '女', '女'], hint: '«н» + звук «ü» (как немецкое ü)' },
      { base: 'ju', tones: ['jū', 'jú', 'jǔ', 'jù'], chars: ['居', '局', '举', '句'], hint: 'после j/q/x буква u всегда читается как ü!' },
    ],
  },
  {
    title: 'Шипящие: zh / ch / sh / r',
    subtitle: 'Кончик языка слегка загнут назад к нёбу',
    items: [
      { base: 'zhi', tones: ['zhī', 'zhí', 'zhǐ', 'zhì'], chars: ['知', '直', '只', '治'], hint: 'твёрдое «чжи», гласная почти как «ы»' },
      { base: 'chi', tones: ['chī', 'chí', 'chǐ', 'chì'], chars: ['吃', '池', '尺', '赤'], hint: 'твёрдое «чхи» с выдохом (как 吃 — есть)' },
      { base: 'shi', tones: ['shī', 'shí', 'shǐ', 'shì'], chars: ['师', '十', '使', '是'], hint: 'твёрдое «ши» (十 — десять, 是 — быть)' },
      { base: 'ri', tones: ['rī', 'rí', 'rǐ', 'rì'], chars: ['日', '日', '日', '日'], hint: 'среднее между «ж» и английским «r»' },
    ],
  },
  {
    title: 'Свистящие: z / c / s',
    subtitle: 'Кончик языка ровно за передними зубами',
    items: [
      { base: 'zi', tones: ['zī', 'zí', 'zǐ', 'zì'], chars: ['资', '紫', '子', '字'], hint: 'звонкое «дзы» (字 — иероглиф)' },
      { base: 'ci', tones: ['cī', 'cí', 'cǐ', 'cì'], chars: ['刺', '词', '此', '次'], hint: '«ц» с сильным выдохом (词 — слово)' },
      { base: 'si', tones: ['sī', 'sí', 'sǐ', 'sì'], chars: ['思', '死', '死', '四'], hint: 'обычное «сы» (四 — четыре)' },
      { base: 'zai', tones: ['zāi', 'zái', 'zǎi', 'zài'], chars: ['灾', '载', '仔', '在'], hint: '«дзай» (在 — находиться, 再 — снова)' },
    ],
  },
];

export interface ToneQuizItem {
  char: string;
  pinyin: string;
  base: string;
  tone: 1 | 2 | 3 | 4;
  meaning: string;
}

export const TONE_QUIZ_POOL: ToneQuizItem[] = [
  { char: '妈', pinyin: 'mā', base: 'ma', tone: 1, meaning: 'мама' },
  { char: '麻', pinyin: 'má', base: 'ma', tone: 2, meaning: 'конопля / онемение' },
  { char: '马', pinyin: 'mǎ', base: 'ma', tone: 3, meaning: 'лошадь' },
  { char: '骂', pinyin: 'mà', base: 'ma', tone: 4, meaning: 'ругать' },
  { char: '八', pinyin: 'bā', base: 'ba', tone: 1, meaning: 'восемь' },
  { char: '拔', pinyin: 'bá', base: 'ba', tone: 2, meaning: 'тянуть' },
  { char: '把', pinyin: 'bǎ', base: 'ba', tone: 3, meaning: 'держать' },
  { char: '爸', pinyin: 'bà', base: 'ba', tone: 4, meaning: 'папа' },
  { char: '他', pinyin: 'tā', base: 'ta', tone: 1, meaning: 'он' },
  { char: '茶', pinyin: 'chá', base: 'cha', tone: 2, meaning: 'чай' },
  { char: '水', pinyin: 'shuǐ', base: 'shui', tone: 3, meaning: 'вода' },
  { char: '大', pinyin: 'dà', base: 'da', tone: 4, meaning: 'большой' },
  { char: '猫', pinyin: 'māo', base: 'mao', tone: 1, meaning: 'кошка' },
  { char: '人', pinyin: 'rén', base: 'ren', tone: 2, meaning: 'человек' },
  { char: '我', pinyin: 'wǒ', base: 'wo', tone: 3, meaning: 'я' },
  { char: '爱', pinyin: 'ài', base: 'ai', tone: 4, meaning: 'любить' },
  { char: '吃', pinyin: 'chī', base: 'chi', tone: 1, meaning: 'есть' },
  { char: '十', pinyin: 'shí', base: 'shi', tone: 2, meaning: 'десять' },
  { char: '好', pinyin: 'hǎo', base: 'hao', tone: 3, meaning: 'хороший' },
  { char: '是', pinyin: 'shì', base: 'shi', tone: 4, meaning: 'быть' },
  { char: '书', pinyin: 'shū', base: 'shu', tone: 1, meaning: 'книга' },
  { char: '来', pinyin: 'lái', base: 'lai', tone: 2, meaning: 'приходить' },
  { char: '小', pinyin: 'xiǎo', base: 'xiao', tone: 3, meaning: 'маленький' },
  { char: '去', pinyin: 'qù', base: 'qu', tone: 4, meaning: 'идти' },
  { char: '七', pinyin: 'qī', base: 'qi', tone: 1, meaning: 'семь' },
  { char: '钱', pinyin: 'qián', base: 'qian', tone: 2, meaning: 'деньги' },
  { char: '买', pinyin: 'mǎi', base: 'mai', tone: 3, meaning: 'покупать' },
  { char: '看', pinyin: 'kàn', base: 'kan', tone: 4, meaning: 'смотреть' },
  { char: '喝', pinyin: 'hē', base: 'he', tone: 1, meaning: 'пить' },
  { char: '年', pinyin: 'nián', base: 'nian', tone: 2, meaning: 'год' },
  { char: '冷', pinyin: 'lěng', base: 'leng', tone: 3, meaning: 'холодно' },
  { char: '热', pinyin: 'rè', base: 're', tone: 4, meaning: 'жарко' },
];
