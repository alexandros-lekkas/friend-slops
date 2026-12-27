// For the tests of that game in plain Node: its `three` and `meshoptimizer` are the ones it is built with.
import { createRequire, registerHooks } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const packages = createRequire(import.meta.url), three = dirname(dirname(packages.resolve('three-170')));
registerHooks({ resolve(name, context, next) {
  if (name === 'three') return next(pathToFileURL(join(three, 'build/three.module.js')).href, context);
  if (/^three\/(addons|examples\/jsm)\//.test(name)) return next(pathToFileURL(join(three, 'examples/jsm', name.replace(/^three\/(addons|examples\/jsm)\//, ''))).href, context);
  if (/^meshoptimizer(\/|$)/.test(name)) return next(pathToFileURL(packages.resolve(name.replace('meshoptimizer', 'meshoptimizer-race'))).href, context);
  return next(name, context);
} });
