<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from 'reka-ui';

interface QuickPost {
  title: string;
  url: string;
  category: string;
  date: string;
  tags: string[];
  excerpt: string;
}

interface QuickShuo {
  title: string;
  body: string;
  date: string;
  url: string;
}

interface QuickIndex {
  posts: QuickPost[];
  shuoshuo: QuickShuo[];
}

interface MatchEntry {
  url: string;
  title: string;
  meta: string;
  badge: string;
}

const open = ref(false);
const query = ref('');
const loading = ref(false);
const loadError = ref(false);
const activeIndex = ref(0);
const cachedIndex = ref<QuickIndex | null>(null);
const inputRef = ref<HTMLInputElement | null>(null);
const resultsRef = ref<HTMLElement | null>(null);

let indexPromise: Promise<QuickIndex> | null = null;

async function ensureIndex(): Promise<void> {
  if (cachedIndex.value) return;
  loading.value = true;
  loadError.value = false;
  try {
    if (!indexPromise) {
      indexPromise = fetch('/quick-index.json', {
        headers: { Accept: 'application/json' },
      }).then((res) => {
        if (!res.ok) throw new Error('quick-index unavailable');
        return res.json() as Promise<QuickIndex>;
      });
    }
    cachedIndex.value = await indexPromise;
  } catch {
    loadError.value = true;
    indexPromise = null;
  } finally {
    loading.value = false;
  }
}

const matches = computed<MatchEntry[]>(() => {
  if (!cachedIndex.value) return [];
  const q = query.value.trim().toLocaleLowerCase('zh-CN');

  const postMatches = cachedIndex.value.posts
    .filter(
      (p) =>
        !q ||
        p.title.toLocaleLowerCase('zh-CN').includes(q) ||
        p.category.toLocaleLowerCase('zh-CN').includes(q) ||
        p.excerpt.toLocaleLowerCase('zh-CN').includes(q) ||
        p.tags.some((t) => t.toLocaleLowerCase('zh-CN').includes(q)),
    )
    .slice(0, 8)
    .map((p) => ({
      url: p.url,
      title: p.title,
      meta: `${p.category ? `${p.category} · ` : ''}${p.date}`,
      badge: '文章',
    }));

  const shuoMatches = cachedIndex.value.shuoshuo
    .filter(
      (s) =>
        !q ||
        s.title.toLocaleLowerCase('zh-CN').includes(q) ||
        s.body.toLocaleLowerCase('zh-CN').includes(q),
    )
    .slice(0, 5)
    .map((s) => ({
      url: s.url,
      title: s.title || s.body,
      meta: `${s.date}${s.title ? ` · ${s.body}` : ''}`,
      badge: '说说',
    }));

  return [...postMatches, ...shuoMatches];
});

const fullSearchHref = computed(() => {
  const trimmed = query.value.trim();
  return trimmed ? `/search/?q=${encodeURIComponent(trimmed)}` : '/search/';
});

watch(matches, () => {
  activeIndex.value = 0;
});

watch(open, async (isOpen) => {
  if (isOpen) {
    query.value = '';
    activeIndex.value = 0;
    void ensureIndex();
    await nextTick();
    inputRef.value?.focus();
  }
});

function openPalette(): void {
  open.value = true;
}

function closePalette(): void {
  open.value = false;
}

function moveSelection(delta: number): void {
  const total = matches.value.length;
  if (total === 0) return;
  activeIndex.value = (((activeIndex.value + delta) % total) + total) % total;
  void nextTick(() => {
    const items = resultsRef.value?.querySelectorAll<HTMLElement>('.cmdk-item');
    items?.[activeIndex.value]?.scrollIntoView({ block: 'nearest' });
  });
}

function onInputKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    moveSelection(1);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    moveSelection(-1);
  } else if (event.key === 'Enter') {
    const items = resultsRef.value?.querySelectorAll<HTMLAnchorElement>('.cmdk-item');
    const selected = items?.[activeIndex.value];
    if (selected) {
      event.preventDefault();
      closePalette();
      selected.click();
    }
  }
}

function handleDocumentClick(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;
  if (target.closest('[data-cmdk-open]')) {
    event.preventDefault();
    openPalette();
  }
}

function handleDocumentKeydown(event: KeyboardEvent): void {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    open.value = !open.value;
  }
}

