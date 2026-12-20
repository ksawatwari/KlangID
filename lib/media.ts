import type { StaticImageData } from 'next/image';

import valorantImg from '@/src/assets/images/game_valorant_showcase_1797410344748.jpg';
import genshinImg from '@/src/assets/images/game_genshin_showcase_1797410343720.jpg';
import rovImg from '@/src/assets/images/game_rov_showcase_1797410343920.jpg';
import hsrImg from '@/src/assets/images/game_hsr_showcase_1797410344523.jpg';

export type CuratedAssetKey =
  | 'valorant_showcase'
  | 'genshin_showcase'
  | 'rov_showcase'
  | 'hsr_showcase';

export const CURATED_ASSETS: Record<CuratedAssetKey, StaticImageData> = {
  valorant_showcase: valorantImg,
  genshin_showcase: genshinImg,
  rov_showcase: rovImg,
  hsr_showcase: hsrImg,
};

export const LISTING_IMAGE_PRESETS: Array<{
  key: CuratedAssetKey;
  label: string;
  gameHint: string;
}> = [
  {
    key: 'valorant_showcase',
    label: 'ภาพตัวอย่างแนว FPS / สกินปืน',
    gameHint: 'Valorant',
  },
  {
    key: 'genshin_showcase',
    label: 'ภาพตัวอย่างแนว Fantasy RPG',
    gameHint: 'Genshin Impact',
  },
  {
    key: 'rov_showcase',
    label: 'ภาพตัวอย่างแนว MOBA / แรงก์',
    gameHint: 'RoV (Arena of Valor)',
  },
  {
    key: 'hsr_showcase',
    label: 'ภาพตัวอย่างแนว Sci-Fi / Turn-Based',
    gameHint: 'Honkai: Star Rail',
  },
];

export function resolveListingImage(imageRef?: string): StaticImageData | string | null {
  if (!imageRef) return null;
  if (imageRef in CURATED_ASSETS) {
    return CURATED_ASSETS[imageRef as CuratedAssetKey];
  }
  if (
    imageRef.startsWith('data:image/') ||
    imageRef.startsWith('http://') ||
    imageRef.startsWith('https://') ||
    imageRef.startsWith('/')
  ) {
    return imageRef;
  }
  return null;
}

export function getDefaultAssetKeyForGame(gameTitle: string): CuratedAssetKey {
  const normalized = gameTitle.toLowerCase();
  if (normalized.includes('valorant')) return 'valorant_showcase';
  if (normalized.includes('genshin')) return 'genshin_showcase';
  if (normalized.includes('rov')) return 'rov_showcase';
  if (normalized.includes('star rail') || normalized.includes('honkai')) return 'hsr_showcase';
  return 'valorant_showcase';
}
