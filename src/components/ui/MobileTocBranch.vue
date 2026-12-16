<script setup lang="ts">
import type { TocNode } from '../../lib/toc';

defineOptions({
  name: 'MobileTocBranch',
});

defineProps<{
  nodes: TocNode[];
  collapsible: boolean;
  activeSet: Set<string>;
  openSet: Set<string>;
}>();

const emit = defineEmits<{
  select: [slug: string];
  toggle: [slug: string];
}>();
</script>

<template>
  <ul class="m-0 list-none space-y-0.5 p-0">
    <li v-for="node in nodes" :key="node.slug" class="min-w-0">
      <div class="flex items-center gap-1">
        <a
          :href="`#${node.slug}`"
          @click.prevent="emit('select', node.slug)"
          :aria-current="activeSet.has(node.slug) ? 'location' : undefined"
          :class="[
            'flex min-h-10 min-w-0 flex-1 items-center rounded-lg px-3 py-1.5 text-sm leading-snug transition-colors active:bg-surface-2',
            activeSet.has(node.slug)
              ? 'bg-surface font-semibold text-ink'
              : 'text-sub',
          ]"
        >
          <span
            v-if="activeSet.has(node.slug)"
            class="mr-2 h-3.5 w-0.5 shrink-0 rounded-full bg-brand"
            aria-hidden="true"
          />
          <span class="truncate">{{ node.text }}</span>
        </a>

        <button
          v-if="collapsible && node.children.length > 0"
          type="button"
          :aria-expanded="openSet.has(node.slug)"
          :aria-label="`展开或收起「${node.text}」的子目录`"
          @click="emit('toggle', node.slug)"
          class="grid size-10 shrink-0 place-items-center rounded-lg text-sub transition-colors active:bg-surface-2"
        >
          <svg
            :class="['size-4 transition-transform duration-200', openSet.has(node.slug) && 'rotate-180']"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z" />
          </svg>
        </button>
      </div>

      <div
        v-if="node.children.length > 0 && (!collapsible || openSet.has(node.slug))"
        class="border-l border-line pl-3 ml-3 mt-0.5"
      >
        <MobileTocBranch
          :nodes="node.children"
          :collapsible="collapsible"
          :active-set="activeSet"
          :open-set="openSet"
          @select="emit('select', $event)"
          @toggle="emit('toggle', $event)"
        />
      </div>
    </li>
  </ul>
</template>
