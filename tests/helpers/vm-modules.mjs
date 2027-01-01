/**
 * Test loader for real ES modules under src/, executed inside a Node vm
 * context (vm.SourceTextModule, requires --experimental-vm-modules).
 *
 * Every module keeps identifier 'src/<file>' so V8 inspector precise coverage
 * reports the same script URLs as before. Exports are flattened into one
 * namespace object for the requested root modules; dependencies resolve by
 * relative specifier to other src modules, or to synthetic stub modules when
 * options.synthetic maps a specifier (e.g. './store.js') to the values that
 * the old script-sandbox tests used to inject as globals.
 */
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export async function loadSourceModules(sandbox, files, options = {}) {
  const context = options.context || vm.createContext(sandbox);
  const cache = new Map();
  const synthetic = new Map();

  function syntheticModule(specifier, values) {
    if (synthetic.has(specifier)) return synthetic.get(specifier);
    const names = Object.keys(values);
    const module = new vm.SyntheticModule(names, function init() {
      for (const name of names) this.setExport(name, values[name]);
    }, { context, identifier: 'mock:' + specifier });
    synthetic.set(specifier, module);
    return module;
  }

  async function getModule(relPath) {
    if (cache.has(relPath)) return cache.get(relPath);
    const abs = path.join(ROOT, relPath);
    const source = fs.readFileSync(abs, 'utf8');
    const module = new vm.SourceTextModule(source, { context, identifier: relPath });
    cache.set(relPath, module);
    await module.link(async (specifier) => {
      if (options.synthetic && Object.prototype.hasOwnProperty.call(options.synthetic, specifier)) {
        return syntheticModule(specifier, options.synthetic[specifier]);
      }
      if (!specifier.startsWith('./') && !specifier.startsWith('../')) throw new Error('unexpected import specifier ' + specifier);
      const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(relPath), specifier));
      if (!resolved.startsWith('src/')) throw new Error('import escapes src/: ' + specifier);
      return getModule(resolved);
    });
    return module;
  }

  const merged = {};
  for (const file of files) {
    const rel = file.startsWith('src/') ? file : 'src/' + file;
    const module = await getModule(rel);
    if (module.status === 'linked') await module.evaluate();
    Object.assign(merged, module.namespace);
  }
  return merged;
}
