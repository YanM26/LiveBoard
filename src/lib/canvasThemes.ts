import type { MindMapTheme } from '../types/mindmap';

export interface CanvasThemePreset {
  id: MindMapTheme;
  label: string;
  shortLabel: string;
  mode: 'light' | 'dark';
  bgColor: string;
  bgImage?: string;
  dotColor: string;
  previewBorder: string;
  islandClass: string;
  popoverClass: string;
  hoverClass: string;
  subSurfaceClass: string;
  mutedTextClass: string;
  borderClass: string;
  dividerClass: string;
  activeClass: string;
  activeSurfaceClass: string;
  ringOffsetClass: string;
  inputClass: string;
  cardSurfaceClass: string;
  cardHeaderClass: string;
  minimapMask: string;
}

export const CANVAS_THEME_PRESETS: CanvasThemePreset[] = [
  {
    id: 'paper',
    label: 'Flexge Crisp',
    shortLabel: 'Crisp',
    mode: 'light',
    bgColor: '#FEFEFE',
    dotColor: '#E2E8F0',
    previewBorder: '#CBD5E1',
    islandClass:
      'bg-[#FEFEFE]/95 text-[#00305B] border-[#E2E8F0] shadow-[0_10px_30px_rgba(0,48,91,0.07)]',
    popoverClass:
      'bg-[#FEFEFE]/98 text-[#00305B] border-[#E2E8F0] shadow-[0_18px_42px_rgba(0,48,91,0.12)]',
    hoverClass: 'hover:bg-[#F1F5F9] hover:text-[#00305B]',
    subSurfaceClass: 'bg-[#F1F5F9]/85 border-[#E2E8F0] text-[#1E293B]',
    mutedTextClass: 'text-[#64748B]',
    borderClass: 'border-[#E2E8F0]',
    dividerClass: 'bg-[#E2E8F0]',
    activeClass: 'bg-[#14B8A6]/14 text-[#0F766E]',
    activeSurfaceClass: 'bg-[#FEFEFE] text-[#00305B] shadow-xs',
    ringOffsetClass: 'ring-offset-[#FEFEFE]',
    inputClass:
      'border-[#E2E8F0] bg-[#F1F5F9] text-[#00305B] placeholder:text-[#94A3B8] focus:border-[#14B8A6]',
    cardSurfaceClass:
      'border-[#E2E8F0] bg-[#FEFEFE] text-[#1E293B] shadow-[0_10px_26px_rgba(0,48,91,0.07)]',
    cardHeaderClass: 'border-[#E2E8F0] bg-[#F1F5F9]/90 text-[#00305B]',
    minimapMask: 'rgba(241, 245, 249, 0.72)',
  },
  {
    id: 'sand',
    label: 'Warm Amber',
    shortLabel: 'Warm',
    mode: 'light',
    bgColor: '#FFFDF7',
    dotColor: '#FDE68A',
    previewBorder: '#FCD34D',
    islandClass:
      'bg-[#FFFDF7]/95 text-[#334155] border-[#FDE68A] shadow-[0_10px_30px_rgba(120,53,15,0.06)]',
    popoverClass:
      'bg-[#FFFDF7]/98 text-[#334155] border-[#FDE68A] shadow-[0_18px_42px_rgba(120,53,15,0.11)]',
    hoverClass: 'hover:bg-[#FEF3C7]/60 hover:text-[#00305B]',
    subSurfaceClass: 'bg-[#FEF9E7] border-[#FDE68A]/80 text-[#334155]',
    mutedTextClass: 'text-[#64748B]',
    borderClass: 'border-[#FDE68A]/90',
    dividerClass: 'bg-[#FDE68A]',
    activeClass: 'bg-[#F59E0B]/16 text-[#B45309]',
    activeSurfaceClass: 'bg-[#FFFDF7] text-[#B45309] shadow-xs',
    ringOffsetClass: 'ring-offset-[#FFFDF7]',
    inputClass:
      'border-[#FDE68A] bg-[#FEF9E7] text-[#1E293B] placeholder:text-[#94A3B8] focus:border-[#D97706]',
    cardSurfaceClass:
      'border-[#FDE68A]/85 bg-[#FEFEFE] text-[#1E293B] shadow-[0_10px_26px_rgba(120,53,15,0.07)]',
    cardHeaderClass: 'border-[#FDE68A]/80 bg-[#FEF9E7] text-[#00305B]',
    minimapMask: 'rgba(255, 253, 247, 0.72)',
  },
  {
    id: 'ice',
    label: 'Flexge Sky',
    shortLabel: 'Sky',
    mode: 'light',
    bgColor: '#F4F9FF',
    bgImage:
      'radial-gradient(circle at 50% 0%, rgba(181, 220, 255, 0.35), transparent 62%)',
    dotColor: '#D2EAFF',
    previewBorder: '#79AEDE',
    islandClass:
      'bg-[#FEFEFE]/94 text-[#00305B] border-[#D2EAFF] shadow-[0_10px_30px_rgba(0,48,91,0.07)]',
    popoverClass:
      'bg-[#FEFEFE]/98 text-[#00305B] border-[#B5DCFF] shadow-[0_18px_42px_rgba(0,48,91,0.12)]',
    hoverClass: 'hover:bg-[#D2EAFF]/55 hover:text-[#00305B]',
    subSurfaceClass: 'bg-[#EEF6FF] border-[#D2EAFF] text-[#00305B]',
    mutedTextClass: 'text-[#475569]',
    borderClass: 'border-[#D2EAFF]',
    dividerClass: 'bg-[#B5DCFF]',
    activeClass: 'bg-[#753FE5]/14 text-[#5425B0]',
    activeSurfaceClass: 'bg-[#FEFEFE] text-[#00305B] shadow-xs',
    ringOffsetClass: 'ring-offset-[#FEFEFE]',
    inputClass:
      'border-[#B5DCFF] bg-[#EEF6FF] text-[#00305B] placeholder:text-[#64748B] focus:border-[#753FE5]',
    cardSurfaceClass:
      'border-[#D2EAFF] bg-[#FEFEFE] text-[#1E293B] shadow-[0_10px_26px_rgba(0,48,91,0.08)]',
    cardHeaderClass: 'border-[#D2EAFF] bg-[#EEF6FF] text-[#00305B]',
    minimapMask: 'rgba(244, 249, 255, 0.72)',
  },
  {
    id: 'slate',
    label: 'Flexge Navy',
    shortLabel: 'Navy',
    mode: 'dark',
    bgColor: '#001D37',
    dotColor: '#164B7B',
    previewBorder: '#285D8D',
    islandClass: 'bg-[#00305B]/90 text-[#FEFEFE] border-[#497EAE]/28 shadow-xl',
    popoverClass: 'bg-[#002649]/96 text-[#FEFEFE] border-[#497EAE]/30 shadow-2xl',
    hoverClass: 'hover:bg-white/10 hover:text-white',
    subSurfaceClass: 'bg-[#001529]/80 border-[#497EAE]/24 text-[#FEFEFE]',
    mutedTextClass: 'text-[#94A3B8]',
    borderClass: 'border-[#497EAE]/25',
    dividerClass: 'bg-[#497EAE]/25',
    activeClass: 'bg-[#14B8A6]/22 text-[#5EEAD4]',
    activeSurfaceClass: 'bg-[#164B7B] text-[#5EEAD4] shadow-xs',
    ringOffsetClass: 'ring-offset-[#001D37]',
    inputClass:
      'border-[#497EAE]/30 bg-[#001529]/85 text-[#FEFEFE] placeholder:text-[#94A3B8] focus:border-[#14B8A6]',
    cardSurfaceClass:
      'border-[#497EAE]/28 bg-[#082442]/95 text-[#FEFEFE] shadow-[0_14px_34px_rgba(0,15,32,0.52)]',
    cardHeaderClass: 'border-[#497EAE]/22 bg-[#001930]/75 text-[#D2EAFF]',
    minimapMask: 'rgba(0, 29, 55, 0.68)',
  },
  {
    id: 'midnight',
    label: 'Violet Night',
    shortLabel: 'Violet',
    mode: 'dark',
    bgColor: '#130D2E',
    bgImage:
      'radial-gradient(circle at 50% 10%, rgba(117, 63, 229, 0.22), transparent 60%)',
    dotColor: '#462192',
    previewBorder: '#753FE5',
    islandClass: 'bg-[#1C1242]/90 text-[#FEFEFE] border-[#A28EF7]/24 shadow-xl',
    popoverClass: 'bg-[#1C1242]/96 text-[#FEFEFE] border-[#A28EF7]/28 shadow-2xl',
    hoverClass: 'hover:bg-[#753FE5]/20 hover:text-white',
    subSurfaceClass: 'bg-[#110B29]/85 border-[#A28EF7]/20 text-[#FEFEFE]',
    mutedTextClass: 'text-[#BFB7FD]/75',
    borderClass: 'border-[#A28EF7]/22',
    dividerClass: 'bg-[#A28EF7]/22',
    activeClass: 'bg-[#753FE5]/28 text-[#DAD7FE]',
    activeSurfaceClass: 'bg-[#462192] text-[#DAD7FE] shadow-xs',
    ringOffsetClass: 'ring-offset-[#130D2E]',
    inputClass:
      'border-[#A28EF7]/26 bg-[#110B29]/85 text-[#FEFEFE] placeholder:text-[#94A3B8] focus:border-[#A28EF7]',
    cardSurfaceClass:
      'border-[#A28EF7]/24 bg-[#1B123F]/95 text-[#FEFEFE] shadow-[0_14px_34px_rgba(12,6,36,0.58)]',
    cardHeaderClass: 'border-[#A28EF7]/20 bg-[#120B2B]/80 text-[#DAD7FE]',
    minimapMask: 'rgba(19, 13, 46, 0.68)',
  },
  {
    id: 'charcoal',
    label: 'Slate Dark',
    shortLabel: 'Slate',
    mode: 'dark',
    bgColor: '#1E293B',
    dotColor: '#334155',
    previewBorder: '#475569',
    islandClass: 'bg-[#1E293B]/92 text-[#FEFEFE] border-white/12 shadow-xl',
    popoverClass: 'bg-[#1E293B]/98 text-[#FEFEFE] border-white/15 shadow-2xl',
    hoverClass: 'hover:bg-white/10 hover:text-white',
    subSurfaceClass: 'bg-[#0F172A]/80 border-white/10 text-[#FEFEFE]',
    mutedTextClass: 'text-[#94A3B8]',
    borderClass: 'border-white/12',
    dividerClass: 'bg-white/12',
    activeClass: 'bg-[#14B8A6]/22 text-[#5EEAD4]',
    activeSurfaceClass: 'bg-[#334155] text-[#5EEAD4] shadow-xs',
    ringOffsetClass: 'ring-offset-[#1E293B]',
    inputClass:
      'border-white/12 bg-[#0F172A]/85 text-[#FEFEFE] placeholder:text-[#94A3B8] focus:border-[#14B8A6]',
    cardSurfaceClass:
      'border-white/14 bg-[#243247]/95 text-[#FEFEFE] shadow-[0_14px_34px_rgba(0,0,0,0.46)]',
    cardHeaderClass: 'border-white/10 bg-[#162030]/75 text-[#E2E8F0]',
    minimapMask: 'rgba(30, 41, 59, 0.68)',
  },
];

export function getCanvasThemePreset(theme?: MindMapTheme | string): CanvasThemePreset {
  return (
    CANVAS_THEME_PRESETS.find((p) => p.id === theme) || CANVAS_THEME_PRESETS[3]
  );
}
