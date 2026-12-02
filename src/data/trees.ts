import { speciesLibrary, speciesAsCartoon } from './species'

export type CartoonTree = {
  id: string
  name: string
  tip: string
  leafType: 'broad' | 'needle' | 'either'
  canopy: string
  trunk: string
  accent: string
  shape: 'round' | 'oval' | 'cone' | 'fan' | 'column'
}

/** 林地卡通树 = 性状库投影 */
export const cartoonTrees: CartoonTree[] = speciesLibrary.map(speciesAsCartoon)
