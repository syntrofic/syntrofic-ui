// Theme order, product names, reward totals and accent families from the public Astryx homepage.
import type {DefinedTheme} from '@syntrofic/core/theme';
import {astryxTheme} from '../theme';

type HeroProduct = {name: string; description?: string; image?: string};
type HeroTheme = {
  label: string;
  theme: DefinedTheme;
  dark?: boolean;
  accent: [string, string, string];
  main: HeroProduct;
  feature: HeroProduct;
  mini: HeroProduct;
  member: string;
  points: number;
  total: number;
};

const publishedTheme = (name: string): DefinedTheme => ({name, __built: true, tokens: {}});

export const HOME_THEME_INTERVAL = 4500;
export const HOME_THEMES: readonly HeroTheme[] = [
  {
    label: 'Astryx', theme: astryxTheme, accent: ['yellow', 'yellow', 'pink'],
    main: {name: 'Minimalist watch', description: 'Clean design, everyday durability.', image: '/website/hero/optimized/neutral-watch.jpg'},
    feature: {name: 'Wireless headphones', image: '/website/hero/optimized/neutral-headphones.jpg'},
    mini: {name: 'Canvas backpack', description: 'Water-resistant.', image: '/website/hero/optimized/neutral-backpack.jpg'},
    member: 'Ami Pena', points: 7, total: 8,
  },
  {
    label: 'Matcha', theme: publishedTheme('matcha'), accent: ['green', 'cyan', 'yellow'],
    main: {name: 'Matcha', description: 'Stone-ground ceremonial matcha over cold milk.', image: '/website/hero/matcha-watch.webp'},
    feature: {name: 'Strawberry matcha', image: '/website/hero/matcha-headphones.webp'},
    mini: {name: 'Ube matcha', description: 'Ube and cream matcha.', image: '/website/hero/matcha-tumbler.webp'},
    member: 'Lottie Wang', points: 7, total: 8,
  },
  {
    label: 'Butter', theme: publishedTheme('butter'), accent: ['yellow', 'yellow', 'orange'],
    main: {name: 'Butter croissant', description: 'Flaky, laminated layers baked golden each morning.', image: '/website/hero/butter-watch.webp'},
    feature: {name: 'Belgian waffle', image: '/website/hero/butter-backpack.webp'},
    mini: {name: 'Pancakes', description: 'Stacked tall with melting butter.', image: '/website/hero/butter-headphones.webp'},
    member: 'Noa Bright', points: 5, total: 9,
  },
  {
    label: 'Gothic', theme: publishedTheme('gothic'), dark: true, accent: ['purple', 'blue', 'teal'],
    main: {name: 'Sea holly', description: 'A single preserved thistle stem with a steely bloom.', image: '/website/hero/gothic-watch.webp'},
    feature: {name: 'Garden rose', image: '/website/hero/gothic-headphones.webp'},
    mini: {name: 'Ranunculus', description: 'Layered petals in a soft mauve.', image: '/website/hero/gothic-backpack.webp'},
    member: 'Mara Vale', points: 7, total: 8,
  },
  {
    label: 'Y2K', theme: publishedTheme('y2k'), accent: ['pink', 'purple', 'blue'],
    main: {name: 'Phone', description: 'Iridescent clamshell with a rainbow screen.', image: '/website/hero/y2k-watch.webp'},
    feature: {name: 'Glow star set', image: '/website/hero/y2k-headphones.webp'},
    mini: {name: 'Butterfly', description: 'Sparkly stick-on in pastel chrome.', image: '/website/hero/y2k-backpack.webp'},
    member: 'Bella Cruz', points: 6, total: 8,
  },
];
