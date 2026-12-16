// 全站动效与交互运行时（由 Motion.dev 引擎驱动）：
// - 分区入场与焦点卡片触屏入屏动效（inView）
// - 卡片光标聚光灯（桌面 mouse 跟随 + 触屏落点脉冲与静态微光）
// - 磁吸列表滑动背板（Motion hover() 自动隔离触屏 + 触屏按压反馈）
// - 首页工作台：分类筛选（URL ?cat= 同步 + 横向滚入居中）与说说微件切换
// - 全局底部提示（serina:toast）
//
// 与 ClientRouter 的关系：每次 astro:before-swap 拆掉旧监听，astro:page-load 按当前 DOM 重建。

import { hover, inView } from 'motion';

const SECTION_SELECTOR = '[data-motion]';
const ITEM_SELECTOR = '[data-motion-item]';
const STAGGER_MS = 55;
const STAGGER_STEPS = 6;

type Teardown = () => void;

interface ShuoEntry {
  time: string;
  title: string;
  body: string;
}

let teardown: Teardown | null = null;

function isTouchPrimary(): boolean {
  return window.matchMedia('(hover: none)').matches;
}

function initReveal(): Teardown {
  const cleanups: Teardown[] = [];
  const items = [...document.querySelectorAll<HTMLElement>(`${SECTION_SELECTOR} ${ITEM_SELECTOR}`)];

  if (items.length > 0) {
    for (const section of document.querySelectorAll<HTMLElement>(SECTION_SELECTOR)) {
      const sectionItems = [...section.querySelectorAll<HTMLElement>(ITEM_SELECTOR)];
      sectionItems.forEach((item, index) => {
        const step = Math.min(index, STAGGER_STEPS);
        item.style.setProperty('--motion-delay', `${step * STAGGER_MS}ms`);
      });
    }

    const viewport = window.innerHeight;
    for (const item of items) {
      if (item.getBoundingClientRect().top < viewport) item.classList.add('is-revealed');
    }

    const root = document.documentElement;
    root.dataset.motion = 'on';
    void root.offsetHeight;

    const pending = items.filter((item) => !item.classList.contains('is-revealed'));
    if (pending.length > 0) {
      cleanups.push(
        inView(
          pending,
          (element) => {
            element.classList.add('is-revealed');
          },
          { margin: '0px 0px -8% 0px', amount: 0.08 },
        ),
      );
    }

    const onFocus = (event: FocusEvent): void => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const item = target.closest<HTMLElement>(ITEM_SELECTOR);
      if (item?.closest(SECTION_SELECTOR)) item.classList.add('is-revealed');
    };
    document.addEventListener('focusin', onFocus);

    cleanups.push(() => {
      document.removeEventListener('focusin', onFocus);
      root.removeAttribute('data-motion');
    });
  }

  // 触屏设备在卡片入屏时自动触发一次静态聚光微光、扫光与签名边框描边
  if (isTouchPrimary()) {
    const touchCards = [
      ...document.querySelectorAll<HTMLElement>('[data-spotlight], .card-shimmer, .svg-draw-group'),
    ];
    if (touchCards.length > 0) {
      cleanups.push(
        inView(
          touchCards,
          (element) => {
            if (element.hasAttribute('data-spotlight')) element.classList.add('is-revealed');
            if (element.classList.contains('card-shimmer')) {
              element.classList.add('is-shimmer-played');
            }
            if (element.classList.contains('svg-draw-group')) {
              element.classList.add('is-drawn');
            }
          },
          { amount: 0.2 },
        ),
      );
    }
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}

