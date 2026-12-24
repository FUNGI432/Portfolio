// The CSS minifier turned "a, b:has(c)" into ":is(...)", which outranks later rules: phones got desktop positions. Ship the CSS as written.
export default { build: { cssMinify: false } };
