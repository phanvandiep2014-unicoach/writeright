import { withBase } from '@/lib/base-path';

// @font-face của EB Garamond đặt ở đây, KHÔNG đặt trong globals.css: Next không thêm basePath vào url(/...) trong CSS,
// nên bản chạy ở unicoach.vn/writeright đi tìm unicoach.vn/fonts/... (404) và rơi về font mặc định của máy.
const VIETNAMESE = 'U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB';
const LATIN = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';

const face = (style: 'normal' | 'italic', subset: 'vietnamese' | 'latin', range: string) =>
  `@font-face{font-family:'EB Garamond';font-style:${style};font-weight:400 600;font-display:swap;` +
  `src:url(${withBase(`/fonts/ebgaramond-${style}-${subset}.woff2`)}) format('woff2');unicode-range:${range}}`;

export const EB_GARAMOND_CSS = [
  face('normal', 'vietnamese', VIETNAMESE),
  face('normal', 'latin', LATIN),
  face('italic', 'vietnamese', VIETNAMESE),
  face('italic', 'latin', LATIN),
].join('');
