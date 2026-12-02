import { speciesLibrary } from '../src/data/species.ts'
import {
  buildStageAFromSpecies,
  buildSpeciesIdentityFromRecognition,
} from '../src/data/quizBank.ts'
import { qaFixtureRecognition } from '../src/lib/qaFixture.ts'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}

const ginkgo = speciesLibrary.find((s) => s.id === 'ginkgo')!
const pine = speciesLibrary.find((s) => s.id === 'pine')!
const plane = speciesLibrary.find((s) => s.id === 'plane')!
const maple = speciesLibrary.find((s) => s.id === 'maple')!

const qG = buildStageAFromSpecies(ginkgo)
const qP = buildStageAFromSpecies(pine)
const qPl = buildStageAFromSpecies(plane)
const qM = buildStageAFromSpecies(maple)

const leafG = qG.find((q) => q.id.includes('leaf'))!
const leafP = qP.find((q) => q.id.includes('leaf'))!
const branchM = qM.find((q) => q.id.includes('branch'))!
const branchG = qG.find((q) => q.id.includes('branch'))!
const barkPl = qPl.find((q) => q.id.includes('bark'))!

assert(leafG.answerId === 'broad', 'ginkgo leaf broad')
assert(leafP.answerId === 'needle', 'pine leaf needle')
assert(leafG.answerId !== leafP.answerId, 'leaf answers differ')
assert(branchM.answerId === 'opposite', 'maple opposite')
assert(branchG.answerId === 'alternate', 'ginkgo alternate')
assert(barkPl.answerId === 'patchy', 'plane patchy bark')

const identity = buildSpeciesIdentityFromRecognition({
  provider: 'plantnet',
  best: {
    id: 'pine',
    nameZh: '马尾松',
    scientificName: 'Pinus massoniana',
    score: 0.91,
    commonNames: ['马尾松'],
    matched: pine,
  },
  candidates: [
    {
      id: 'pine',
      nameZh: '马尾松',
      scientificName: 'Pinus massoniana',
      score: 0.91,
      commonNames: ['马尾松'],
      matched: pine,
    },
    {
      id: 'cedar',
      nameZh: '雪松',
      scientificName: 'Cedrus deodara',
      score: 0.2,
      commonNames: ['雪松'],
      matched: speciesLibrary.find((s) => s.id === 'cedar')!,
    },
  ],
  hint: { leafGuess: 'needle', greenRatio: 0, brownRatio: 0, mode: 'plantnet' },
})

assert(identity && identity.answerId === 'pine', 'identity pine')
assert(identity!.answerLabel === '马尾松', 'identity answerLabel')
assert(identity!.options.some((o) => o.id === 'pine'), 'options include pine')
assert(identity!.options.some((o) => o.id === 'cedar'), 'options include distractor cedar')
assert(identity!.explain.includes('91%') || identity!.explain.includes('置信'), 'explain has confidence')
assert(!identity!.options.every((o) => o.label.includes('银杏') || o.label.includes('梧桐')), 'not only ginkgo/plane')

// Wrong final pick must still leave answerId / Stage A answerIds available for reveal UI
const wrongPick = identity!.options.find((o) => o.id !== identity!.answerId)!
assert(wrongPick && wrongPick.id !== identity!.answerId, 'wrong pick differs from answer')
const stageAForReveal = buildStageAFromSpecies(pine)
assert(stageAForReveal.length >= 3, 'stage A has clue questions')
for (const q of stageAForReveal) {
  assert(q.answerId, `stage A ${q.id} has answerId`)
  assert(q.explain.length > 0, `stage A ${q.id} has explain`)
  assert(q.options.some((o) => o.id === q.answerId), `stage A ${q.id} options include correct`)
}

const blobA = new Blob([new Uint8Array(200).fill(10)], { type: 'image/jpeg' })
const blobB = new Blob([new Uint8Array(200).fill(200)], { type: 'image/jpeg' })
const fixA = await qaFixtureRecognition(blobA)
const fixB = await qaFixtureRecognition(blobB)
assert(fixA.best && fixB.best, 'fixtures have best')
assert(fixA.best!.id !== fixB.best!.id, 'different images → different fixture species')

const tiny = await qaFixtureRecognition(new Blob([new Uint8Array(8)], { type: 'image/jpeg' }))
assert(tiny.provider === 'unavailable', 'tiny image rejected')

console.log('OK dynamic quiz + fixtures')
console.log('  ginkgo leaf', leafG.answerId, '| pine leaf', leafP.answerId)
console.log('  maple branch', branchM.answerId, '| plane bark', barkPl.answerId)
console.log('  fixture A', fixA.best!.nameZh, '| fixture B', fixB.best!.nameZh)
