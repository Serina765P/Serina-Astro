<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import {
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerOverlay,
  DrawerPortal,
  DrawerRoot,
  DrawerTitle,
  DrawerTrigger,
} from 'vaul-vue';
import type { TocNode } from '../../lib/toc';
import MobileTocBranch from './MobileTocBranch.vue';

const props = defineProps<{
  nodes: TocNode[];
  collapsible: boolean;
}>();

const open = ref(false);
const activeIds = ref<string[]>([]);
const activeLabel = ref('本文目录');
const manualOpenSlugs = ref<Set<string>>(new Set());

const activeSet = computed(() => new Set(activeIds.value));

// 自动展开当前激活章节的祖先链，叠加用户手动切换的折叠项
const openSet = computed(() => {
  const result = new Set(manualOpenSlugs.value);
  function markAncestors(list: TocNode[]): boolean {
    let matched = false;
    for (const node of list) {
      const childMatched = node.children.length > 0 && markAncestors(node.children);
      const selfMatched = activeSet.value.has(node.slug);
      if (childMatched || selfMatched) {
        if (childMatched) result.add(node.slug);
        matched = true;
      }
    }
    return matched;
  }
  markAncestors(props.nodes);
  return result;
});

function toggleSlug(slug: string): void {
  const next = new Set(manualOpenSlugs.value);
  if (next.has(slug)) next.delete(slug);
  else next.add(slug);
  manualOpenSlugs.value = next;
}

function handleSelect(slug: string): void {
  open.value = false;
  // 等待 Vaul 释放 body 滚锁后再平滑滚动到目标锚点
  window.setTimeout(() => {
    const target = document.getElementById(slug);
    if (!target) return;
    window.history.pushState(null, '', `#${slug}`);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }, 110);
}

function handleActiveChange(event: Event): void {
  const detail = (event as CustomEvent<{ ids: string[]; label: string }>).detail;
  if (!detail) return;
  activeIds.value = detail.ids;
  activeLabel.value = detail.label || '本文目录';
}

function handleBeforeSwap(): void {
  open.value = false;
}

onMounted(() => {
  window.addEventListener('serina:toc-active', handleActiveChange);
  document.addEventListener('astro:before-swap', handleBeforeSwap);
});

onBeforeUnmount(() => {
  window.removeEventListener('serina:toc-active', handleActiveChange);
  document.removeEventListener('astro:before-swap', handleBeforeSwap);
});
</script>

<template>
  <div class="mobile-toc-dock lg:hidden">
    <DrawerRoot v-model:open="open">
      <DrawerTrigger as-child>
        <button
          type="button"
          aria-label="打开本文目录"
          class="mobile-toc-pill"
        >
          <svg class="size-4 shrink-0 text-sub" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M9 7h12v2H9V7zm0 10h12v2H9v-2zm0-5h12v2H9v-2zM3 7h4v2H3V7zm0 10h4v2H3v-2zm0-5h4v2H3v-2z" />
          </svg>
          <span class="min-w-0 truncate font-medium text-ink">{{ activeLabel }}</span>
          <svg
            :class="['size-4 shrink-0 text-sub transition-transform duration-200', open && 'rotate-180']"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M7.41 15.41L12 10.83l4.59 4.58L18 14l-6-6-6 6z" />
          </svg>
        </button>
      </DrawerTrigger>

      <DrawerPortal>
        <DrawerOverlay class="vaul-overlay" />
        <DrawerContent class="vaul-sheet px-4">
          <div class="vaul-handle" aria-hidden="true" />
          <div class="mb-2.5 flex items-center justify-between gap-3 border-b border-line pb-2.5">
            <div>
              <DrawerTitle class="text-sm font-bold tracking-wide text-ink">本文目录</DrawerTitle>
              <DrawerDescription class="text-note text-sub">轻点章节即可跳转，向下滑动收起</DrawerDescription>
            </div>
            <DrawerClose as-child>
              <button
                type="button"
                aria-label="关闭目录"
                class="grid size-11 shrink-0 place-items-center rounded-lg border border-line bg-surface text-sub transition-colors active:scale-95"
              >
                <svg class="size-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path
                    d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"
                  />
                </svg>
              </button>
            </DrawerClose>
          </div>

          <nav
            aria-label="本文目录"
            class="min-h-0 flex-1 overflow-y-auto overscroll-contain py-1"
          >
            <MobileTocBranch
              :nodes="nodes"
              :collapsible="collapsible"
              :active-set="activeSet"
              :open-set="openSet"
              @select="handleSelect"
              @toggle="toggleSlug"
            />
          </nav>
        </DrawerContent>
      </DrawerPortal>
    </DrawerRoot>
  </div>
</template>

<style scoped>
.mobile-toc-dock {
  position: fixed;
  bottom: calc(1.25rem + env(safe-area-inset-bottom, 0px));
  left: 1rem;
  z-index: var(--z-sticky-head);
}

.mobile-toc-pill {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  /* 右侧给 44px 返回顶部按钮让位：左 1rem + 右 1rem + 按钮 2.75rem + 间距 0.75rem = 5.5rem */
  max-width: min(21rem, calc(100vw - 5.5rem));
  min-height: 2.75rem;
  padding: 0.5rem 0.9rem;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface-elevated);
  color: var(--body);
  font-size: 0.875rem;
  line-height: 1.2;
  box-shadow: var(--elev-md);
  cursor: pointer;
  touch-action: manipulation;
  transition: transform 140ms ease, border-color 160ms ease;
}

.mobile-toc-pill:active {
  transform: scale(0.97);
}
</style>
