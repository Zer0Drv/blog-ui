# Blog visual system

The blog serves readers browsing and returning to articles, writers working in an editor, and administrators managing published content. The same visual language supports all three with different content density.

## Reference

The [Frequency Image homepage](https://pingjieyingxiang.com/t/f419ae33c5d6013d/home) was inspected in Chrome on December 3, 2026. Its large media-led opening, translucent sticky header, underlined current navigation item, compact appearance controls, and narrower content grid inform the layout. The blog uses its own site identity, article covers, and artwork.

## Visual language

- Warm parchment, garnet ink and antique brass define light mode. Dark mode uses plum-black surfaces, ivory type and gold actions. The spade mark identifies the blog across reading and administration.
- Serif editorial headings with Chinese and Japanese fallbacks, sans-serif forms and body text, and monospace code and small numeric details.
- Floating navigation and clear boundaries around surfaces. Reader pages have wider spacing than editor and administration surfaces.
- The root owns theme colors. Tailwind consumes those semantic tokens for utilities, and Less owns reusable component styling and theme-specific treatment. A stronger control border distinguishes form fields from decorative panel borders.

## Page patterns

- **Public**. Jiahao opens the hand in his own voice. The featured article is available immediately and becomes the headline when the card turns. Continue into searchable content, series, and archive rows. Allow ordinary links to open in another tab.
- **Reading**. Constrain prose width, keep code and wide content scrollable within the article, and keep the table of contents accessible on small screens.
- **Account and writing**. Group fields by task. Keep validation beside the field, show save state, and leave primary actions accessible during mobile editing.
- **Administration**. Use explicit column headers on desktop and a labelled stacked layout on small screens. Selection, filtering, paging, and action availability share the same state.

## Interaction

Focus rings appear immediately. Decorative effects respond to pointer or explicit action, with equivalent status and focus feedback for keyboard and touch. Support reduced motion and preserve all initial content without animation. Test the three interface languages and both palettes with real long labels and no-cover articles.

The homepage draws counter-rotating engraved runes, floating quartz and a foil-edged deck on a fixed canvas stage. Golden and violet streams skim the floor. The seal, quartz and hand follow separate paths until the ace turns face-up at the foot of the page. The reading index staggers entries across the stage in document order. Titles and excerpts assemble from fragments of their own lettering as they enter the reading area and disperse as they leave. Pausing the stage, selecting text or focusing a title restores native text.

At the bottom, sparks draw inward and the stage trembles. Branching cracks separate the reflected colors before a single impact releases the glass. The featured story appears at impact. Behind the falling panes the cards drift apart, the runes turn and light continues to pass through the quartz. Moving away before impact releases the charge.

The Vue Bits TargetCursor adaptation follows a fine pointer across layouts and portals. Its wand frames actionable controls and yields to native text entry, touch and keyboard focus. Successful page changes share the reflective shard transition.

The reading progress control uses a passive scroll listener and schedules one measurement per animation frame. Analytics distinguishes series using text labels and a visible texture, so the chart is readable without color alone. Article title links wrap on narrow screens so the complete author-provided title remains readable.
