import type { HastNode, HastVisitorContext } from 'satteri';

/** Check whether a HAST node sits inside `<code>` or `<pre>` so inline transforms skip code. */
export function isInsideCode(node: HastNode, context: HastVisitorContext): boolean {
  let parent: HastNode | undefined = context.parent(node);
  while (parent) {
    if (parent.type === 'element' && (parent.tagName === 'code' || parent.tagName === 'pre')) {
      return true;
    }
    parent = context.parent(parent);
  }
  return false;
}
