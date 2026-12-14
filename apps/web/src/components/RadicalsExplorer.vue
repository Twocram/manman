<script setup lang="ts">
import { PenTool } from 'lucide-vue-next';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api, type WordItem } from '@/api/client';
import AudioButton from '@/components/AudioButton.vue';
import ToneText from '@/components/ToneText.vue';

interface RadicalInfo {
  glyph: string;
  variants: string[];
  meaning: string;
  story: string;
}

const RADICALS: RadicalInfo[] = [
  { glyph: '亻', variants: ['亻', '人'], meaning: 'человек', story: 'Слева в иероглифах про людей и действия человека: 你, 他, 休息, 认识.' },
  { glyph: '口', variants: ['口'], meaning: 'рот', story: 'Всё про речь, еду, питьё и вопросы: 吃, 喝, 叫, 吗, 咖啡.' },
  { glyph: '女', variants: ['女'], meaning: 'женщина', story: 'В словах про девушек, семью и хорошее: 她, 妈妈, 好, 姐姐.' },
  { glyph: '氵', variants: ['氵', '水'], meaning: 'вода', story: 'Три капли воды слева — жидкости, чистота, погода: 没, 汉, 漂亮, 游.' },
  { glyph: '讠', variants: ['讠', '言'], meaning: 'речь, слова', story: 'Язык, разговор, вежливость и память: 谢谢, 请, 说, 语, 谁, 记得.' },
  { glyph: '忄', variants: ['忄', '心'], meaning: 'сердце, чувства', story: 'Эмоции, мысли, характер: 慢, 忙, 快, 想, 担心, 习惯.' },
  { glyph: '木', variants: ['木'], meaning: 'дерево', story: 'Деревья, природа, мебель, предметы из дерева: 茶, 杯, 校, 休息, 床.' },
  { glyph: '艹', variants: ['艹'], meaning: 'трава, растения', story: 'Сверху иероглифа — растения, чай, овощи, фрукты: 茶, 菜, 苹果, 草莓.' },
  { glyph: '日', variants: ['日'], meaning: 'солнце, день', story: 'Время, свет, тепло, календарь: 明, 昨, 时, 是, 早.' },
  { glyph: '月', variants: ['月'], meaning: 'луна / тело', story: 'Либо луна/время (明, 期), либо части тела (朋友, 胖, 脑).' },
  { glyph: '宀', variants: ['宀'], meaning: 'крыша, дом', story: 'Крыша сверху — уют, дом, покой: 家, 客, 安, 便宜, 决定.' },
  { glyph: '辶', variants: ['辶'], meaning: 'дорога, движение', story: '«Лодочка» слева снизу — путь, расстояние, прогресс: 这, 远, 近, 进步.' },
  { glyph: '足', variants: ['足'], meaning: 'нога, шаг', story: 'Ходьба, бег, танцы, дорога: 路, 跑步, 跳舞.' },
  { glyph: '手', variants: ['手', '扌'], meaning: 'рука', story: 'Действия руками: 看, 打, 担心, 找.' },
  { glyph: '目', variants: ['目'], meaning: 'глаз', story: 'Зрение, сон, взгляд: 看, 睡觉, 想.' },
  { glyph: '土', variants: ['土'], meaning: 'земля, место', story: 'Земля, город, нахождение: 在, 去, 地铁, 机场.' },
  { glyph: '钅', variants: ['钅', '金'], meaning: 'металл, деньги', story: 'Деньги, часы, транспорт: 钱, 钟, 地铁.' },
  { glyph: '饣', variants: ['饣', '食'], meaning: 'еда', story: 'Еда и заведения, где кормят: 饭, 饭店, 饺子.' },
  { glyph: '灬', variants: ['灬', '火'], meaning: 'огонь, тепло', story: 'Четыре язычка пламени внизу — жар, огонь: 热, 点, 照.' },
  { glyph: '冫', variants: ['冫'], meaning: 'лёд, холод', story: 'Две ледышки слева (не путать с тремя каплями 氵!): 冷, 冰, 准备.' },
  { glyph: '犭', variants: ['犭'], meaning: 'зверь, животное', story: 'Почти все пушистые животные начинаются с него: 猫, 狗, 猴.' },
  { glyph: '子', variants: ['子'], meaning: 'ребёнок', story: 'Дети, учеба и ласковый суффикс существительных: 好, 儿子, 学, 名字, 杯子.' },
  { glyph: '门', variants: ['门'], meaning: 'дверь, ворота', story: 'Вход, вопросы, время: 问, 间, 们.' },
  { glyph: '广', variants: ['广'], meaning: 'навес, здание', story: 'Магазины, заведения, комнаты: 店, 饭店, 商店, 床.' },
  { glyph: '纟', variants: ['纟', '糸'], meaning: 'нить, связь', story: 'Ткани, связь, тренировка: 练习, 已经, 累, 红.' },
  { glyph: '⺮', variants: ['⺮', '竹'], meaning: 'бамбук', story: 'Два стебелька сверху — раньше на бамбуке писали, а ещё это «улыбка»: 笑, 筷子, 笔.' },
  { glyph: '贝', variants: ['贝'], meaning: 'ракушка, ценность', story: 'Древние ракушки-монеты — деньги и цена: 贵, 买, 卖.' },
  { glyph: '马', variants: ['马'], meaning: 'лошадь (и звук ma)', story: 'Часто даёт чтение «ма» (фонетик) или смысл «быстро»: 妈, 吗, 马上.' },
  { glyph: '刀', variants: ['刀', '刂'], meaning: 'нож, делить', story: 'Разделять, достигать, резать: 分, 到, 别, 刚才.' },
  { glyph: '力', variants: ['力'], meaning: 'сила, усилие', story: 'Движение, спорт, старание: 运动, 加油, 办.' },
  { glyph: '大', variants: ['大'], meaning: 'большой', story: 'Человек с раскинутыми руками: 大, 天, 太.' },
  { glyph: '小', variants: ['小'], meaning: 'маленький', story: 'Маленький, немного, нежный: 小, 少, 小姐.' },
];

