export type CartoonTree = {
  id: string
  name: string
  tip: string
  leafType: 'broad' | 'needle' | 'either'
  /** SVG palette */
  canopy: string
  trunk: string
  accent: string
  shape: 'round' | 'oval' | 'cone' | 'fan' | 'column'
}

export const cartoonTrees: CartoonTree[] = [
  {
    id: 'ginkgo',
    name: '银杏',
    tip: '扇形叶、秋季金黄，是「活化石」阔叶树。',
    leafType: 'broad',
    canopy: '#c4a035',
    trunk: '#6b5344',
    accent: '#e8d48b',
    shape: 'fan',
  },
  {
    id: 'plane',
    name: '梧桐',
    tip: '斑驳树皮、掌状裂叶，城市行道常见。',
    leafType: 'broad',
    canopy: '#5a8f4a',
    trunk: '#9aa89a',
    accent: '#7a9a6a',
    shape: 'round',
  },
  {
    id: 'camphor',
    name: '香樟',
    tip: '常绿阔叶，树冠浑圆，叶有清香。',
    leafType: 'broad',
    canopy: '#2f6b45',
    trunk: '#5c4033',
    accent: '#4a8a5e',
    shape: 'oval',
  },
  {
    id: 'pine',
    name: '松树',
    tip: '针叶成束，树皮深裂，喜光耐旱。',
    leafType: 'needle',
    canopy: '#3d6b4f',
    trunk: '#4a3728',
    accent: '#2a4a38',
    shape: 'cone',
  },
  {
    id: 'fir',
    name: '杉树',
    tip: '塔形树冠，针叶扁平，常见于山地造林。',
    leafType: 'needle',
    canopy: '#2d5a40',
    trunk: '#3e2e22',
    accent: '#1e4030',
    shape: 'cone',
  },
  {
    id: 'cypress',
    name: '柏树',
    tip: '鳞叶或刺叶，树形挺拔，多作绿篱与陵园树。',
    leafType: 'needle',
    canopy: '#355c48',
    trunk: '#4a3c30',
    accent: '#2a4a3a',
    shape: 'column',
  },
  {
    id: 'willow',
    name: '柳树',
    tip: '枝条下垂，喜水边，叶狭长属阔叶。',
    leafType: 'broad',
    canopy: '#6a9a55',
    trunk: '#6b5344',
    accent: '#8aba70',
    shape: 'oval',
  },
  {
    id: 'maple',
    name: '枫树',
    tip: '掌状裂叶，秋色鲜明，对生分枝。',
    leafType: 'broad',
    canopy: '#b54a3a',
    trunk: '#5c4033',
    accent: '#d4783a',
    shape: 'round',
  },
]
