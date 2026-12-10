import axios from 'axios';
import type {Post} from './providers/types';

/**
 * Mood Reel data. Each mood is a TMDB discover query. Posts use the same
 * `tmdb:<type>:<id>:<year>` link as the Home rows, so tapping one opens it on
 * the selected server exactly like any other Home poster.
 */

const TMDB_API = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p';

export type MoodId = 'chill' | 'thrill' | 'laugh' | 'cry' | 'mind' | 'family';

export interface Mood {
  id: MoodId;
  label: string;
  /** One short line shown under "Tonight's Pick". */
  hint: string;
  /** TMDB genre ids; "|" means any of them. */
  genres: string;
  minRating: number;
  /** Server mode: catalog row titles that match this mood. */
  keywords: string[];
}

export const MOODS: Mood[] = [
  {id: 'chill', label: 'Chill', hint: 'Easy and warm, nothing heavy', genres: '35|10749|10402', minRating: 6.5, keywords: ['comedy', 'romance', 'romantic', 'family', 'music', 'feel']},
  {id: 'thrill', label: 'Thrill', hint: 'Keeps you on the edge', genres: '53|28|80', minRating: 6.5, keywords: ['thriller', 'action', 'crime', 'horror', 'suspense', 'mystery']},
  {id: 'laugh', label: 'Laugh', hint: 'Guaranteed good mood', genres: '35', minRating: 6.5, keywords: ['comedy', 'funny', 'laugh']},
  {id: 'cry', label: 'Cry', hint: 'Bring tissues', genres: '18', minRating: 7.3, keywords: ['drama', 'emotional', 'romance']},
  {id: 'mind', label: 'Mind-bend', hint: 'You will think about it for days', genres: '878|9648', minRating: 6.8, keywords: ['sci', 'mystery', 'fantasy', 'mind', 'psycholog']},
  {id: 'family', label: 'Family', hint: 'Fine for everyone on the sofa', genres: '10751|16', minRating: 6.5, keywords: ['family', 'kids', 'animation', 'animated', 'cartoon']},
];

export const getMood = (id: MoodId): Mood =>
  MOODS.find(mood => mood.id === id) ?? MOODS[0];

/** A sensible first mood for the time of day. */
export const defaultMoodForNow = (date = new Date()): MoodId => {
  const hour = date.getHours();
  if (hour >= 22 || hour < 5) {
    return 'thrill';
  }
  if (hour >= 17) {
    return 'laugh';
  }
  return 'chill';
};

export const fetchMoodPosts = async (
  apiKey: string,
  mood: Mood,
  signal?: AbortSignal,
): Promise<Post[]> => {
  const {data} = await axios.get(`${TMDB_API}/discover/movie`, {
    params: {
      api_key: apiKey,
      language: 'en-US',
      sort_by: 'popularity.desc',
      with_genres: mood.genres,
      'vote_count.gte': 300,
      'vote_average.gte': mood.minRating,
      include_adult: false,
      page: 1,
    },
    timeout: 15000,
    signal,
  });
  const seen = new Set<string>();
  const posts: Post[] = [];
  for (const item of data?.results ?? []) {
    if (!item?.id || !item.title || !item.poster_path) {
      continue;
    }
    const year = String(item.release_date || '').slice(0, 4);
    const link = `tmdb:movie:${item.id}:${year}`;
    if (seen.has(link)) {
      continue;
    }
    seen.add(link);
    posts.push({
      title: item.title,
      link,
      image: `${IMG}/w342${item.poster_path}`,
    });
  }
  return posts;
};

export interface CatalogRow {
  title: string;
  Posts?: Post[];
}

const hashString = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

/**
 * Server mode (no TMDB key): build a mood's posts from the provider's own
 * catalog rows. Rows whose title matches the mood come first; if there are too
 * few, every row is used. The order is shuffled per mood so each mood differs.
 */
export const poolFromRows = (rows: CatalogRow[], mood: Mood): Post[] => {
  const seen = new Set<string>();
  const collect = (list: CatalogRow[]) => {
    const out: Post[] = [];
    for (const row of list) {
      for (const post of row.Posts ?? []) {
        if (!post?.link || !post.title || seen.has(post.link)) {
          continue;
        }
        seen.add(post.link);
        out.push(post);
      }
    }
    return out;
  };
  const matched = collect(
    rows.filter(row =>
      mood.keywords.some(word => row.title.toLowerCase().includes(word)),
    ),
  );
  const pool = matched.length >= 6 ? matched : [...matched, ...collect(rows)];
  let seed = hashString(mood.id);
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, 24);
};
