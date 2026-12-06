import { formatDescriptionHtml } from '@/lib/catalog/format-description'
import styles from './Description.module.css'

/**
 * The description as it was imported. The html was cleaned at import (a short list of tags, no
 * styles or scripts). Plain descriptions from the admin textarea need their line breaks and
 * bullet lists converted to blocks; existing rich HTML keeps its formatting.
 */
export function Description({ html }: { html: string }) {
  if (!html.trim()) return null
  return <div className={styles.prose} dangerouslySetInnerHTML={{ __html: formatDescriptionHtml(html) }} />
}
