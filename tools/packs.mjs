// Put specific gate patterns before the island's general rules for models and art.
export const games = {
  'broke-by-midnight': {
    limit: 2_500_000,
    files: [/^assets\/entrance-.*\.js$/, /^assets\/(air|floor)-.*\.webp$/, /^assets\/(casino|guest|staff|personHouse|personBare)\w+-.*\.bin$/],
  },
};

/** Leave code, styles and assets used only behind gates out of the plaza's offline download.
 * The same module can also be used by a gate model or the island. Those paths win. */
export function gateFiles(bundle) {
  const games = new Set(), plaza = new Set();
  function visit(file, files) {
    const chunk = bundle[file];
    if (chunk?.type !== 'chunk' || files.has(file)) return;
    files.add(file);
    for (const asset of chunk.viteMetadata?.importedCss ?? []) files.add(asset);
    for (const asset of chunk.viteMetadata?.importedAssets ?? []) files.add(asset);
    for (const dependency of chunk.imports) visit(dependency, files);
    for (const dependency of chunk.dynamicImports) {
      const entrance = /\/src\/games\/[^/]+\/entrance\.ts$/.test(bundle[dependency]?.facadeModuleId);
      visit(dependency, entrance ? games : files);
    }
  }
  for (const chunk of Object.values(bundle)) if (chunk.isEntry) visit(chunk.fileName, plaza);
  for (const file of plaza) games.delete(file);
  return games;
}
