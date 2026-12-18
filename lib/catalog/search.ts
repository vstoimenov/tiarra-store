import type { ProductCard } from './types'

const letters: Record<string, string> = {
  а:'a', б:'b', в:'v', г:'g', д:'d', е:'e', ж:'zh', з:'z', и:'i', й:'y', к:'k', л:'l', м:'m',
  н:'n', о:'o', п:'p', р:'r', с:'s', т:'t', у:'u', ф:'f', х:'h', ц:'ts', ч:'ch', ш:'sh', щ:'sht',
  ъ:'a', ь:'y', ю:'yu', я:'ya',
}

export function searchText(value: string) {
  return value.toLowerCase().replace(/[а-я]/g, c => letters[c] ?? c)
    .normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/\b(?:yodeima|iodeima|iodeyma|yodema)\b/g, 'yodeyma')
    .replace(/\b(?:shogan)\b/g, 'chogan')
    .replace(/\b(?:parfyumi|parfium|parfiumi|parfimes)\b/g, 'parfyum')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

const genders = { female: 'дамски дамска жени', male: 'мъжки мъжка мъже', unisex: 'унисекс' }

const index = new WeakMap<ProductCard, { title: string; details: string }>()
export function matchScore(card: ProductCard, words: string[]) {
  let fields = index.get(card)
  if (!fields) {
    fields = {
      title: searchText(card.title + ' ' + (card.brand ?? '')),
      details: searchText([genders[card.gender], ...card.categorySlugs, card.searchTerms ?? ''].join(' ')),
    }
    index.set(card, fields)
  }
  let score = 0
  for (const word of words) {
    if (fields.title.includes(word) || fields.title.replace(/ /g, '').includes(word)) score += 2
    else if (fields.details.includes(word)) score += 1
    else return 0
  }
  return score
}
