/**
 * Optional real 0.3 adapter contract test: point DSH_03_PI_AI_PATH to the
 * installed @deepseek-ai/dsh-llm-pi-ai package directory. The regular suite
 * remains runnable against the repository's 0.2 development dependencies.
 */
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createWorkBuddy2ApiAdapter } from '../src/adapter.ts'
import type { CatalogModel } from '../src/catalog.ts'

const hostPath = process.env.DSH_03_PI_AI_PATH

describe.skipIf(!hostPath)('installed DSH 0.3 pi-ai adapter boundary', () => {
  it('resolves both routes and computes finite per-image targets using the actual 0.3 implementation', async () => {
    const { PiAiAdapter } = await import(/* @vite-ignore */ pathToFileURL(join(hostPath!, 'lib/index.js')).href)
    const model: CatalogModel = {
      id: 'cn:image', name: 'Image', region: 'cn', contextLength: 128_000,
      maxOutputTokens: 4096, declaredEfforts: [], efforts: [],
      canDisableThinking: false, supportsImages: true, supportsReasoning: false,
      onlyReasoning: false, tags: [], enabled: true,
    }
    const plugin = createWorkBuddy2ApiAdapter({
      catalog: () => [model, { ...model, id: 'global:image', region: 'global' }],
      v1BaseUrl: () => 'http://127.0.0.1:7863/v1',
      apiKey: () => 'k', hidden: () => [],
    })
    // Reuse the plugin's *actual* configuration, including its profiles and
    // pinned pi-ai provider, but exercise the host's 0.3 PiAiAdapter methods.
    const config = (plugin.adapter as unknown as { config: ConstructorParameters<typeof PiAiAdapter>[0] }).config
    const host = new PiAiAdapter(config)
    expect((await host.listModels('workbuddy2api')).map((item: { id: string }) => item.id)).toContain('cn:image')
    for (const route of plugin.providers) {
      const target = host.imageRequestTarget(route.id, `${route.region}:image`, {
        attachmentId: 'test', mediaType: 'image/png', bytes: 100, width: 100, height: 100,
      })
      // floor(20 MiB / 20 / 4) * 3 = 786432 raw bytes, below the 1 MiB cap.
      expect(target).toMatchObject({ maxImageBytes: 786_432, imageTargetBytes: 786_432 })
      expect(Number.isFinite(target.maxImageBytes)).toBe(true)
    }
  })
})
