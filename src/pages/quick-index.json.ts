import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import {
  formatShuoshuoTime,
  serializeShuoshuo,
  shuoshuoDayKey,
  sortShuoshuo,
  stripShuoshuoTags,
} from '../lib/shuoshuo';
import { formatDate } from '../lib/utils';

export const GET: APIRoute = async () => {
  const posts = (await getCollection('posts'))
    .sort(
      (a, b) =>
        Number(b.data.pinned) - Number(a.data.pinned) ||
        b.data.date.valueOf() - a.data.date.valueOf(),
    )
    .map((post) => ({
      title: post.data.title,
      url: `/posts/${post.id}/`,
      category: post.data.categories[0] ?? '',
      date: formatDate(post.data.date),
      tags: post.data.tags,
      excerpt: post.data.description ?? '',
    }));

  const shuoshuo = sortShuoshuo((await getCollection('shuoshuo')).map(serializeShuoshuo))
    .slice(0, 20)
    .map((item) => ({
      title: item.title,
      body: stripShuoshuoTags(item.content),
      date: `${shuoshuoDayKey(item.published_at)} ${formatShuoshuoTime(item.published_at)}`,
      url: '/shuoshuo/',
    }));

  return new Response(JSON.stringify({ posts, shuoshuo }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
