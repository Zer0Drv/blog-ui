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

Buttons borrow the rounded-rim lighting from SpecularButton. Editable fields use the lower arc from CurvedInput and retain the browser’s caret, selection and composition. Reka supplies keyboard navigation and focus management for the dropdowns, with GlideSelect’s moving highlight following the active row. Radio buttons and checkboxes use the short JellyRadio rebound when selected.

Public and admin navigation links use PillNav’s rising circular fill and rolling label. Keep the current route marked after the pointer leaves. The calendar opens inside the page so the wand can follow its controls. GlideSelect’s highlight moves in two dimensions across the Reka calendar grid.

Date entry follows the [Ant Design DatePicker](https://ant.design/components/date-picker/) interaction patterns. Typing digits inserts separators, and the arrow keys let readers move between and adjust segments. Clicking a year or month heading jumps through the calendar while preserving the chosen precision. Search accepts a year, month or day at either end of a range. A year or month expands to its first permitted date at the start and its last permitted date at the end. Choosing a start opens the empty end field at the same period. Scheduled publication uses local time with separate hour, minute and second controls. Confirm applies the draft and Escape restores the previous value.

Thin ripples travel toward the engraved seal. Its open center keeps the rotating lines visible as the separate quartz drifts across them. The ripples follow the wave lifecycle from Magic Rings and the pointer response from Ripple Distortion. The facets use Fluid Glass refraction and Fresnel response to bend the live scene.

Five small crystals begin in orbit around the central quartz. Under load, each lunges out of orbit on its own axis and briefly catches before the next pull. When the mirror releases, the large quartz tumbles toward the lower left and the small crystals separate into five flights with different delays, speeds and rotations. Each continues sampling the background under its facets as it drifts.

The opening signature, headings, dates and excerpts render as ordinary text. A beam draws the rule above each entry as it reaches its reading position. The article deck places up to eight published stories along a shallow arc with native links, sideways dragging and keyboard selection. The center card stays sharp. When a card crosses the viewport edge, a gradient softens its exposed outer edge and its opacity follows the drag distance. The header search and full archive serve readers who want to browse beyond the home selection.

Native sticky positioning holds each staggered article for roughly a third of a viewport of scroll. The cards and seal hold their travel positions during that interval while their reflections and the ripples keep moving. Oversize entries scroll in normal flow.

At the bottom of the page the face-down card draws fully offscreen and holds there. It flies back in from the edge, revealing its rank just before it strikes the mirror. During the windup the cards, quartz and seal recede toward the strike point, then rebound at contact. The backdrop and ripples cover the viewport throughout. The engraved metal, the quartz and the card respond on different axes, with their own recoil and color separation. Two straight cuts begin at the point of contact. Glancing cuts divide the surface into angular panes, which fly apart to reveal the featured article. Scroll distance controls every beat, including the impact. Stopping or reversing the scroll holds or retraces the shot. The runes, ripples and quartz continue moving behind the glass. Reduced motion shows the recommendation directly.

The Vue Bits TargetCursor adaptation follows a mouse across layouts and portals. Four gold card corners rotate around the wand. Each has two engraved lines and a pale diamond. On hover the corners expand to frame the target at its own angle. Moving within a tilted card shifts the frame slightly toward the pointer. The same wand follows the mouse across text fields and dropdown options, through typing and drag selection. Text retains its insertion caret and selection highlight. Leaving the target draws the corners back to the pointer and resumes rotation. A press casts a brief seal at the contact point. Touch, keyboard navigation and reduced motion retain native feedback.

Use the [Vue Bits source](https://github.com/DavidHDev/vue-bits/tree/2c2abc6e78f3e98df22e62e99e04d1be8cbdcb16/src/content) as the starting point for effects. Article selection uses CircularGallery geometry and settling with native links. A shared HoloCard surface renders etched foil and angle-dependent color across the active article. The title stays readable as the reflection moves. The live canvas draws the blog's engraved faces, foil, quartz and mirror, using HoloCard for foil highlights and AeroShards for shard lighting. The scroll timeline synchronizes these components with the user's reading position.

The reading progress control uses a passive scroll listener and schedules one measurement per animation frame. Analytics distinguishes series using text labels and a visible texture, so the chart is readable without color alone. Article title links wrap on narrow screens so the complete author-provided title remains readable.