function initSpotlight(): Teardown {
  const cleanups: Teardown[] = [];
  const cards = [...document.querySelectorAll<HTMLElement>('[data-spotlight]')];
  if (cards.length === 0) return () => {};

  if (!isTouchPrimary()) {
    const onMove = (event: PointerEvent): void => {
      if (event.pointerType !== 'mouse') return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const card = target.closest<HTMLElement>('[data-spotlight]');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${(event.clientX - rect.left).toFixed(1)}px`);
      card.style.setProperty('--my', `${(event.clientY - rect.top).toFixed(1)}px`);
    };

    document.addEventListener('pointermove', onMove, { passive: true });
    cleanups.push(() => document.removeEventListener('pointermove', onMove));
  }

  // 触屏按压聚光灯脉冲：记录手指落点，抬起或滚动后柔和淡出
  let activeCard: HTMLElement | null = null;
  let fadeTimer = 0;

  const clearPulse = (): void => {
    window.clearTimeout(fadeTimer);
    fadeTimer = 0;
    if (!activeCard) return;
    const card = activeCard;
    activeCard = null;
    card.classList.remove('is-touch-spotlight');
    card.style.removeProperty('--mx');
    card.style.removeProperty('--my');
  };

  const onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse') return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const card = target.closest<HTMLElement>('[data-spotlight]');
    if (!card) return;

    clearPulse();
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${(event.clientX - rect.left).toFixed(1)}px`);
    card.style.setProperty('--my', `${(event.clientY - rect.top).toFixed(1)}px`);
    card.classList.add('is-touch-spotlight');
    activeCard = card;
  };

  const scheduleFade = (): void => {
    if (!activeCard) return;
    window.clearTimeout(fadeTimer);
    fadeTimer = window.setTimeout(clearPulse, 450);
  };

  document.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointerup', scheduleFade, { passive: true });
  window.addEventListener('pointercancel', clearPulse, { passive: true });
  window.addEventListener('scroll', clearPulse, { passive: true });

  cleanups.push(() => {
    clearPulse();
    document.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', scheduleFade);
    window.removeEventListener('pointercancel', clearPulse);
    window.removeEventListener('scroll', clearPulse);
  });

  return () => {
    for (const fn of cleanups) fn();
  };
}

function initAvatarPulse(): Teardown {
  if (!isTouchPrimary()) return () => {};
  let timer = 0;

  const onTap = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse') return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const ring = target.closest<HTMLElement>('.avatar-ring');
    if (!ring) return;
    ring.classList.add('is-halo-pulse');
    window.clearTimeout(timer);
    timer = window.setTimeout(() => ring.classList.remove('is-halo-pulse'), 1400);
  };

  document.addEventListener('pointerdown', onTap, { passive: true });
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener('pointerdown', onTap);
  };
}

