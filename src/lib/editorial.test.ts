import { markdownToHtml } from 'satteri';
import { describe, expect, it } from 'vitest';
import { isCaptionText, splitTranslatorNotes } from './editorial';
import markdownEditorial from './markdown-editorial';

describe('splitTranslatorNotes', () => {
  it('wraps inline translator notes and preserves nested parentheses', () => {
    expect(splitTranslatorNotes('ゆい㌧（译注：渡部优衣（大阪出身））在场')).toEqual([
      { type: 'text', value: 'ゆい㌧' },
      { type: 'note', value: '（译注：渡部优衣（大阪出身））' },
      { type: 'text', value: '在场' },
    ]);
  });

  it('keeps ordinary parentheses, unclosed prefixes, and empty notes as literal text', () => {
    expect(splitTranslatorNotes('好开心（笑）与（译注：）以及（译注：未闭合')).toEqual([
      { type: 'text', value: '好开心（笑）与（译注：）以及（译注：未闭合' },
    ]);
  });
});

describe('isCaptionText', () => {
  it('detects non-empty image caption paragraphs', () => {
    expect(isCaptionText('（图注：横山奈绪）')).toBe(true);
    expect(isCaptionText('（图注：）')).toBe(false);
    expect(isCaptionText('正文（图注：非整段）')).toBe(false);
  });
});

describe('markdownEditorial satteri integration', () => {
  it('renders translator notes, image captions, and interview questions cleanly', async () => {
    const md = [
      '**—— 最近状态如何？**',
      '',
      '**渡部さん：** 很开心（笑），和ゆい㌧（译注：渡部优衣）一起去了`（译注：代码内不转换）`。',
      '',
      '![示例图](example.webp)',
      '',
      '（图注：渡部优衣（译注：摄于采访现场））',
    ].join('\n');

    const { html } = await markdownToHtml(md, { hastPlugins: [markdownEditorial] });
    expect(html).toContain('<p class="interview-q"><strong>—— 最近状态如何？</strong></p>');
    expect(html).toContain('<small class="translator-note">（译注：渡部优衣）</small>');
    expect(html).toContain('<code>（译注：代码内不转换）</code>');
    expect(html).toContain('<p class="caption-media"><img');
    expect(html).toContain(
      '<p class="img-caption">渡部优衣<small class="translator-note">（译注：摄于采访现场）</small></p>',
    );
  });

  it('handles multi-child captions with inline links or emphasis', async () => {
    const md = [
      '![示例图](example.webp)',
      '',
      '（图注：点击[链接](https://example.com)查看）',
    ].join('\n');
    const { html } = await markdownToHtml(md, { hastPlugins: [markdownEditorial] });
    expect(html).toContain('<p class="caption-media"><img');
    expect(html).toContain(
      '<p class="img-caption">点击<a href="https://example.com">链接</a>查看</p>',
    );
  });
});
