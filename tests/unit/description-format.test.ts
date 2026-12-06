import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Description } from '@/components/product/Description'
import { formatDescriptionHtml } from '@/lib/catalog/format-description'

describe('product description formatting', () => {
  it('separates the introduction, features and usage entered in the admin textarea', () => {
    const text = 'Мицеларна вода за лице и очи.\n\n\nОсновни характеристики\n• Почиства грима.\n• За всички типове кожа.\n\nКак се използва\n• Нанеси с памучен тампон.\n• Без изплакване.\n'
    const markup = renderToStaticMarkup(createElement(Description, { html: text }))
    expect(markup).toContain('<p>Мицеларна вода за лице и очи.</p>')
    expect(markup).toContain('<p>Основни характеристики</p><ul><li>Почиства грима.</li><li>За всички типове кожа.</li></ul>')
    expect(markup).toContain('<p>Как се използва</p><ul><li>Нанеси с памучен тампон.</li><li>Без изплакване.</li></ul>')
  })

  it('preserves individual lines, Windows line endings and blank paragraphs', () => {
    expect(formatDescriptionHtml('Първи ред\r\nВтори ред\r\n\r\nТрети ред'))
      .toBe('<p>Първи ред<br />Втори ред</p><p>Трети ред</p>')
  })

  it('supports asterisk, dash and numbered lists without swallowing following text', () => {
    expect(formatDescriptionHtml('* Първа полза\n- Втора полза\n1. Нанеси\n2) Изплакни\nСъхранявай на сухо.'))
      .toBe('<ul><li>Първа полза</li><li>Втора полза</li></ul><ol><li>Нанеси</li><li>Изплакни</li></ol><p>Съхранявай на сухо.</p>')
  })

  it('keeps rich HTML and its existing spacing intact', () => {
    const html = '<h3>Грижа</h3>\n<p>Текст с <strong>акцент</strong> и <a href="/store">линк</a>.</p>\n<ul><li>Полза</li></ul><p><br /></p>'
    expect(formatDescriptionHtml(html)).toBe(html)
  })

  it('keeps sanitized entities readable and literal angle brackets as text', () => {
    expect(formatDescriptionHtml('Коса &amp; тяло\n\nКоличество < 5 мл > 1 мл'))
      .toBe('<p>Коса &amp; тяло</p><p>Количество &lt; 5 мл &gt; 1 мл</p>')
    expect(formatDescriptionHtml('&lt;img src=x onerror=alert(1)&gt;')).not.toContain('<img')
  })

  it('does not render a blank description', () => {
    expect(renderToStaticMarkup(createElement(Description, { html: '\n \n' }))).toBe('')
  })
})
