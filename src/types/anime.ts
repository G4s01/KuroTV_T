export interface AnimeItem {
  id: string;
  title: string;
  japaneseTitle?: string;
  thumbnail: string;
  banner?: string;
  synopsis?: string;
  type?: 'TV' | 'Movie' | 'OVA' | 'ONA' | 'Special';
  releaseYear?: number;
  status?: 'Ongoing' | 'Completed' | 'Upcoming';
  score?: number;
  totalEpisodes?: number;
  genres: string[];
  link: string;
}

export interface Episode {
  id: string;
  number: number;
  title?: string;
  thumbnail?: string;
  videoUrl?: string;
  servers?: VideoServer[];
}

export interface VideoServer {
  id: string;
  name: string;
  url: string;
  quality?: string;
}

export interface AnimeDetail extends AnimeItem {
  episodes: Episode[];
  rating?: string;
  duration?: string;
  studio?: string;
  related?: AnimeItem[];
}

export interface SearchFilter {
  query?: string;
  genre?: string;
  year?: number;
  status?: string;
  type?: string;
  page?: number;
}

