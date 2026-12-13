import { createRouter, createWebHistory } from 'vue-router';
import DialoguesView from '@/views/DialoguesView.vue';
import DictionaryView from '@/views/DictionaryView.vue';
import HomeView from '@/views/HomeView.vue';
import PinyinView from '@/views/PinyinView.vue';
import SettingsView from '@/views/SettingsView.vue';
import StudyView from '@/views/StudyView.vue';
import WritingView from '@/views/WritingView.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView, meta: { title: 'Сегодня' } },
    { path: '/study', name: 'study', component: StudyView, meta: { title: 'Карточки' } },
    { path: '/writing', name: 'writing', component: WritingView, meta: { title: 'Прописи' } },
    { path: '/dialogues', name: 'dialogues', component: DialoguesView, meta: { title: 'Диалоги' } },
    { path: '/pinyin', name: 'pinyin', component: PinyinView, meta: { title: 'Пиньинь' } },
    { path: '/dictionary', name: 'dictionary', component: DictionaryView, meta: { title: 'Словарь' } },
    { path: '/settings', name: 'settings', component: SettingsView, meta: { title: 'Настройки' } },
  ],
  scrollBehavior() {
    return { top: 0 };
  },
});
