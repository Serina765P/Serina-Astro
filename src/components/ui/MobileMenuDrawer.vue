<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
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

export interface NavItem {
  label: string;
  icon: string;
  href: string;
}

const props = defineProps<{
  items: NavItem[];
  author: string;
  initialPath: string;
}>();

const open = ref(false);
const currentPath = ref(props.initialPath);

function isActive(href: string): boolean {
  if (href === '/') return currentPath.value === '/';
  return currentPath.value.startsWith(href);
}

function handlePageLoad(): void {
  currentPath.value = window.location.pathname;
  open.value = false;
}

function handleBeforeSwap(): void {
  open.value = false;
}

function openSearch(): void {
  open.value = false;
  window.setTimeout(() => {
    window.dispatchEvent(new CustomEvent('serina:cmdk-open'));
  }, 180);
}

onMounted(() => {
  currentPath.value = window.location.pathname;
  document.addEventListener('astro:page-load', handlePageLoad);
  document.addEventListener('astro:before-swap', handleBeforeSwap);
});

onBeforeUnmount(() => {
  document.removeEventListener('astro:page-load', handlePageLoad);
  document.removeEventListener('astro:before-swap', handleBeforeSwap);
});
</script>

<template>
  <DrawerRoot v-model:open="open">
    <DrawerTrigger as-child>
      <button
        type="button"
        aria-label="打开导航菜单"
        class="grid size-11 cursor-pointer place-items-center rounded-lg border border-line bg-surface text-sub transition-colors active:scale-95 hover:border-line-hover hover:bg-surface-elevated hover:text-ink lg:hidden"
      >
        <svg class="size-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z" />
        </svg>
      </button>
    </DrawerTrigger>

    <DrawerPortal>
      <DrawerOverlay class="vaul-overlay" />
      <DrawerContent class="vaul-sheet px-4">
        <div class="vaul-handle" aria-hidden="true" />
        <div class="mb-3 flex items-center justify-between gap-3 border-b border-line pb-3">
          <div>
            <DrawerTitle class="text-base font-bold text-ink">{{ author }} · 导航</DrawerTitle>
            <DrawerDescription class="text-note text-sub">选择页面或快速检索站内内容</DrawerDescription>
          </div>
          <DrawerClose as-child>
            <button
              type="button"
              aria-label="关闭导航菜单"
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

        <nav aria-label="移动端导航" class="overflow-y-auto overscroll-contain">
          <ul class="grid grid-cols-2 gap-2">
            <li v-for="item in items" :key="item.href">
              <a
                :href="item.href"
                :aria-current="isActive(item.href) ? 'page' : undefined"
                @click="open = false"
                :class="[
                  'flex min-h-11 items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition-colors active:scale-[0.98]',
                  isActive(item.href)
                    ? 'border-line-hover bg-surface-2 text-ink shadow-sm'
                    : 'border-line bg-surface text-body',
                ]"
              >
                <span>{{ item.label }}</span>
                <span
                  v-if="isActive(item.href)"
                  class="size-1.5 rounded-full bg-brand"
                  aria-hidden="true"
                />
              </a>
            </li>
          </ul>

          <div class="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3">
            <button
              type="button"
              @click="openSearch"
              class="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm font-medium text-ink transition-colors active:scale-[0.98]"
            >
              <svg class="size-4 text-sub" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path
                  d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"
                />
              </svg>
              <span>站内搜索</span>
            </button>
            <a
              href="https://www.serina.top/"
              target="_blank"
              rel="noopener noreferrer"
              class="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-medium text-sub transition-colors active:scale-[0.98]"
            >
              <span>个人主页</span>
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        </nav>
      </DrawerContent>
    </DrawerPortal>
  </DrawerRoot>
</template>