onMounted(() => {
  document.addEventListener('click', handleDocumentClick);
  document.addEventListener('keydown', handleDocumentKeydown);
  window.addEventListener('serina:cmdk-open', openPalette);
  document.addEventListener('astro:before-swap', closePalette);
});

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick);
  document.removeEventListener('keydown', handleDocumentKeydown);
  window.removeEventListener('serina:cmdk-open', openPalette);
  document.removeEventListener('astro:before-swap', closePalette);
});
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay class="cmdk-backdrop" />
      <DialogContent
        class="cmdk-modal-shell"
        @open-auto-focus.prevent="inputRef?.focus()"
      >
        <DialogTitle class="sr-only">站内快速搜索</DialogTitle>
        <DialogDescription class="sr-only">
          按文章标题、分类、标签或说说内容检索站内归档
        </DialogDescription>

        <div class="cmdk-modal">
          <div class="flex items-center gap-2 border-b border-line px-3.5 py-2.5 sm:px-4 sm:py-3">
            <svg
              class="size-5 shrink-0 text-sub sm:size-4"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"
              />
            </svg>
            <!-- 移动端维持 16px (text-base)，防止 iOS Safari 聚焦输入框自动放大页面 -->
            <input
              ref="inputRef"
              v-model="query"
              type="search"
              enterkeyhint="search"
              placeholder="搜索文章标题、分类、标签或说说…"
              aria-label="搜索文章与说说"
              autocomplete="off"
              @keydown="onInputKeydown"
              class="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-sub sm:text-sm"
            />
            <DialogClose as-child>
              <button
                type="button"
                aria-label="关闭搜索"
                class="inline-flex min-h-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface px-2.5 text-note font-medium text-sub transition-colors hover:border-line-hover hover:text-ink sm:min-h-7 sm:px-2 sm:font-mono sm:text-[11px]"
              >
                <span class="sm:hidden">取消</span>
                <span class="hidden sm:inline">ESC</span>
              </button>
            </DialogClose>
          </div>

          <div
            ref="resultsRef"
            class="max-h-[min(52dvh,22rem)] overflow-y-auto overscroll-contain p-2"
            role="listbox"
          >
            <p v-if="loading && !cachedIndex" class="py-6 text-center text-note text-sub">
              正在载入索引…
            </p>
            <p v-else-if="loadError" class="py-6 text-center text-note text-sub">
              索引加载失败，请使用下方全文搜索。
            </p>
            <p v-else-if="matches.length === 0" class="py-8 text-center text-note text-sub">
              没有匹配的文章或说说，可以试试下方的全文搜索。
            </p>
            <template v-else>
              <a
                v-for="(item, idx) in matches"
                :key="item.url"
                :href="item.url"
                role="option"
                :aria-selected="idx === activeIndex"
                :class="['cmdk-item', idx === activeIndex && 'is-selected']"
                @click="closePalette"
              >
                <div class="min-w-0">
                  <div class="truncate text-sm font-semibold text-ink">{{ item.title }}</div>
                  <div class="mt-0.5 truncate font-mono text-[11px] text-sub">{{ item.meta }}</div>
                </div>
                <span class="cmdk-badge">{{ item.badge }}</span>
              </a>
            </template>
          </div>

          <div
            class="flex items-center justify-between border-t border-line bg-surface px-4 py-2.5 text-note text-sub"
          >
            <span class="hidden font-mono text-[11px] sm:inline">↑↓ 选择 · Enter 打开 · Esc 关闭</span>
            <a
              :href="fullSearchHref"
              @click="closePalette"
              class="ml-auto inline-flex min-h-9 items-center gap-1 font-medium text-ink transition-colors hover:text-brand-strong"
            >
              <span>前往全文搜索页（Pagefind）</span>
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style scoped>
.cmdk-backdrop {
  position: fixed;
  inset: 0;
  z-index: var(--z-page-loading);
  background: rgb(0 0 0 / 0.52);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}

.cmdk-modal-shell {
  position: fixed;
  top: max(1rem, 8dvh);
  left: 50%;
  transform: translateX(-50%);
  z-index: var(--z-page-loading);
  width: calc(100vw - 1.5rem);
  max-width: 35rem;
  outline: none;
}

.cmdk-modal {
  overflow: hidden;
  border: 1px solid var(--line-hover);
  border-radius: 14px;
  background: var(--surface-elevated);
  color: var(--ink);
  box-shadow: var(--elev-lg);
}

.cmdk-item {
  display: flex;
  width: 100%;
  min-height: 2.75rem;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border-radius: 8px;
  padding: 0.5rem 0.75rem;
  text-align: left;
  transition: background-color 140ms ease;
}

@media (hover: hover) {
  .cmdk-item:hover {
    background: var(--surface);
  }
}

.cmdk-item.is-selected {
  background: var(--surface);
}

.cmdk-badge {
  flex-shrink: 0;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--bg);
  padding: 0.15rem 0.45rem;
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  color: var(--sub);
}
</style>
