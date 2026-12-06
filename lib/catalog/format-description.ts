/** Keep existing rich HTML; give descriptions typed as plain text paragraphs and lists. */
export function formatDescriptionHtml(html: string): string {
  if (/<\/?[a-z][^>]*>/i.test(html)) return html

  // Stored text can already contain HTML entities from the save sanitizer. Preserve those,
  // while keeping literal angle brackets in text from becoming markup.
  const escape = (text: string) => text.replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const blocks: string[] = []
  let paragraph: string[] = []
  let items: string[] = []
  let listType: 'ul' | 'ol' = 'ul'
  function flushParagraph() {
    if (paragraph.length) blocks.push(`<p>${paragraph.map(escape).join('<br />')}</p>`)
    paragraph = []
  }
  function flushList() {
    if (items.length) blocks.push(`<${listType}>${items.map(item => `<li>${escape(item)}</li>`).join('')}</${listType}>`)
    items = []
  }

  for (const line of html.replace(/\r\n?/g, '\n').split('\n')) {
    const text = line.trim()
    if (!text) {
      flushParagraph()
      flushList()
      continue
    }
    const bullet = /^[•*\-–]\s+(.+)$/.exec(text)
    const numbered = /^\d+[.)]\s+(.+)$/.exec(text)
    const item = bullet ?? numbered
    if (item) {
      flushParagraph()
      const type = bullet ? 'ul' : 'ol'
      if (listType !== type) flushList()
      listType = type
      items.push(item[1])
    } else {
      flushList()
      paragraph.push(text)
    }
  }
  flushParagraph()
  flushList()
  return blocks.join('')
}
