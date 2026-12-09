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
}

export const MOODS: Mood[] = [
  {id: 'chill', label: 'Chill', hint: 'Easy and warm, nothing heavy', genres: '35|10749|10402', minRating: 6.5},
  {id: 'thrill', label: 'Thrill', hint: 'Keeps you on the edge', genres: '53|28|80', minRating: 6.5},
  {id: 'laugh', label: 'Laugh', hint: 'Guaranteed good mood', genres: '35', minRating: 6.5},
  {id: 'cry', label: 'Cry', hint: 'Bring tissues', genres: '18', minRating: 7.3},
  {id: 'mind', label: 'Mind-bend', hint: 'You will think about it for days', genres: '878|9648', minRating: 6.8},
  {id: 'family', label: 'Family', hint: 'Fine for everyone on the sofa', genres: '10751|16', minRating: 6.5},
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
