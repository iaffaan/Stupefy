# Stupefy · The fold

![Stupefy](social-preview.png)

Stupefy turns a Markdown file into a published page. I wanted that change of state to be visible in the initial itself. The violet strip represents the source. Turn it half a revolution and it becomes the green strip, the published page. The white space between them makes a diagonal fold through the S.

The outer bends echo the rounded letters. The tips use straight 45° cuts so they stay distinct at tab size. A floating page corner or a separate Markdown symbol would have to compete with the S at 16 pixels. Instead, the two strips carry the whole idea. The lines on the social card repeat that same cut.

## Choosing a file

| Background | Symbol | Horizontal lockup | Upper strip | Lower strip | Lettering |
| --- | --- | --- | --- | --- | --- |
| Paper `#FFFFFF` | [Light](logo-light.svg) | [Light](wordmark-light.svg) | `#5235DB` | `#007461` | `#15132E` |
| Ink `#15132E` | [Dark](logo-dark.svg) | [Dark](wordmark-dark.svg) | `#AC9AFF` | `#48E4BB` | `#FAFAFF` |

The suffix names the background. Both sets are transparent. For browser tabs, use [favicon.svg](favicon.svg) on either theme. Its ink tile protects the gap between the strips. The 32 px and 180 px PNGs are raster exports of that tile.

- **Minimum sizes** — 16 × 16 px for the symbol or favicon and 142 × 32 px for the lockup.
- **Clear space** — Leave a strip thickness around the artwork, equal to one quarter of the symbol's 64-unit square. At 32 px, leave 8 px. The favicon includes its own padding.
- **Lettering** — The seven letters are custom vector strokes. Keep their round caps and joins. Only the social card tagline uses [Inter Medium](https://github.com/rsms/inter) at 40 px (SIL Open Font License 1.1, Rasmus Andersson). No font files are bundled.

## Editing

Open [source.svg](source.svg) in Inkscape. The 1280 × 640 canvas has four layers named Paper, Fold, Lettering and Tagline. Hide Paper and Tagline to isolate the lockup, or hide Lettering too for the symbol. Change the two path fills and the lettering group's stroke using the table above. Keep the strips aligned when scaling. The individual SVG exports also retain editable paths.

The original artwork is available under the project's [MIT license](../../../../LICENSE). The tagline comes from the [Stupefy README](../../../../README.md).
