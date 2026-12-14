import { db } from './schema';

export interface StoryToken {
  text: string;
  pinyin: string;
  ru: string;
  isPunctuation?: boolean;
}

export interface StorySentence {
  zh: string;
  pinyin: string;
  ru: string;
  tokens: StoryToken[];
}

export interface SeedStory {
  slug: string;
  title_zh: string;
  title_pinyin: string;
  title_ru: string;
  hsk_level: 1 | 2 | 3;
  sentences: StorySentence[];
}

export const STARTER_STORIES: SeedStory[] = [
  {
    slug: 'morning-tea-and-cat',
    title_zh: '早上的茶和小猫',
    title_pinyin: 'Zǎoshang de chá hé xiǎomāo',
    title_ru: 'Утренний чай и котёнок',
    hsk_level: 1,
    sentences: [
      {
        zh: '今天天气很好，很暖和。',
        pinyin: 'Jīntiān tiānqì hěn hǎo, hěn nuǎnhuo.',
        ru: 'Сегодня отличная погода, очень тепло.',
        tokens: [
          { text: '今天', pinyin: 'jīntiān', ru: 'сегодня' },
          { text: '天气', pinyin: 'tiānqì', ru: 'погода' },
          { text: '很', pinyin: 'hěn', ru: 'очень' },
          { text: '好', pinyin: 'hǎo', ru: 'хороший' },
          { text: '，', pinyin: '', ru: '', isPunctuation: true },
          { text: '很', pinyin: 'hěn', ru: 'очень' },
          { text: '暖和', pinyin: 'nuǎnhuo', ru: 'тёплый' },
          { text: '。', pinyin: '', ru: '', isPunctuation: true },
        ],
      },
      {
        zh: '我在家喝一杯热茶。',
        pinyin: 'Wǒ zài jiā hē yì bēi rè chá.',
        ru: 'Я дома пью чашку горячего чая.',
        tokens: [
          { text: '我', pinyin: 'wǒ', ru: 'я' },
          { text: '在', pinyin: 'zài', ru: 'находиться в' },
          { text: '家', pinyin: 'jiā', ru: 'дом' },
          { text: '喝', pinyin: 'hē', ru: 'пить' },
          { text: '一杯', pinyin: 'yì bēi', ru: 'одна чашка' },
          { text: '热', pinyin: 'rè', ru: 'горячий' },
          { text: '茶', pinyin: 'chá', ru: 'чай' },
          { text: '。', pinyin: '', ru: '', isPunctuation: true },
        ],
      },
      {
        zh: '我的小猫在桌子上睡觉。',
        pinyin: 'Wǒ de xiǎomāo zài zhuōzi shàng shuìjiào.',
        ru: 'Мой котёнок спит на столе.',
        tokens: [
          { text: '我', pinyin: 'wǒ', ru: 'я' },
          { text: '的', pinyin: 'de', ru: 'мой (частица)' },
          { text: '小猫', pinyin: 'xiǎomāo', ru: 'котёнок' },
          { text: '在', pinyin: 'zài', ru: 'на' },
          { text: '桌子上', pinyin: 'zhuōzi shàng', ru: 'на столе' },
          { text: '睡觉', pinyin: 'shuìjiào', ru: 'спать' },
          { text: '。', pinyin: '', ru: '', isPunctuation: true },
        ],
      },
      {
        zh: '我一边听音乐，一边学习汉语。',
        pinyin: 'Wǒ yìbiān tīng yīnyuè, yìbiān xuéxí Hànyǔ.',
        ru: 'Я одновременно слушаю музыку и учу китайский.',
        tokens: [
          { text: '我', pinyin: 'wǒ', ru: 'я' },
          { text: '一边', pinyin: 'yìbiān', ru: 'одновременно' },
          { text: '听', pinyin: 'tīng', ru: 'слушать' },
          { text: '音乐', pinyin: 'yīnyuè', ru: 'музыка' },
          { text: '，', pinyin: '', ru: '', isPunctuation: true },
          { text: '一边', pinyin: 'yìbiān', ru: 'и в то же время' },
          { text: '学习', pinyin: 'xuéxí', ru: 'изучать' },
          { text: '汉语', pinyin: 'Hànyǔ', ru: 'китайский язык' },
          { text: '。', pinyin: '', ru: '', isPunctuation: true },
        ],
      },
      {
        zh: '今天我很高兴！',
        pinyin: 'Jīntiān wǒ hěn gāoxìng!',
        ru: 'Сегодня я очень рада!',
        tokens: [
          { text: '今天', pinyin: 'jīntiān', ru: 'сегодня' },
          { text: '我', pinyin: 'wǒ', ru: 'я' },
          { text: '很', pinyin: 'hěn', ru: 'очень' },
          { text: '高兴', pinyin: 'gāoxìng', ru: 'радостный' },
          { text: '！', pinyin: '', ru: '', isPunctuation: true },
        ],
      },
    ],
  },
  {
    slug: 'weekend-coffee-walk',
    title_zh: '周末的咖啡馆',
    title_pinyin: 'Zhōumò de kāfēiguǎn',
    title_ru: 'Кофейня в выходной',
    hsk_level: 2,
    sentences: [
      {
        zh: '星期天早上，我九点才起床。',
        pinyin: 'Xīngqītiān zǎoshang, wǒ jiǔ diǎn cái qǐchuáng.',
        ru: 'В воскресенье утром я встала только в девять.',
        tokens: [
          { text: '星期天', pinyin: 'xīngqītiān', ru: 'воскресенье' },
          { text: '早上', pinyin: 'zǎoshang', ru: 'утром' },
          { text: '，', pinyin: '', ru: '', isPunctuation: true },
          { text: '我', pinyin: 'wǒ', ru: 'я' },
          { text: '九点', pinyin: 'jiǔ diǎn', ru: 'девять часов' },
          { text: '才', pinyin: 'cái', ru: 'только (лишь)' },
          { text: '起床', pinyin: 'qǐchuáng', ru: 'вставать с постели' },
          { text: '。', pinyin: '', ru: '', isPunctuation: true },
        ],
      },
      {
        zh: '我和好朋友一起坐地铁去公园。',
        pinyin: 'Wǒ hé hǎo péngyou yìqǐ zuò dìtiě qù gōngyuán.',
        ru: 'Мы с хорошей подругой вместе поехали на метро в парк.',
        tokens: [
          { text: '我', pinyin: 'wǒ', ru: 'я' },
          { text: '和', pinyin: 'hé', ru: 'и, с' },
          { text: '好朋友', pinyin: 'hǎo péngyou', ru: 'хорошая подруга' },
          { text: '一起', pinyin: 'yìqǐ', ru: 'вместе' },
          { text: '坐', pinyin: 'zuò', ru: 'ехать на' },
          { text: '地铁', pinyin: 'dìtiě', ru: 'метро' },
          { text: '去', pinyin: 'qù', ru: 'идти/ехать' },
          { text: '公园', pinyin: 'gōngyuán', ru: 'парк' },
          { text: '。', pinyin: '', ru: '', isPunctuation: true },
        ],
      },
      {
        zh: '公园右边有一家很安静的咖啡馆。',
        pinyin: 'Gōngyuán yòubiān yǒu yì jiā hěn ānjìng de kāfēiguǎn.',
        ru: 'Справа от парка есть очень тихая кофейня.',
        tokens: [
          { text: '公园', pinyin: 'gōngyuán', ru: 'парк' },
          { text: '右边', pinyin: 'yòubiān', ru: 'справа' },
          { text: '有', pinyin: 'yǒu', ru: 'есть, имеется' },
          { text: '一家', pinyin: 'yì jiā', ru: 'одно (заведение)' },
          { text: '很', pinyin: 'hěn', ru: 'очень' },
          { text: '安静', pinyin: 'ānjìng', ru: 'тихий' },
          { text: '的', pinyin: 'de', ru: '(определение)' },
          { text: '咖啡馆', pinyin: 'kāfēiguǎn', ru: 'кофейня' },
          { text: '。', pinyin: '', ru: '', isPunctuation: true },
        ],
      },
      {
        zh: '我们点了两杯加牛奶的咖啡，还买了苹果蛋糕。',
        pinyin: 'Wǒmen diǎn le liǎng bēi jiā niúnǎi de kāfēi, hái mǎi le píngguǒ dàngāo.',
        ru: 'Мы заказали две чашки кофе с молоком и ещё купили яблочный пирог.',
        tokens: [
          { text: '我们', pinyin: 'wǒmen', ru: 'мы' },
          { text: '点', pinyin: 'diǎn', ru: 'заказывать' },
          { text: '了', pinyin: 'le', ru: '(прошедшее)' },
          { text: '两杯', pinyin: 'liǎng bēi', ru: 'две чашки' },
          { text: '加', pinyin: 'jiā', ru: 'добавлять' },
          { text: '牛奶', pinyin: 'niúnǎi', ru: 'молоко' },
          { text: '的', pinyin: 'de', ru: '(определение)' },
          { text: '咖啡', pinyin: 'kāfēi', ru: 'кофе' },
          { text: '，', pinyin: '', ru: '', isPunctuation: true },
          { text: '还', pinyin: 'hái', ru: 'ещё' },
          { text: '买', pinyin: 'mǎi', ru: 'покупать' },
          { text: '了', pinyin: 'le', ru: '(прошедшее)' },
          { text: '苹果', pinyin: 'píngguǒ', ru: 'яблоко' },
          { text: '蛋糕', pinyin: 'dàngāo', ru: 'торт, пирог' },
          { text: '。', pinyin: '', ru: '', isPunctuation: true },
        ],
      },
      {
        zh: '那里的蛋糕又便宜又好吃，我们笑得很开心。',
        pinyin: 'Nàlǐ de dàngāo yòu piányi yòu hǎochī, wǒmen xiào de hěn kāixīn.',
        ru: 'Пирог там и недорогой, и вкусный — мы очень весело смеялись.',
        tokens: [
          { text: '那里', pinyin: 'nàlǐ', ru: 'там' },
          { text: '的', pinyin: 'de', ru: '(принадлежность)' },
          { text: '蛋糕', pinyin: 'dàngāo', ru: 'пирог' },
          { text: '又', pinyin: 'yòu', ru: 'и...' },
          { text: '便宜', pinyin: 'piányi', ru: 'недорогой' },
          { text: '又', pinyin: 'yòu', ru: 'и...' },
          { text: '好吃', pinyin: 'hǎochī', ru: 'вкусный' },
          { text: '，', pinyin: '', ru: '', isPunctuation: true },
          { text: '我们', pinyin: 'wǒmen', ru: 'мы' },
          { text: '笑', pinyin: 'xiào', ru: 'смеяться' },
          { text: '得', pinyin: 'de', ru: '(степень)' },
          { text: '很', pinyin: 'hěn', ru: 'очень' },
          { text: '开心', pinyin: 'kāixīn', ru: 'радостно' },
          { text: '。', pinyin: '', ru: '', isPunctuation: true },
        ],
      },
    ],
  },
  {
    slug: 'small-steps-chinese',
    title_zh: '每天十分钟的习惯',
    title_pinyin: 'Měitiān shí fēnzhōng de xíguàn',
    title_ru: 'Привычка по десять минут в день',
    hsk_level: 3,
    sentences: [
      {
        zh: '刚开始学汉语的时候，我觉得汉字特别难。',
        pinyin: 'Gāng kāishǐ xué Hànyǔ de shíhou, wǒ juéde Hànzì tèbié nán.',
        ru: 'Когда я только начала учить китайский, иероглифы казались мне особенно сложными.',
        tokens: [
          { text: '刚', pinyin: 'gāng', ru: 'только что' },
          { text: '开始', pinyin: 'kāishǐ', ru: 'начинать' },
          { text: '学', pinyin: 'xué', ru: 'учить' },
          { text: '汉语', pinyin: 'Hànyǔ', ru: 'китайский язык' },
          { text: '的时候', pinyin: 'de shíhou', ru: 'когда' },
          { text: '，', pinyin: '', ru: '', isPunctuation: true },
          { text: '我', pinyin: 'wǒ', ru: 'я' },
          { text: '觉得', pinyin: 'juéde', ru: 'считать, казаться' },
          { text: '汉字', pinyin: 'Hànzì', ru: 'иероглифы' },
          { text: '特别', pinyin: 'tèbié', ru: 'особенно' },
          { text: '难', pinyin: 'nán', ru: 'трудный' },
          { text: '。', pinyin: '', ru: '', isPunctuation: true },
        ],
      },
      {
        zh: '但是我决定每天晚上复习生词，练习写五个字。',
        pinyin: 'Dànshì wǒ juédìng měitiān wǎnshang fùxí shēngcí, liànxí xiě wǔ gè zì.',
        ru: 'Но я решила каждый вечер повторять новые слова и тренироваться писать по пять иероглифов.',
        tokens: [
          { text: '但是', pinyin: 'dànshì', ru: 'но' },
          { text: '我', pinyin: 'wǒ', ru: 'я' },
          { text: '决定', pinyin: 'juédìng', ru: 'решить' },
          { text: '每天', pinyin: 'měitiān', ru: 'каждый день' },
          { text: '晚上', pinyin: 'wǎnshang', ru: 'вечером' },
          { text: '复习', pinyin: 'fùxí', ru: 'повторять' },
          { text: '生词', pinyin: 'shēngcí', ru: 'новые слова' },
          { text: '，', pinyin: '', ru: '', isPunctuation: true },
          { text: '练习', pinyin: 'liànxí', ru: 'тренироваться' },
          { text: '写', pinyin: 'xiě', ru: 'писать' },
          { text: '五个', pinyin: 'wǔ gè', ru: 'пять штук' },
          { text: '字', pinyin: 'zì', ru: 'иероглиф' },
          { text: '。', pinyin: '', ru: '', isPunctuation: true },
        ],
      },
      {
        zh: '其实只要慢慢坚持，很快就会变成舒服的习惯。',
        pinyin: 'Qíshí zhǐyào mànmàn jiānchí, hěn kuài jiù huì biànchéng shūfu de xíguàn.',
        ru: 'На самом деле, если просто спокойно продолжать, это быстро становится уютной привычкой.',
        tokens: [
          { text: '其实', pinyin: 'qíshí', ru: 'на самом деле' },
          { text: '只要', pinyin: 'zhǐyào', ru: 'стоит только' },
          { text: '慢慢', pinyin: 'mànmàn', ru: 'не спеша' },
          { text: '坚持', pinyin: 'jiānchí', ru: 'продолжать, не сдаваться' },
          { text: '，', pinyin: '', ru: '', isPunctuation: true },
          { text: '很快', pinyin: 'hěn kuài', ru: 'очень быстро' },
          { text: '就', pinyin: 'jiù', ru: 'сразу, тут же' },
          { text: '会', pinyin: 'huì', ru: 'будет' },
          { text: '变成', pinyin: 'biànchéng', ru: 'превратиться в' },
          { text: '舒服', pinyin: 'shūfu', ru: 'уютный, комфортный' },
          { text: '的', pinyin: 'de', ru: '(определение)' },
          { text: '习惯', pinyin: 'xíguàn', ru: 'привычка' },
          { text: '。', pinyin: '', ru: '', isPunctuation: true },
        ],
      },
      {
        zh: '现在我觉得中文越来越有趣，对自己的进步非常满意！',
        pinyin: 'Xiànzài wǒ juéde Zhōngwén yuèláiyuè yǒuqù, duì zìjǐ de jìnbù fēicháng mǎnyì!',
        ru: 'Сейчас китайский кажется мне всё более увлекательным, и я очень довольна своим прогрессом!',
        tokens: [
          { text: '现在', pinyin: 'xiànzài', ru: 'сейчас' },
          { text: '我', pinyin: 'wǒ', ru: 'я' },
          { text: '觉得', pinyin: 'juéde', ru: 'считать' },
          { text: '中文', pinyin: 'Zhōngwén', ru: 'китайский язык' },
          { text: '越来越', pinyin: 'yuèláiyuè', ru: 'всё более и более' },
          { text: '有趣', pinyin: 'yǒuqù', ru: 'увлекательный' },
          { text: '，', pinyin: '', ru: '', isPunctuation: true },
          { text: '对', pinyin: 'duì', ru: 'по отношению к' },
          { text: '自己', pinyin: 'zìjǐ', ru: 'себя, свой' },
          { text: '的', pinyin: 'de', ru: '(принадлежность)' },
          { text: '进步', pinyin: 'jìnbù', ru: 'прогресс' },
          { text: '非常', pinyin: 'fēicháng', ru: 'очень' },
          { text: '满意', pinyin: 'mǎnyì', ru: 'довольный' },
          { text: '！', pinyin: '', ru: '', isPunctuation: true },
        ],
      },
    ],
  },
];

export function seedStoriesIfEmpty(): void {
  const insert = db.prepare(`
    INSERT OR IGNORE INTO stories (
      slug, title_zh, title_pinyin, title_ru, hsk_level, sentences_json, is_custom
    ) VALUES (
      $slug, $title_zh, $title_pinyin, $title_ru, $hsk_level, $sentences_json, 0
    )
  `);

  const tx = db.transaction((items: SeedStory[]) => {
    for (const s of items) {
      insert.run({
        $slug: s.slug,
        $title_zh: s.title_zh,
        $title_pinyin: s.title_pinyin,
        $title_ru: s.title_ru,
        $hsk_level: s.hsk_level,
        $sentences_json: JSON.stringify(s.sentences),
      });
    }
  });

  tx(STARTER_STORIES);
}
