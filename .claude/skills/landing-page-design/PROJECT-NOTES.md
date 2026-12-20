Source: https://github.com/elayadesign/ai-design-skills (skills/landing-page-design), MIT licensed.
Installed 2026-12-21. Project choices that override it, per its own "the user wins" rule:
- Fonts: Rozha One (headings) and Hind (text), chosen for an Indian Jaipuri brand at the owner's request.
  Rozha One has one weight, so the Heading styles use it at 400 instead of Semibold. No italics anywhere.
- Scroll reveals move text 32px but never hide it: the owner asked for all text to be visible at all times.
  Images and canvases do fade in, as the skill specifies.
- The page, strip, buttons and cards take on the colour of the chosen print over 1000ms
  (background-color, not only transform and opacity). This is the colour-change effect from the reel
  the owner asked to recreate.
- The floating nav and the mobile menu are solid, not translucent with blur: the owner asked for
  no glass effects when they asked to remove the "AI traps".
- Haveli art direction (2026-12-21, owner asked for layered, "modern and classic" animation):
  a cusped arch with a jaali behind the hero bed, a dye wash from the chosen swatch, a turning jaali
  medallion behind the exploded layers, stamped block print borders, and a Pink City finale seen
  through a gate. The arch draws its gold line with stroke-dashoffset, a one-time paint animation.

Followed as written: type scale and named text styles (plus Body 7 at 18/28), spacing tokens,
8 by 12 main buttons, Tailwind radii, the 0.22/1/0.36/1 curve, the floating compact nav,
the full-height mobile menu, the tagline reveal, the left-to-right hero heading gradient, Phosphor icons,
the #131209 and #1F1F1F night backgrounds, full states, the 404, og:image and the FAQ with FAQPage schema.

Facts on the page that the owner has not confirmed yet (skill B8, "never invent facts"):
the Rangsaaz name, all prices, free shipping above ₹1,499, cash on delivery, UPI and cards,
ships in 48 hours, delivery in 3 to 7 days, 7 day exchange, 300 thread count, azo free dyes,
and the WhatsApp number (the order link opens WhatsApp with no number yet).
The Shipping, Returns, Privacy and Terms links in the footer are shown disabled until those pages exist.
