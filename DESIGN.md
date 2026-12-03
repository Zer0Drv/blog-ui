# Blog visual system

The blog serves readers browsing and returning to articles, writers working in an editor, and administrators managing published content. The same visual language supports all three with different content density.

## Reference

The [Frequency Image homepage](https://pingjieyingxiang.com/t/f419ae33c5d6013d/home) was inspected in Chrome on December 3, 2026. Its large media-led opening, translucent sticky header, underlined current navigation item, compact appearance controls, and narrower content grid inform the layout. The blog uses its own site identity, article covers, and artwork.

## Visual language

- Near-white canvas, ink text, and a limited blue accent in light mode. The dark palette uses graphite surfaces, cool borders, and a brighter action accent.
- Large sans-serif display text, familiar Chinese and Japanese font fallbacks, and monospace for code and small numeric details.
- Floating navigation and clear boundaries around surfaces. Reader pages have wider spacing than editor and administration surfaces.
- The root owns theme colors. Tailwind consumes those semantic tokens for utilities, and Less owns reusable component styling and theme-specific treatment. A stronger control border distinguishes form fields from decorative panel borders.

## Page patterns

- **Public**. Show the site title and a real featured article at the top. Continue into searchable content, series, and archive rows. Allow ordinary links to open in another tab.
- **Reading**. Constrain prose width, keep code and wide content scrollable within the article, and keep the table of contents accessible on small screens.
- **Account and writing**. Group fields by task. Keep validation beside the field, show save state, and leave primary actions accessible during mobile editing.
- **Administration**. Use explicit column headers on desktop and a labelled stacked layout on small screens. Selection, filtering, paging, and action availability share the same state.

## Interaction

Focus rings appear immediately. Decorative effects respond to pointer or explicit action, with equivalent status and focus feedback for keyboard and touch. Support reduced motion and preserve all initial content without animation. Test the three interface languages and both palettes with real long labels and no-cover articles.

The home banner pairs an original orbital image and short video loop with Vue Bits Particles and TargetCursor adaptations. The pause control stops the video and particles together. The local poster also serves readers who prefer reduced motion. Article covers retain their artwork and use a slow camera drift. The custom pointer appears inside the banner on desktop and responds to its links and buttons.

The reading progress control uses a passive scroll listener and schedules one measurement per animation frame. Analytics distinguishes series using text labels and a visible texture, so the chart is readable without color alone. Article title links wrap on narrow screens so the complete author-provided title remains readable.
