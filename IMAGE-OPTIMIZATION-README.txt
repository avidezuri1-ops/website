AVIDEZURI IMAGE OPTIMIZATION PATCH

Extract this archive into the repository root (merge/overwrite the four listed source files).
Adds WebP versions of product bottle PNGs to:
- public/images/
- next-app/public/images/

Updates bottle image references in:
- next-app/app/Storefront.tsx
- next-app/app/spray-preview/page.tsx
- public/index.html
- public/js/immersive-showroom.js

Original PNG files are intentionally preserved. Logos and hero-banner.jpg are unchanged.
Run the normal preview build/tests before merging or deploying.
