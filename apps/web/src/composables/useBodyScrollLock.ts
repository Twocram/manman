import { onBeforeUnmount, watch, type Ref } from 'vue';

/**
 * Locks background page scrolling when a modal/sheet is open.
 * Uses the iOS Safari-safe fixed-body technique so touch scrolling
 * inside a bottom sheet never scrolls the page behind it.
 */
export function useBodyScrollLock(locked: Ref<boolean>) {
  let savedScrollY = 0;
  let isApplied = false;

  function lock() {
    if (isApplied || typeof window === 'undefined') return;
    savedScrollY = window.scrollY;
    const body = document.body;
    body.style.position = 'fixed';
    body.style.top = `-${savedScrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.overflow = 'hidden';
    isApplied = true;
  }

  function unlock() {
    if (!isApplied || typeof window === 'undefined') return;
    const body = document.body;
    body.style.position = '';
    body.style.top = '';
    body.style.left = '';
    body.style.right = '';
    body.style.width = '';
    body.style.overflow = '';
    isApplied = false;
    window.scrollTo(0, savedScrollY);
  }

  watch(
    locked,
    (val) => {
      if (val) lock();
      else unlock();
    },
    { immediate: true }
  );

  onBeforeUnmount(() => {
    unlock();
  });
}
