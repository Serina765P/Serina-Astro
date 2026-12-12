import type { HastNode, HastPluginDefinition, HastPluginList, HastVisitorContext } from 'satteri';
import {
  isCaptionText,
  splitTranslatorNotes,
  stripCaptionPrefix,
  stripCaptionSuffix,
} from './editorial';
import { isInsideCode } from './hast-helpers';

type ElementNode = Extract<HastNode, { type: 'element' }>;

function mergeClassNames(existing: unknown, added: string): string[] {
  const list = Array.isArray(existing)
    ? existing.map(String)
    : typeof existing === 'string'
      ? existing.split(/\s+/u).filter(Boolean)
      : [];
  return list.includes(added) ? list : [...list, added];
}

function isWhitespaceText(node: HastNode): boolean {
  return node.type === 'text' && (node.value ?? '').trim() === '';
}

function isImageOnlyParagraph(node: HastNode): node is ElementNode {
  if (node.type !== 'element' || node.tagName !== 'p') return false;
  const meaningful = (node.children ?? []).filter((child) => !isWhitespaceText(child));
  if (meaningful.length !== 1) return false;
  const sole = meaningful[0];
  return sole.type === 'element' && sole.tagName === 'img';
}

function findPrevElementSibling(
  paragraph: HastNode,
  context: HastVisitorContext,
): ElementNode | undefined {
  const parent = context.parent(paragraph);
  const index = context.indexOf(paragraph);
  if (!parent || index === undefined || index <= 0) return undefined;
  const siblings = parent.children ?? [];
  for (let i = index - 1; i >= 0; i -= 1) {
    const sibling = siblings[i];
    if (isWhitespaceText(sibling)) continue;
    return sibling.type === 'element' ? sibling : undefined;
  }
  return undefined;
}

function stripCaptionMarkers(node: HastNode, context: HastVisitorContext): boolean {
  if (node.type !== 'element') return false;
  const children = node.children ?? [];
  if (children.length === 0) return false;

  const first = children[0];
  const last = children[children.length - 1];
  if (first.type !== 'text' || last.type !== 'text') return false;

  if (first === last) {
    const stripped = stripCaptionSuffix(stripCaptionPrefix(first.value ?? ''));
    if (!stripped.trim()) return false;
    context.replaceNode(first, { type: 'text', value: stripped });
    return true;
  }

  const nextFirst = stripCaptionPrefix(first.value ?? '');
  const nextLast = stripCaptionSuffix(last.value ?? '');
  if (nextFirst === first.value && nextLast === last.value) return false;
  const middleHasContent = children.slice(1, -1).some((child) => {
    if (child.type === 'text') return (child.value ?? '').trim().length > 0;
    return context.textContent(child).trim().length > 0 || child.type === 'element';
  });
  if (!nextFirst.trim() && !nextLast.trim() && !middleHasContent) return false;

  context.replaceNode(first, nextFirst ? [{ type: 'text', value: nextFirst }] : []);
  context.replaceNode(last, nextLast ? [{ type: 'text', value: nextLast }] : []);
  return true;
}

const editorialBlocks: HastPluginDefinition = {
  name: 'serina-editorial-blocks',
  element: {
    filter: ['p'],
    visit(node, context) {
      const children = node.children ?? [];
      const firstMeaningful = children.find((child) => !isWhitespaceText(child));
      if (
        firstMeaningful?.type === 'element' &&
        firstMeaningful.tagName === 'strong' &&
        context.textContent(firstMeaningful).trimStart().startsWith('——')
      ) {
        context.setProperty(
          node,
          'className',
          mergeClassNames(node.properties?.className, 'interview-q'),
        );
        return;
      }

      if (!isCaptionText(context.textContent(node))) return;
      if (!stripCaptionMarkers(node, context)) return;

      context.setProperty(
        node,
        'className',
        mergeClassNames(node.properties?.className, 'img-caption'),
      );
      const prev = findPrevElementSibling(node, context);
      if (prev && isImageOnlyParagraph(prev)) {
        context.setProperty(
          prev,
          'className',
          mergeClassNames(prev.properties?.className, 'caption-media'),
        );
      }
    },
  },
};

const translatorNotes: HastPluginDefinition = {
  name: 'serina-translator-notes',
  text(node, context) {
    if (isInsideCode(node, context)) return;

    const segments = splitTranslatorNotes(node.value ?? '');
    if (!segments.some((segment) => segment.type === 'note')) return;

    const replacement = segments.map((segment) =>
      segment.type === 'text'
        ? { type: 'text', value: segment.value }
        : {
            type: 'element',
            tagName: 'small',
            properties: { className: ['translator-note'] },
            children: [{ type: 'text', value: segment.value }],
          },
    ) as HastNode[];
    context.replaceNode(node, replacement);
  },
};

/** 访谈排版、图注与行内小字译注增强插件 */
const markdownEditorial: HastPluginList = [editorialBlocks, translatorNotes];

export default markdownEditorial;
