import { db } from './schema';

export interface DialogueLine {
  speaker: 'A' | 'B';
  name: string;
  zh: string;
  pinyin: string;
  ru: string;
}

export interface DialogueVocab {
  hanzi: string;
  pinyin: string;
  ru: string;
}

export interface SeedDialogue {
  slug: string;
  title: string;
  subtitle: string;
  hsk_level: 1 | 2 | 3;
  sort_order: number;
  lines: DialogueLine[];
  vocab: DialogueVocab[];
}

export const STARTER_DIALOGUES: SeedDialogue[] = [
  // ================= HSK 1 =================
  {
    slug: 'first-meeting',
    title: 'Первое знакомство',
    subtitle: 'Приветствие, имя и немного о себе',
    hsk_level: 1,
    sort_order: 1,
    lines: [
      {
        speaker: 'A',
        name: 'Линь (林)',
        zh: '你好！请问你叫什么名字？',
        pinyin: 'Nǐ hǎo! Qǐngwèn nǐ jiào shénme míngzi?',
        ru: 'Привет! Скажи, пожалуйста, как тебя зовут?',
      },
      {
        speaker: 'B',
        name: 'Аня (安娜)',
        zh: '你好！我叫安娜。你呢？',
        pinyin: 'Nǐ hǎo! Wǒ jiào Ānnà. Nǐ ne?',
        ru: 'Привет! Меня зовут Аня. А тебя?',
      },
      {
        speaker: 'A',
        name: 'Линь (林)',
        zh: '我叫小林。很高兴认识你！',
        pinyin: 'Wǒ jiào Xiǎolín. Hěn gāoxìng rènshi nǐ!',
        ru: 'Меня зовут Сяолинь. Очень рад познакомиться!',
      },
      {
        speaker: 'B',
        name: 'Аня (安娜)',
        zh: '我也很高兴认识你。我在学习汉语。',
        pinyin: 'Wǒ yě hěn gāoxìng rènshi nǐ. Wǒ zài xuéxí Hànyǔ.',
        ru: 'Я тоже очень рада. Я учу китайский язык.',
      },
      {
        speaker: 'A',
        name: 'Линь (林)',
        zh: '太好了！慢慢来，加油！',
        pinyin: 'Tài hǎo le! Mànmàn lái, jiāyóu!',
        ru: 'Здорово! Не спеши, у тебя всё получится!',
      },
    ],
    vocab: [
      { hanzi: '请问', pinyin: 'qǐngwèn', ru: 'скажите пожалуйста' },
      { hanzi: '名字', pinyin: 'míngzi', ru: 'имя' },
      { hanzi: '认识', pinyin: 'rènshi', ru: 'познакомиться' },
      { hanzi: '加油', pinyin: 'jiāyóu', ru: 'давай! вперёд!' },
    ],
  },
  {
    slug: 'tea-house',
    title: 'В уютной чайной',
    subtitle: 'Заказываем чай и воду, благодарим',
    hsk_level: 1,
    sort_order: 2,
    lines: [
      {
        speaker: 'A',
        name: 'Официант',
        zh: '你好，请坐！你想喝什么？',
        pinyin: 'Nǐ hǎo, qǐng zuò! Nǐ xiǎng hē shénme?',
        ru: 'Здравствуйте, присаживайтесь! Что вы хотите выпить?',
      },
      {
        speaker: 'B',
        name: 'Гостья',
        zh: '我想喝一杯热茶，谢谢。',
        pinyin: 'Wǒ xiǎng hē yì bēi rè chá, xièxie.',
        ru: 'Я хочу выпить чашку горячего чая, спасибо.',
      },
      {
        speaker: 'A',
        name: 'Официант',
        zh: '好的，要吃点儿水果吗？',
        pinyin: 'Hǎo de, yào chī diǎnr shuǐguǒ ma?',
        ru: 'Хорошо, хотите немного фруктов?',
      },
      {
        speaker: 'B',
        name: 'Гостья',
        zh: '好啊，这个苹果很漂亮。一共多少钱？',
        pinyin: 'Hǎo a, zhège píngguǒ hěn piàoliang. Yígòng duōshao qián?',
        ru: 'Да, эти яблоки очень красивые. Сколько всего с меня?',
      },
      {
        speaker: 'A',
        name: 'Официант',
        zh: '二十块钱。',
        pinyin: 'Èrshí kuài qián.',
        ru: 'Двадцать юаней.',
      },
      {
        speaker: 'B',
        name: 'Гостья',
        zh: '给你，谢谢！',
        pinyin: 'Gěi nǐ, xièxie!',
        ru: 'Вот, пожалуйста, спасибо!',
      },
      {
        speaker: 'A',
        name: 'Официант',
        zh: '不客气，请慢用！',
        pinyin: 'Bú kèqi, qǐng mànyòng!',
        ru: 'Не за что, приятного аппетита!',
      },
    ],
    vocab: [
      { hanzi: '请坐', pinyin: 'qǐng zuò', ru: 'присаживайтесь' },
      { hanzi: '一杯', pinyin: 'yì bēi', ru: 'одна чашка' },
      { hanzi: '一共', pinyin: 'yígòng', ru: 'всего, итого' },
      { hanzi: '请慢用', pinyin: 'qǐng mànyòng', ru: 'приятного аппетита' },
    ],
  },
  {
    slug: 'movie-tomorrow',
    title: 'Планы на завтра',
    subtitle: 'Договариваемся о времени и кино',
    hsk_level: 1,
    sort_order: 3,
    lines: [
      {
        speaker: 'A',
        name: 'Мэй (美)',
        zh: '明天你有时间吗？',
        pinyin: 'Míngtiān nǐ yǒu shíjiān ma?',
        ru: 'У тебя завтра есть время?',
      },
      {
        speaker: 'B',
        name: 'Друг',
        zh: '有啊，明天星期天，我休息。',
        pinyin: 'Yǒu a, míngtiān xīngqītiān, wǒ xiūxi.',
        ru: 'Да, завтра воскресенье, я отдыхаю.',
      },
      {
        speaker: 'A',
        name: 'Мэй (美)',
        zh: '我们一起去看电影吧！',
        pinyin: 'Wǒmen yìqǐ qù kàn diànyǐng ba!',
        ru: 'Пойдём вместе в кино!',
      },
      {
        speaker: 'B',
        name: 'Друг',
        zh: '太好了！几点见？',
        pinyin: 'Tài hǎo le! Jǐ diǎn jiàn?',
        ru: 'Отлично! Во сколько встретимся?',
      },
      {
        speaker: 'A',
        name: 'Мэй (美)',
        zh: '下午三点半，在商店前面见。',
        pinyin: 'Xiàwǔ sān diǎn bàn, zài shāngdiàn qiánmiàn jiàn.',
        ru: 'В полчетвёртого дня, встретимся перед магазином.',
      },
      {
        speaker: 'B',
        name: 'Друг',
        zh: '好的，明天见！',
        pinyin: 'Hǎo de, míngtiān jiàn!',
        ru: 'Договорились, до завтра!',
      },
    ],
    vocab: [
      { hanzi: '时间', pinyin: 'shíjiān', ru: 'время' },
      { hanzi: '星期天', pinyin: 'xīngqītiān', ru: 'воскресенье' },
      { hanzi: '看电影', pinyin: 'kàn diànyǐng', ru: 'смотреть кино' },
      { hanzi: '下午', pinyin: 'xiàwǔ', ru: 'днём, после обеда' },
    ],
  },

  // ================= HSK 2 =================
  {
    slug: 'subway-directions',
    title: 'Как пройти к метро',
    subtitle: 'Спрашиваем дорогу и направления',
    hsk_level: 2,
    sort_order: 4,
    lines: [
      {
        speaker: 'A',
        name: 'Путешественница',
        zh: '不好意思，请问地铁站离这里远吗？',
        pinyin: 'Bù hǎoyìsi, qǐngwèn dìtiězhàn lí zhèlǐ yuǎn ma?',
        ru: 'Извините, подскажите, станция метро далеко отсюда?',
      },
      {
        speaker: 'B',
        name: 'Прохожий',
        zh: '不远，走路五分钟就到了。',
        pinyin: 'Bù yuǎn, zǒulù wǔ fēnzhōng jiù dào le.',
        ru: 'Недалеко, пешком минут пять.',
      },
      {
        speaker: 'A',
        name: 'Путешественница',
        zh: '应该怎么走？',
        pinyin: 'Yīnggāi zěnme zǒu?',
        ru: 'Как туда пройти?',
      },
      {
        speaker: 'B',
        name: 'Прохожий',
        zh: '往前走，然后在咖啡馆的右边转弯。',
        pinyin: 'Wǎng qián zǒu, ránhòu zài kāfēiguǎn de yòubiān zhuǎnwān.',
        ru: 'Идите прямо, а потом поверните направо у кофейни.',
      },
      {
        speaker: 'A',
        name: 'Путешественница',
        zh: '明白了，非常感谢！',
        pinyin: 'Míngbai le, fēicháng gǎnxiè!',
        ru: 'Поняла, огромное спасибо!',
      },
    ],
    vocab: [
      { hanzi: '不好意思', pinyin: 'bù hǎoyìsi', ru: 'извините' },
      { hanzi: '地铁站', pinyin: 'dìtiězhàn', ru: 'станция метро' },
      { hanzi: '走路', pinyin: 'zǒulù', ru: 'идти пешком' },
      { hanzi: '右边', pinyin: 'yòubiān', ru: 'справа' },
    ],
  },
  {
    slug: 'coffee-shop-chat',
    title: 'В кофейне с подругой',
    subtitle: 'Выбираем кофе, делимся планами',
    hsk_level: 2,
    sort_order: 5,
    lines: [
      {
        speaker: 'A',
        name: 'Соня',
        zh: '你喜欢喝热咖啡还是冰咖啡？',
        pinyin: 'Nǐ xǐhuan hē rè kāfēi háishi bīng kāfēi?',
        ru: 'Ты любишь горячий кофе или со льдом?',
      },
      {
        speaker: 'B',
        name: 'Юй (雨)',
        zh: '今天比昨天冷多了，我想要热的，加一点儿牛奶。',
        pinyin: 'Jīntiān bǐ zuótiān lěng duō le, wǒ xiǎng yào rè de, jiā yìdiǎnr niúnǎi.',
        ru: 'Сегодня намного холоднее, чем вчера, хочу горячий и немного молока.',
      },
      {
        speaker: 'A',
        name: 'Соня',
        zh: '这家店的蛋糕也不贵，而且特别好吃。',
        pinyin: 'Zhè jiā diàn de dàngāo yě bú guì, érqiě tèbié hǎochī.',
        ru: 'Торты тут тоже недорогие, и при этом особенно вкусные.',
      },
      {
        speaker: 'B',
        name: 'Юй (雨)',
        zh: '太好了！对了，你周末准备做什么？',
        pinyin: 'Tài hǎo le! Duì le, nǐ zhōumò zhǔnbèi zuò shénme?',
        ru: 'Супер! Кстати, что ты планируешь делать на выходных?',
      },
      {
        speaker: 'A',
        name: 'Соня',
        zh: '我想早点起床，去公园跑步，然后在家休息。',
        pinyin: 'Wǒ xiǎng zǎodiǎn qǐchuáng, qù gōngyuán pǎobù, ránhòu zài jiā xiūxi.',
        ru: 'Хочу встать пораньше, побегать в парке, а потом отдохнуть дома.',
      },
    ],
    vocab: [
      { hanzi: '还是', pinyin: 'háishi', ru: 'или (в вопросе)' },
      { hanzi: '牛奶', pinyin: 'niúnǎi', ru: 'молоко' },
      { hanzi: '准备', pinyin: 'zhǔnbèi', ru: 'планировать' },
      { hanzi: '跑步', pinyin: 'pǎobù', ru: 'бегать' },
    ],
  },

  // ================= HSK 3 =================
  {
    slug: 'learning-chinese-chat',
    title: 'Как учить китайский',
    subtitle: 'Разговор о привычках, тонах и прогрессе',
    hsk_level: 3,
    sort_order: 6,
    lines: [
      {
        speaker: 'A',
        name: 'Учитель Ван',
        zh: '你最近汉语进步真快！你每天都复习吗？',
        pinyin: 'Nǐ zuìjìn Hànyǔ jìnbù zhēn kuài! Nǐ měitiān dōu fùxí ma?',
        ru: 'У тебя в последнее время такой быстрый прогресс в китайском! Ты повторяешь каждый день?',
      },
      {
        speaker: 'B',
        name: 'Ученица',
        zh: '其实每天只练习十分钟，但是已经变成习惯了。',
        pinyin: 'Qíshí měitiān zhǐ liànxí shí fēnzhōng, dànshì yǐjīng biànchéng xíguàn le.',
        ru: 'На самом деле я занимаюсь всего по 10 минут в день, но это уже стало привычкой.',
      },
      {
        speaker: 'A',
        name: 'Учитель Ван',
        zh: '虽然汉字刚开始不容易，但是越写越有趣，对吧？',
        pinyin: 'Suīrán Hànzì gāng kāishǐ bù róngyì, dànshì yuè xiě yuè yǒuqù, duì ba?',
        ru: 'Хотя иероглифы вначале даются непросто, чем больше пишешь — тем интереснее, правда?',
      },
      {
        speaker: 'B',
        name: 'Ученица',
        zh: '对！我现在特别喜欢听声音猜声调，觉得越来越容易了。',
        pinyin: 'Duì! Wǒ xiànzài tèbié xǐhuan tīng shēngyīn cāi shēngdiào, juéde yuèláiyuè róngyì le.',
        ru: 'Да! Мне сейчас особенно нравится угадывать тоны на слух — кажется, становится всё проще.',
      },
      {
        speaker: 'A',
        name: 'Учитель Ван',
        zh: '你这么认真，放心吧，今年一定能去中国旅游！',
        pinyin: 'Nǐ zhème rènzhēn, fàngxīn ba, jīnnián yídìng néng qù Zhōngguó lǚyóu!',
        ru: 'С таким старанием можешь быть спокойна — в этом году точно сможешь съездить в Китай!',
      },
    ],
    vocab: [
      { hanzi: '进步', pinyin: 'jìnbù', ru: 'прогресс' },
      { hanzi: '习惯', pinyin: 'xíguàn', ru: 'привычка' },
      { hanzi: '声调', pinyin: 'shēngdiào', ru: 'тоны' },
      { hanzi: '越来越', pinyin: 'yuèláiyuè', ru: 'всё более и более' },
    ],
  },
  {
    slug: 'cozy-evening',
    title: 'Уютный вечер после фильма',
    subtitle: 'Обсуждаем кино и впечатления',
    hsk_level: 3,
    sort_order: 7,
    lines: [
      {
        speaker: 'A',
        name: 'Артём',
        zh: '刚才那部电影你觉得怎么样？',
        pinyin: 'Gāngcái nà bù diànyǐng nǐ juéde zěnmeyàng?',
        ru: 'Как тебе тот фильм, который мы только что посмотрели?',
      },
      {
        speaker: 'B',
        name: 'Девушка',
        zh: '我觉得特别感人，而且音乐非常好听！',
        pinyin: 'Wǒ juéde tèbié gǎnrén, érqiě yīnyuè fēicháng hǎotīng!',
        ru: 'По-моему, он очень трогательный, и музыка потрясающая!',
      },
      {
        speaker: 'A',
        name: 'Артём',
        zh: '如果你不累，我们去旁边那家安静的茶馆坐一会儿吧。',
        pinyin: 'Rúguǒ nǐ bú lèi, wǒmen qù pángbiān nà jiā ānjìng de cháguǎn zuò yíhuìr ba.',
        ru: 'Если ты не устала, давай посидим немного в той тихой чайной рядом.',
      },
      {
        speaker: 'B',
        name: 'Девушка',
        zh: '好呀！那家茶馆又舒服又暖和，我对今天非常满意。',
        pinyin: 'Hǎo ya! Nà jiā cháguǎn yòu shūfu yòu nuǎnhuo, wǒ duì jīntiān fēicháng mǎnyì.',
        ru: 'Давай! В той чайной и уютно, и тепло — я так довольна сегодняшним днём.',
      },
    ],
    vocab: [
      { hanzi: '刚才', pinyin: 'gāngcái', ru: 'только что' },
      { hanzi: '觉得', pinyin: 'juéde', ru: 'считать, думать' },
      { hanzi: '安静', pinyin: 'ānjìng', ru: 'тихий' },
      { hanzi: '舒服', pinyin: 'shūfu', ru: 'уютный, комфортный' },
    ],
  },
];

export function seedDialoguesIfMissing(): void {
  const insert = db.prepare(`
    INSERT OR IGNORE INTO dialogues (
      slug, title, subtitle, hsk_level, sort_order, lines_json, vocab_json, is_custom
    ) VALUES (
      $slug, $title, $subtitle, $hsk_level, $sort_order, $lines_json, $vocab_json, 0
    )
  `);

  const tx = db.transaction((items: SeedDialogue[]) => {
    for (const d of items) {
      insert.run({
        $slug: d.slug,
        $title: d.title,
        $subtitle: d.subtitle,
        $hsk_level: d.hsk_level,
        $sort_order: d.sort_order,
        $lines_json: JSON.stringify(d.lines),
        $vocab_json: JSON.stringify(d.vocab),
      });
    }
  });

  tx(STARTER_DIALOGUES);
}
