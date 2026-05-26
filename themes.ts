
export interface ThemePalette {
  id: string;
  name: string;
  nameEn: string;
  bg: string;
  accent: string;
  accentText: string;
  secondary: string;
  secondaryText: string;
  text: string;
  cardBg: string;
  border: string;
  shadow: string;
  isDark?: boolean;
}

export const NEO_BRUTALIST_THEMES: ThemePalette[] = [
  {
    id: 'retro-cream',
    name: 'Klasik Retro',
    nameEn: 'Classic Retro',
    bg: '#fdf6e3',
    accent: '#6366f1',
    accentText: '#ffffff',
    secondary: '#fbbf24',
    secondaryText: '#1a1a1a',
    text: '#1a1a1a',
    cardBg: '#ffffff',
    border: '#1a1a1a',
    shadow: '#1a1a1a',
    isDark: false
  },
  {
    id: 'neon-night',
    name: 'Malam Neon',
    nameEn: 'Neon Night',
    bg: '#0f172a',
    accent: '#f472b6',
    accentText: '#000000',
    secondary: '#22d3ee',
    secondaryText: '#000000',
    text: '#f8fafc',
    cardBg: '#1e293b',
    border: '#f8fafc',
    shadow: '#f472b6',
    isDark: true
  },
  {
    id: 'bauhaus',
    name: 'Bauhaus',
    nameEn: 'Bauhaus',
    bg: '#ffffff',
    accent: '#ef4444',
    accentText: '#ffffff',
    secondary: '#3b82f6',
    secondaryText: '#ffffff',
    text: '#1a1a1a',
    cardBg: '#ffffff',
    border: '#1a1a1a',
    shadow: '#fbbf24',
    isDark: false
  },
  {
    id: 'mint-forest',
    name: 'Hutan Mint',
    nameEn: 'Mint Forest',
    bg: '#f0fdf4',
    accent: '#10b981',
    accentText: '#ffffff',
    secondary: '#facc15',
    secondaryText: '#1a1a1a',
    text: '#064e3b',
    cardBg: '#ffffff',
    border: '#064e3b',
    shadow: '#10b981',
    isDark: false
  },
  {
    id: 'sunset-vibe',
    name: 'Senja',
    nameEn: 'Sunset Vibe',
    bg: '#fff7ed',
    accent: '#f97316',
    accentText: '#ffffff',
    secondary: '#6366f1',
    secondaryText: '#ffffff',
    text: '#431407',
    cardBg: '#ffffff',
    border: '#431407',
    shadow: '#f97316',
    isDark: false
  },
  {
    id: 'lavender-dream',
    name: 'Mimpi Lavender',
    nameEn: 'Lavender Dream',
    bg: '#faf5ff',
    accent: '#a855f7',
    accentText: '#ffffff',
    secondary: '#10b981',
    secondaryText: '#ffffff',
    text: '#3b0764',
    cardBg: '#ffffff',
    border: '#3b0764',
    shadow: '#a855f7',
    isDark: false
  },
  {
    id: 'brutal-orange',
    name: 'Oranye Brutal',
    nameEn: 'Brutal Orange',
    bg: '#f4f4f5',
    accent: '#ea580c',
    accentText: '#ffffff',
    secondary: '#3b82f6',
    secondaryText: '#ffffff',
    text: '#09090b',
    cardBg: '#ffffff',
    border: '#09090b',
    shadow: '#ea580c',
    isDark: false
  },
  {
    id: 'midnight-gold',
    name: 'Emas Tengah Malam',
    nameEn: 'Midnight Gold',
    bg: '#020617',
    accent: '#eab308',
    accentText: '#000000',
    secondary: '#f43f5e',
    secondaryText: '#ffffff',
    text: '#f8fafc',
    cardBg: '#0f172a',
    border: '#f8fafc',
    shadow: '#eab308',
    isDark: true
  },
  {
    id: 'strawberry-milk',
    name: 'Susu Stroberi',
    nameEn: 'Strawberry Milk',
    bg: '#fff1f2',
    accent: '#fb7185',
    accentText: '#ffffff',
    secondary: '#ffffff',
    secondaryText: '#fb7185',
    text: '#881337',
    cardBg: '#ffffff',
    border: '#fb7185',
    shadow: '#fda4af',
    isDark: false
  },
  {
    id: 'sweet-candy',
    name: 'Permen Manis',
    nameEn: 'Sweet Candy',
    bg: '#fdf4ff',
    accent: '#d946ef',
    accentText: '#ffffff',
    secondary: '#7dd3fc',
    secondaryText: '#0c4a6e',
    text: '#701a75',
    cardBg: '#ffffff',
    border: '#d946ef',
    shadow: '#f0abfc',
    isDark: false
  },
  {
    id: 'aura-glass',
    name: 'Aura Minimalis',
    nameEn: 'Aura Minimalist',
    bg: '#f8fafc',
    accent: '#3b82f6',
    accentText: '#ffffff',
    secondary: '#818cf8',
    secondaryText: '#ffffff',
    text: '#0f172a',
    cardBg: '#ffffff',
    border: '#cbd5e1',
    shadow: '#cbd5e1',
    isDark: false
  },
  {
    id: 'tokyo-night',
    name: 'Malam Tokyo',
    nameEn: 'Tokyo Night',
    bg: '#1a1b26',
    accent: '#7aa2f7',
    accentText: '#15161e',
    secondary: '#bb9af7',
    secondaryText: '#15161e',
    text: '#a9b1d6',
    cardBg: '#24283b',
    border: '#414868',
    shadow: '#15161e',
    isDark: true
  }
];
