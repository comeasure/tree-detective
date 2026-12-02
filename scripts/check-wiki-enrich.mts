import { enrichSpeciesFromWiki } from '../src/lib/wikiEnrich.ts'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}

const r = await enrichSpeciesFromWiki({
  scientificName: 'Abies concolor',
  nameZhHint: '白冷杉',
})

console.log(JSON.stringify(r, null, 2))

assert(r.scientificName.toLowerCase().includes('abies'), 'latin')
assert(r.nameZh.includes('冷杉') || r.nameZh.includes('白'), `nameZh=${r.nameZh}`)
assert(r.nameEn !== '—' && r.nameEn.length > 1, `nameEn=${r.nameEn}`)
assert(r.taxon.includes('科') || r.taxon.includes('属') || r.taxon.length > 2, `taxon=${r.taxon}`)
assert(r.habit.length > 8, 'habit')
assert(r.features.length > 4, 'features')
assert(r.source !== 'fallback', `source=${r.source}`)

console.log('OK wiki enrich Abies concolor')
