// Put specific gate patterns before the island's general rules for models and art.
export const games = {
  'broke-by-midnight': {
    limit: 2_500_000,
    files: [/^assets\/entrance-.*\.js$/, /^assets\/(air|floor)-.*\.webp$/, /^assets\/(casino|guest|staff|personHouse|personBare)\w+-.*\.bin$/],
  },
};
