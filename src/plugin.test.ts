import { resolve } from 'node:path';

import { describe, expect, it, vi } from 'vitest';
import { build } from 'esbuild';

import { modifyEntrypointsPlugin, PLUGIN_NAME } from './plugin.js';

describe.concurrent('modifyEntrypointsPlugin()', () => {
  it('Returns an esbuild plugin', () => {
    expect(modifyEntrypointsPlugin()).toMatchObject({
      name: PLUGIN_NAME,
    });
  });

  describe('Usage with esbuild', () => {
    it('Does nothing if zero entrypoints', async () => {
      const fn = vi.fn(({ contents }) => {
        return {
          contents,
        };
      });

      await build({
        write: false,
        format: 'esm',
        entryPoints: [],
        plugins: [modifyEntrypointsPlugin(fn)],
      });

      expect(fn).not.toHaveBeenCalled();
    });

    it('Can modify the contents of the entrypoint', async () => {
      const results = await build({
        write: false,
        format: 'esm',
        entryPoints: [resolve(import.meta.dirname, '../fixtures/test.js')],
        plugins: [
          modifyEntrypointsPlugin(
            ({ contents }) => {
              return {
                contents: `console.log('First');\n${contents}`,
              };
            },
            ({ contents, loader }) => {
              return {
                contents: `${contents}\nconsole.log('Last');`,
                loader: loader ?? 'default',
              };
            },
          ),
        ],
      });

      const text = results.outputFiles?.at(0)?.text.trim();

      expect(text?.startsWith('console.log("First");')).toBeTruthy();
      expect(text?.endsWith('console.log("Last");')).toBeTruthy();
    });

    it('Does not modify modules resolved with a kind other than entry-point', async () => {
      const entryPoint = resolve(import.meta.dirname, '../fixtures/with-import.js');

      const fn = vi.fn(({ contents }) => {
        return {
          contents: `console.log('Modified');\n${contents}`,
        };
      });

      const results = await build({
        write: false,
        bundle: true,
        format: 'esm',
        entryPoints: [entryPoint],
        plugins: [modifyEntrypointsPlugin(fn)],
      });

      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenCalledWith(expect.objectContaining({ path: entryPoint }));

      const text = results.outputFiles?.at(0)?.text ?? '';

      expect(text).toContain('Hello from an imported module');
      expect(text.match(/console\.log\("Modified"\)/g)).toHaveLength(1);
    });
  });
});
