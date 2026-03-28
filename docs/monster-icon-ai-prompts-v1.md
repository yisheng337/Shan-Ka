# Monster Icon AI Prompts V1

## Purpose

This document defines the first batch of AI image prompts for the monster icon system.

Target scope:
- 5 attributes
- 5 levels
- 25 icon concepts total

Recommended visual direction:
- Soft vinyl toy style
- Chibi proportions
- Large head, small body
- Clean gradients
- Minimal outline
- Transparent background
- Strong readability at small sizes

---

## Base Prompt

Append this base prompt to every icon-specific prompt:

```text
cute collectible monster icon, soft vinyl toy style, chibi proportions, large head small body, clean vector-like shading, smooth gradients, minimal outline, glossy highlight on top-left, subtle shadow underneath, transparent background, centered composition, high readability at small size, mobile game icon quality, not realistic, not scary, no text, no frame
```

## Negative Prompt

Use this when the image model supports negative prompts:

```text
realistic, horror, aggressive monster, complex background, text, watermark, frame, human body, weapon, dark gritty style, sketch, low detail, messy anatomy
```

---

## Power Type

### 1. power-lv0

```text
small baby fire-power monster egg, warm orange jelly body, tiny horn buds, round shape, innocent expression, soft mascot creature, beginner evolution stage, transparent background
```

### 2. power-lv1

```text
cute power monster, warm orange body, two small triangle horns, tiny legs, low center of gravity, smiling face, sturdy but adorable, soft toy creature, first battle form, transparent background
```

### 3. power-lv2

```text
evolved power monster, stronger orange-red body, thicker horns, small hoof-like feet, wider forehead, chest plate hint, compact muscular mascot creature, second evolution form, transparent background
```

### 4. power-lv3

```text
elite power monster, orange-gold creature with flame-like crown, longer horns, broader body, stronger heroic silhouette, glowing warm highlights, high rarity but still cute, transparent background
```

### 5. power-lvmax

```text
legendary power monster king, golden-orange beast mascot, crown-like horns, royal forehead armor, compact dragon-bull hybrid, premium final evolution, collectible icon, transparent background
```

---

## Magic Type

### 6. magic-lv0

```text
small baby magic monster egg, pale violet round body, tiny moon-shaped crest, floating feel, innocent magical creature, beginner evolution stage, transparent background
```

### 7. magic-lv1

```text
cute magic monster, purple round body, wing-like ears, tiny star crown, mystical but friendly face, floating sprite vibe, first evolution form, transparent background
```

### 8. magic-lv2

```text
evolved magic monster, rich violet body, wide moon-shaped arcane crown with a glowing rune core, small side wings used only as silhouette accents, floating round mascot creature, gentle but confident expression, refined mystical energy, second evolution form, soft vinyl toy style, transparent background
```

### 9. magic-lv3

```text
elite magic monster, deep purple mystical mascot, forehead rune mark, taller crown, glowing particles around body, enchanted sprite creature, high rarity evolution, transparent background
```

### 10. magic-lvmax

```text
legendary magic monster, moon-crown spirit creature, violet and silver glow, magical halo, refined regal face, premium final evolution, collectible fantasy mascot, transparent background
```

---

## Speed Type

### 11. speed-lv0

```text
small baby speed monster egg, cyan-blue body, tiny pointed ear buds, sleek rounded shape, lively expression, beginner evolution stage, transparent background
```

### 12. speed-lv1

```text
cute speed monster, bright blue body, long pointed ears, streamlined silhouette, little swift tail, energetic smiling face, first evolution form, transparent background
```

### 13. speed-lv2

```text
evolved speed monster, electric blue body, sharper ears, lightning-shaped tail, more aerodynamic silhouette, agile mascot creature, second evolution form, transparent background
```

### 14. speed-lv3

```text
elite speed monster, cyan electric creature, forehead speed mark, tiny back fins or winglets, dynamic forward-leaning pose, high rarity but cute, transparent background
```

### 15. speed-lvmax

```text
legendary speed monster, thunder runner mascot, bright cyan and white lightning accents, crown-like electric crest, split tail, premium final evolution icon, transparent background
```

---

## Guard Type

### 16. guard-lv0

```text
small baby guard monster egg, sage green and blue-gray body, tiny shell plates, stable round-square silhouette, beginner evolution stage, transparent background
```

### 17. guard-lv1

```text
cute guard monster, green-gray body, small shield-like forehead plate, compact sturdy shape, protective and calm expression, first evolution form, transparent background
```

### 18. guard-lv2

```text
evolved guard monster, wider body, stronger shell armor, shoulder plates, fortress-inspired mascot creature, stable heavy silhouette, second evolution form, transparent background
```

### 19. guard-lv3

```text
elite guard monster, armored guardian mascot, castle-like crest on head, thicker shell body, premium defensive creature, still adorable, transparent background
```

### 20. guard-lvmax

```text
legendary guard monster king, sacred shield beast mascot, fortress armor, royal defense crest, powerful but cute final evolution, collectible icon, transparent background
```

---

## Balanced Type

### 21. balanced-lv0

```text
small baby balanced monster egg, misty blue-gray body, minimal design, tiny dot crest on top, neutral friendly expression, beginner evolution stage, transparent background
```

### 22. balanced-lv1

```text
cute balanced monster, soft blue-gray round body, very simple neutral silhouette, friendly face, calm mascot creature, first evolution form, transparent background
```

### 23. balanced-lv2

```text
evolved balanced monster, neutral blue-gray body with low transparency, centered forehead emblem, very subtle symmetrical side fins, clean and balanced silhouette, calm mature expression, stable harmonious mascot creature, second evolution form, soft vinyl toy style, transparent background
```

### 24. balanced-lv3

```text
elite balanced monster, elegant gray-blue mascot, centered emblem on forehead, symmetric side fins, composed mature expression, high rarity evolution, transparent background
```

### 25. balanced-lvmax

```text
legendary balanced monster, core guardian mascot, central glowing orb on body, round crown, perfectly symmetrical silhouette, premium final evolution icon, transparent background
```

---

## Recommended Workflow

1. Generate the 5 `lv1` icons first.
2. Lock the style, lighting, proportions, and face language.
3. Then generate `lv0` and `lv2`.
4. Finish with `lv3` and `lvmax`.

Keep the same model and similar generation parameters across the whole batch to avoid style drift.
