import { db } from './schema';

export interface SeedPhrase {
  zh: string;
  pinyin: string;
  ru: string;
  note: string;
}

export const STARTER_PHRASES: SeedPhrase[] = [
  {
    zh: '慢慢来，比较快。',
    pinyin: 'Mànmàn lái, bǐjiào kuài.',
    ru: 'Тише едешь — дальше будешь (не спеша — быстрее).',
    note: 'Любимая китайская поговорка: спокойный шаг каждый день работает лучше рывков.',
  },
  {
    zh: '你笑起来真好看！',
    pinyin: 'Nǐ xiào qǐlái zhēn hǎokàn!',
    ru: 'Ты так красиво улыбаешься!',
    note: 'Очень тёплый комплимент, который в Китае обожают.',
  },
  {
    zh: '今天也要开心哦！',
    pinyin: 'Jīntiān yě yào kāixīn o!',
    ru: 'Пусть и сегодняшний день будет радостным!',
    note: 'Частица 哦 (o) в конце делает фразу мягкой и заботливой.',
  },
  {
    zh: '加油，你一定可以的！',
    pinyin: 'Jiāyóu, nǐ yídìng kěyǐ de!',
    ru: 'Вперёд, у тебя точно всё получится!',
    note: '加油 дословно «подлей масла» — главная фраза поддержки в Китае.',
  },
  {
    zh: '别着急，一点一点来。',
    pinyin: 'Bié zháojí, yìdiǎn yìdiǎn lái.',
    ru: 'Не торопись, шаг за шагом.',
    note: 'Отличное напоминание, когда иероглиф кажется сложным.',
  },
  {
    zh: '每天进步一点点。',
    pinyin: 'Měitiān jìnbù yìdiǎndiǎn.',
    ru: 'Каждый день — маленький шажок вперёд.',
    note: '一点点 (yìdiǎndiǎn) — «совсем чуть-чуть».',
  },
  {
    zh: '累了就休息一下吧。',
    pinyin: 'Lèi le jiù xiūxi yíxià ba.',
    ru: 'Если устала — обязательно немного отдохни.',
    note: '一下 (yíxià) смягчает глагол: «немножко отдохнуть».',
  },
  {
    zh: '记得多喝热水哦。',
    pinyin: 'Jìde duō hē rèshuǐ o.',
    ru: 'Не забывай пить побольше тёплой воды.',
    note: 'Культовая фраза китайской заботы о близких!',
  },
  {
    zh: '你今天真棒！',
    pinyin: 'Nǐ jīntiān zhēn bàng!',
    ru: 'Ты сегодня просто умница!',
    note: '棒 (bàng) — «супер, молодец, здорово».',
  },
  {
    zh: '一切都会越来越好的。',
    pinyin: 'Yíqiè dōu huì yuèláiyuè hǎo de.',
    ru: 'Всё будет становиться только лучше.',
    note: 'Конструкция 越来越 + прилагательное = «всё более и более».',
  },
  {
    zh: '有你在真好。',
    pinyin: 'Yǒu nǐ zài zhēn hǎo.',
    ru: 'Как хорошо, что ты рядом.',
    note: 'Короткая и очень искренняя фраза.',
  },
  {
    zh: '别忘了好好吃饭！',
    pinyin: 'Bié wàng le hǎohǎo chīfàn!',
    ru: 'Не забудь вкусно поесть!',
    note: 'В Китае заботу чаще всего выражают вопросом о еде.',
  },
  {
    zh: '你的发音越来越好听了。',
    pinyin: 'Nǐ de fāyīn yuèláiyuè hǎotīng le.',
    ru: 'Твоё произношение звучит всё красивее.',
    note: '好听 (hǎotīng) — «приятный на слух» (про голос, музыку, имя).',
  },
  {
    zh: '晚风很温柔，你也是。',
    pinyin: 'Wǎnfēng hěn wēnróu, nǐ yě shì.',
    ru: 'Вечерний ветер очень нежный — и ты тоже.',
    note: '温柔 (wēnróu) — «нежный, мягкий, тёплый».',
  },
  {
    zh: '开心最重要！',
    pinyin: 'Kāixīn zuì zhòngyào!',
    ru: 'Главное — чтобы тебе было радостно!',
    note: '最 (zuì) + 重要 (zhòngyào) = «самое важное».',
  },
  {
    zh: '千里之行，始于足下。',
    pinyin: 'Qiānlǐ zhī xíng, shǐ yú zúxià.',
    ru: 'Путь в тысячу ли начинается с первого шага.',
    note: 'Знаменитая цитата Лао-цзы (Дао Дэ Цзин).',
  },
  {
    zh: '你是我最喜欢的人。',
    pinyin: 'Nǐ shì wǒ zuì xǐhuan de rén.',
    ru: 'Ты — мой самый любимый человек.',
    note: 'Простая, но очень тёплая фраза из слов HSK 1–2.',
  },
  {
    zh: '今天天气好，心情也要好！',
    pinyin: 'Jīntiān tiānqì hǎo, xīnqíng yě yào hǎo!',
    ru: 'Хорошая погода — пусть и настроение будет отличным!',
    note: '心情 (xīnqíng) — «настроение» (буквально «чувство сердца»).',
  },
];

export function seedDailyPhrasesIfEmpty(): void {
  const existing = db
    .query<{ count: number }, []>('SELECT COUNT(*) AS count FROM daily_phrases WHERE is_custom = 0')
    .get();

  if (existing && existing.count > 0) return;

  const insert = db.prepare(`
    INSERT INTO daily_phrases (zh, pinyin, ru, note, author, target_date, is_custom)
    VALUES ($zh, $pinyin, $ru, $note, '', NULL, 0)
  `);

  const tx = db.transaction((items: SeedPhrase[]) => {
    for (const p of items) {
      insert.run({
        $zh: p.zh,
        $pinyin: p.pinyin,
        $ru: p.ru,
        $note: p.note,
      });
    }
  });

  tx(STARTER_PHRASES);
}
