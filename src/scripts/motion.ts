// 全站动效与交互运行时：
// - 分区入场（[data-motion] / [data-motion-item]）
// - 卡片光标聚光灯（[data-spotlight]）
// - 磁吸列表滑动背板（[data-magnet-list] / [data-magnet-item]）
// - 首页工作台：弹簧分类筛选（.seg-filter）与说说微件切换（[data-shuo-switcher]）
// - 全局底部提示（serina:toast）
//
// 与 ClientRouter 的关系：每次 astro:before-swap 拆掉旧监听，astro:page-load 按当前 DOM 重建。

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

function initReveal(): Teardown {
  const items = [...document.querySelectorAll<HTMLElement>(`${SECTION_SELECTOR} ${ITEM_SELECTOR}`)];
  if (items.length === 0) return () => {};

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

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        reveal(entry.target as HTMLElement);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );

  function reveal(item: HTMLElement): void {
    item.classList.add('is-revealed');
    observer.unobserve(item);
  }

  for (const item of items) {
    if (!item.classList.contains('is-revealed')) observer.observe(item);
  }

  const onFocus = (event: FocusEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const item = target.closest<HTMLElement>(ITEM_SELECTOR);
    if (item?.closest(SECTION_SELECTOR)) reveal(item);
  };
  document.addEventListener('focusin', onFocus);

  return () => {
    observer.disconnect();
    document.removeEventListener('focusin', onFocus);
    root.removeAttribute('data-motion');
  };
}

function initSpotlight(): Teardown {
  if (window.matchMedia('(hover: none)').matches) return () => {};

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
  return () => {
    document.removeEventListener('pointermove', onMove);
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
    const clearHover = (): void => {
      for (const item of items) item.classList.remove('is-hovered');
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

    const onItemEnter = (event: Event): void => {
      const target = event.currentTarget;
      if (target instanceof HTMLElement) moveTo(target);
    };

    const onFocusOut = (event: FocusEvent): void => {
      const next = event.relatedTarget;
      if (!(next instanceof Node) || !list.contains(next)) clearHover();
    };

    for (const item of items) {
      item.addEventListener('pointerenter', onItemEnter);
      item.addEventListener('focusin', onItemEnter);
    }
    list.addEventListener('pointerleave', clearHover);
    list.addEventListener('focusout', onFocusOut);

    cleanups.push(() => {
      for (const item of items) {
        item.removeEventListener('pointerenter', onItemEnter);
        item.removeEventListener('focusin', onItemEnter);
      }
      list.removeEventListener('pointerleave', clearHover);
      list.removeEventListener('focusout', onFocusOut);
      clearHover();
    });
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}

function initHomeWorkspace(): Teardown {
  const cleanups: Teardown[] = [];

  // 1. 弹簧分类筛选条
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

    const applyCategory = (cat: string): void => {
      for (const btn of buttons) {
        const active = btn.dataset.cat === cat;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      }

      if (spotlightRow) spotlightRow.hidden = cat !== 'all';

      let visibleCount = 0;
      for (const row of rows) {
        const inSpotlight = row.dataset.inSpotlight === 'true';
        const show = cat === 'all' ? !inSpotlight : row.dataset.postCat === cat;
        row.hidden = !show;
        row.classList.remove('is-hovered');
        if (show) {
          visibleCount += 1;
          row.classList.add('is-revealed');
        }
      }

      const backdrop = feed?.querySelector<HTMLElement>(':scope > .magnet-backdrop');
      if (backdrop) backdrop.style.opacity = '0';

      if (feedCount) {
        feedCount.textContent = String(cat === 'all' ? rows.length : visibleCount);
      }

      requestAnimationFrame(positionThumb);
    };

    const onSegClick = (event: MouseEvent): void => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const btn = target.closest<HTMLButtonElement>('.seg-btn');
      if (!btn?.dataset.cat) return;
      applyCategory(btn.dataset.cat);
    };

    requestAnimationFrame(positionThumb);
    seg.addEventListener('click', onSegClick);
    window.addEventListener('resize', positionThumb);

    cleanups.push(() => {
      seg.removeEventListener('click', onSegClick);
      window.removeEventListener('resize', positionThumb);
    });
  }

  // 2. 侧栏实时说说切换微件
  const switcher = document.querySelector<HTMLElement>('[data-shuo-switcher]');
  if (switcher) {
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
      if (items.length <= 1 || !bodyBox || !textEl || !timeEl) return;
      index = (index + 1) % items.length;
      const current = items[index];
      if (titleEl) {
        titleEl.textContent = current.title;
        titleEl.hidden = !current.title;
      }
      textEl.textContent = current.body;
      timeEl.textContent = current.time;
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
    cleanups.push(initReveal(), initSpotlight(), initMagneticLists());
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

export {};