const router = useRouter();
const allWords = ref<WordItem[]>([]);
const selectedRadical = ref<RadicalInfo>(RADICALS[0]!);

function matchesRadical(word: WordItem, rad: RadicalInfo): boolean {
  return rad.variants.some(
    (v) => word.radicals.includes(v) || word.hanzi.includes(v)
  );
}

const matchedWords = computed(() =>
  allWords.value.filter((w) => matchesRadical(w, selectedRadical.value))
);

onMounted(async () => {
  try {
    const res = await api.getWords({});
    allWords.value = res.words;
  } catch {
    allWords.value = [];
  }
});
</script>

<template>
  <div class="space-y-6">
    <p class="text-[14px] text-[var(--text-secondary)] leading-relaxed max-w-2xl">
      Иероглифы собираются из смысловых «кирпичиков» — <strong class="text-[var(--text-primary)] font-medium">ключей</strong>.
      Нажми на любой ключ, чтобы увидеть все слова с ним из твоего словаря.
    </p>

    <!-- Radical Grid -->
    <div class="grid grid-cols-4 sm:grid-cols-8 gap-2">
      <button
        v-for="rad in RADICALS"
        :key="rad.glyph"
        type="button"
        class="p-2.5 rounded-[var(--r-md)] border text-center transition-colors cursor-pointer"
        :class="
          selectedRadical.glyph === rad.glyph
            ? 'bg-[var(--text-primary)] text-[var(--bg-surface)] border-[var(--text-primary)]'
            : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
        "
        @click="selectedRadical = rad"
      >
        <div class="font-hanzi-serif text-[24px] leading-tight">{{ rad.glyph }}</div>
        <div
          class="text-[11px] truncate mt-0.5"
          :class="selectedRadical.glyph === rad.glyph ? 'opacity-85' : 'text-[var(--text-muted)]'"
        >
          {{ rad.meaning }}
        </div>
      </button>
    </div>

    <!-- Selected Radical Detail & Matched Words -->
    <section class="surface p-6 space-y-5">
      <div class="flex items-start gap-4">
        <div class="w-16 h-16 rounded-[var(--r-md)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--accent)] flex items-center justify-center font-hanzi-serif text-[40px] leading-none shrink-0">
          {{ selectedRadical.glyph }}
        </div>
        <div class="space-y-1">
          <div class="flex flex-wrap items-baseline gap-2.5">
            <h2 class="text-[19px] font-semibold capitalize">{{ selectedRadical.meaning }}</h2>
            <span v-if="selectedRadical.variants.length > 1" class="text-[13px] text-[var(--text-muted)] font-hanzi">
              варианты: {{ selectedRadical.variants.join(' / ') }}
            </span>
          </div>
          <p class="text-[14px] text-[var(--text-secondary)] leading-relaxed">
            {{ selectedRadical.story }}
          </p>
        </div>
      </div>

      <div class="pt-4 border-t border-[var(--border-subtle)] space-y-3">
        <p class="text-[13px] text-[var(--text-muted)]">
          Слова в твоём словаре · <span class="font-mono-num">{{ matchedWords.length }}</span>
        </p>

        <div v-if="matchedWords.length === 0" class="text-[14px] text-[var(--text-secondary)]">
          Пока таких слов в базе немного — добавляй новые слова с фото, и они появятся здесь.
        </div>

        <div v-else class="ruled-list">
          <div
            v-for="word in matchedWords"
            :key="word.id"
            class="ruled-row py-3 cursor-default"
          >
            <div class="min-w-0 flex items-baseline gap-3 flex-wrap">
              <span class="font-hanzi-serif text-[22px] text-[var(--text-primary)]">{{ word.hanzi }}</span>
              <span class="text-[14px] font-medium"><ToneText :pinyin="word.pinyin" /></span>
              <span class="text-[14px] text-[var(--text-secondary)] truncate">{{ word.translation }}</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <AudioButton :text="word.hanzi" compact />
              <button
                type="button"
                class="cozy-btn cozy-btn-soft h-8 w-8 p-0"
                title="Потренировать пропись"
                @click="router.push({ name: 'writing', query: { wordId: String(word.id) } })"
              >
                <PenTool class="w-3.5 h-3.5" :stroke-width="1.65" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