function initMagneticLists(): Teardown {
  const lists = [...document.querySelectorAll<HTMLElement>('[data-magnet-list]')];
  if (lists.length === 0) return () => {};

  const cleanups: Teardown[] = [];

  for (const list of lists) {
    let backdrop = list.querySelector<HTMLElement>(':scope > .magnet-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.className = 'magnet-backdrop';
      backdrop.setAttribute('aria-hidden', 'true');
      list.prepend(backdrop);
    }

    const items = [...list.querySelectorAll<HTMLElement>(':scope > [data-magnet-item]')];
    let touchResetTimer = 0;

    const clearHover = (): void => {
      window.clearTimeout(touchResetTimer);
      for (const item of items) item.classList.remove('is-hovered', 'is-pressed');
      backdrop.style.opacity = '0';
    };

    const moveTo = (item: HTMLElement): void => {
      if (item.hidden) return;
      for (const sibling of items) sibling.classList.toggle('is-hovered', sibling === item);
      backdrop.style.width = `${item.offsetWidth}px`;
      backdrop.style.height = `${item.offsetHeight}px`;
      backdrop.style.transform = `translate3d(${item.offsetLeft}px, ${item.offsetTop}px, 0)`;
      backdrop.style.opacity = '1';
    };

    // Motion hover() 自动过滤触屏模拟的伪悬停事件，只响应真实指针设备
    if (items.length > 0) {
      cleanups.push(
        hover(items, (element) => {
          if (element instanceof HTMLElement) moveTo(element);
          return () => {};
        }),
      );
      cleanups.push(
        hover(list, () => () => {
          clearHover();
        }),
      );
    }

    const onFocusIn = (event: FocusEvent): void => {
      const target = event.currentTarget;
      if (target instanceof HTMLElement) moveTo(target);
    };

    const onFocusOut = (event: FocusEvent): void => {
      const next = event.relatedTarget;
      if (!(next instanceof Node) || !list.contains(next)) clearHover();
    };

    // 触屏：按下瞬间吸合背板与轻微内缩反馈，松手或滚动后立即归零，不留粘滞 hover
    const onTouchDown = (event: PointerEvent): void => {
      if (event.pointerType === 'mouse') return;
      const item = event.currentTarget;
      if (!(item instanceof HTMLElement) || item.hidden) return;
      window.clearTimeout(touchResetTimer);
      item.classList.add('is-pressed');
      moveTo(item);
    };

    const onTouchEnd = (): void => {
      for (const item of items) item.classList.remove('is-pressed');
      window.clearTimeout(touchResetTimer);
      touchResetTimer = window.setTimeout(clearHover, 240);
    };

    for (const item of items) {
      item.addEventListener('focusin', onFocusIn);
      item.addEventListener('pointerdown', onTouchDown, { passive: true });
    }
    list.addEventListener('focusout', onFocusOut);
    window.addEventListener('pointerup', onTouchEnd, { passive: true });
    window.addEventListener('pointercancel', clearHover, { passive: true });
    window.addEventListener('scroll', clearHover, { passive: true });

    cleanups.push(() => {
      for (const item of items) {
        item.removeEventListener('focusin', onFocusIn);
        item.removeEventListener('pointerdown', onTouchDown);
      }
      list.removeEventListener('focusout', onFocusOut);
      window.removeEventListener('pointerup', onTouchEnd);
      window.removeEventListener('pointercancel', clearHover);
      window.removeEventListener('scroll', clearHover);
      clearHover();
    });
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}

function initHomeWorkspace(): Teardown {
  const cleanups: Teardown[] = [];

  // 1. 分类筛选条（横向可滚 + URL ?cat= 同步）
  const seg = document.querySelector<HTMLElement>('.seg-filter');
  if (seg) {
    const thumb = seg.querySelector<HTMLElement>('.seg-thumb');
    const buttons = [...seg.querySelectorAll<HTMLButtonElement>('.seg-btn')];
    const spotlightRow = document.querySelector<HTMLElement>('[data-spotlight-row]');
    const feed = document.querySelector<HTMLElement>('[data-home-feed]');
    const feedCount = document.querySelector<HTMLElement>('[data-feed-count]');
    const rows = feed ? [...feed.querySelectorAll<HTMLElement>('[data-magnet-item]')] : [];

    const positionThumb = (): void => {
      const active = seg.querySelector<HTMLElement>('.seg-btn.is-active');
      if (!thumb || !active) return;
      thumb.style.width = `${active.offsetWidth}px`;
      thumb.style.height = `${active.offsetHeight}px`;
      thumb.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
      thumb.style.opacity = '1';
    };

    const syncQuery = (cat: string): void => {
      const url = new URL(window.location.href);
      if (cat === 'all') url.searchParams.delete('cat');
      else url.searchParams.set('cat', cat);
      window.history.replaceState(null, '', url);
    };

    const applyCategory = (
      cat: string,
      opts: { syncUrl?: boolean; scrollChip?: boolean } = {},
    ): void => {
      const matched = buttons.find((btn) => btn.dataset.cat === cat);
      const targetCat = matched?.dataset.cat ?? 'all';

      for (const btn of buttons) {
        const active = btn.dataset.cat === targetCat;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
        if (active && opts.scrollChip) {
          btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
      }

      if (spotlightRow) spotlightRow.hidden = targetCat !== 'all';

      let visibleCount = 0;
      for (const row of rows) {
        const inSpotlight = row.dataset.inSpotlight === 'true';
        const show = targetCat === 'all' ? !inSpotlight : row.dataset.postCat === targetCat;
        row.hidden = !show;
        row.classList.remove('is-hovered', 'is-pressed');
        if (show) {
          visibleCount += 1;
          row.classList.add('is-revealed');
        }
      }

      const backdrop = feed?.querySelector<HTMLElement>(':scope > .magnet-backdrop');
      if (backdrop) backdrop.style.opacity = '0';

      if (feedCount) {
        feedCount.textContent = String(targetCat === 'all' ? rows.length : visibleCount);
      }

      if (opts.syncUrl !== false) syncQuery(targetCat);
      requestAnimationFrame(positionThumb);
    };

    const onSegClick = (event: MouseEvent): void => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const btn = target.closest<HTMLButtonElement>('.seg-btn');
      if (!btn?.dataset.cat) return;
      applyCategory(btn.dataset.cat, { syncUrl: true, scrollChip: true });
    };

    const initialCat = new URLSearchParams(window.location.search).get('cat');
    if (initialCat && initialCat !== 'all') {
      applyCategory(initialCat, { syncUrl: false, scrollChip: false });
    } else {
      requestAnimationFrame(positionThumb);
    }

    seg.addEventListener('click', onSegClick);
    window.addEventListener('resize', positionThumb, { passive: true });

    cleanups.push(() => {
      seg.removeEventListener('click', onSegClick);
      window.removeEventListener('resize', positionThumb);
    });
  }

  // 2. 侧栏/移动端实时说说切换微件
  const switchers = [...document.querySelectorAll<HTMLElement>('[data-shuo-switcher]')];
  for (const switcher of switchers) {
    let items: ShuoEntry[] = [];
    try {
      items = JSON.parse(switcher.dataset.shuoItems ?? '[]') as ShuoEntry[];
    } catch {
      items = [];
    }
    const nextBtn = switcher.querySelector<HTMLButtonElement>('[data-shuo-next]');
    const bodyBox = switcher.querySelector<HTMLElement>('[data-shuo-body]');
    const titleEl = switcher.querySelector<HTMLElement>('[data-shuo-title]');
    const textEl = switcher.querySelector<HTMLElement>('[data-shuo-text]');
    const timeEl = switcher.querySelector<HTMLElement>('[data-shuo-time]');
    const counterEl = switcher.querySelector<HTMLElement>('[data-shuo-counter]');
    let index = 0;

    const cycle = (): void => {
      if (items.length <= 1 || !bodyBox || !textEl) return;
      index = (index + 1) % items.length;
      const current = items[index];
      if (titleEl) {
        titleEl.textContent = current.title;
        titleEl.hidden = !current.title;
      }
      textEl.textContent = current.body;
      if (timeEl) timeEl.textContent = current.time;
      if (counterEl) counterEl.textContent = `0${index + 1}/0${items.length}`;
      bodyBox.classList.remove('shuoshuo-slide');
      void bodyBox.offsetWidth;
      bodyBox.classList.add('shuoshuo-slide');
    };

    const onNext = (event: MouseEvent): void => {
      event.stopPropagation();
      cycle();
    };

    nextBtn?.addEventListener('click', onNext);
    bodyBox?.addEventListener('click', cycle);
    cleanups.push(() => {
      nextBtn?.removeEventListener('click', onNext);
      bodyBox?.removeEventListener('click', cycle);
    });
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}

function initToast(): Teardown {
  let timer = 0;
  const onToast = (event: Event): void => {
    const toast = document.getElementById('site-toast');
    if (!toast) return;
    const detail = (event as CustomEvent<string>).detail;
    if (!detail) return;
    toast.textContent = detail;
    toast.classList.add('is-show');
    window.clearTimeout(timer);
    timer = window.setTimeout(() => toast.classList.remove('is-show'), 2000);
  };

  window.addEventListener('serina:toast', onToast);
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener('serina:toast', onToast);
  };
}

function boot(): void {
  teardown?.();
  teardown = null;

  const cleanups: Teardown[] = [initHomeWorkspace(), initToast()];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!reduce.matches && typeof IntersectionObserver !== 'undefined') {
    cleanups.push(initReveal(), initSpotlight(), initAvatarPulse(), initMagneticLists());
  }

  teardown = () => {
    for (let i = cleanups.length - 1; i >= 0; i--) cleanups[i]();
  };
}

document.addEventListener('astro:before-swap', () => {
  teardown?.();
  teardown = null;
});

document.addEventListener('astro:page-load', boot);
