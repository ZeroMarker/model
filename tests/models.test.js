// 模型注册表与配置校验：确保多资产配置结构合法、来源脚本/输入路径完整
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url);
const VALID_SOURCES = new Set(['blender-script', 'imported-mesh']);

test('models/index.json 多资产注册表与模型配置有效', () => {
  const registry = JSON.parse(
    readFileSync(new URL('models/index.json', ROOT), 'utf8'),
  );
  assert.ok(Array.isArray(registry.models) && registry.models.length > 0);
  const ids = new Set();

  for (const entry of registry.models) {
    assert.ok(entry.id && !ids.has(entry.id), `重复或缺失的模型 ID: ${entry.id}`);
    ids.add(entry.id);

    const source = entry.source ?? 'blender-script';
    assert.ok(
      VALID_SOURCES.has(source),
      `模型 ${entry.id} 的 source 无效: ${source}`,
    );

    assert.ok(
      entry.config && existsSync(new URL(entry.config, ROOT)),
      `缺少配置文件: ${entry.config}`,
    );

    if (source === 'blender-script') {
      assert.ok(
        entry.script && existsSync(new URL(entry.script, ROOT)),
        `缺少建模脚本: ${entry.script}`,
      );
    } else if (source === 'imported-mesh') {
      assert.ok(
        entry.input && existsSync(new URL(entry.input, ROOT)),
        `缺少导入网格输入文件: ${entry.input}`,
      );
      const cleanupScript = entry.script ?? 'blender/cleanup.py';
      assert.ok(
        existsSync(new URL(cleanupScript, ROOT)),
        `缺少后处理脚本: ${cleanupScript}`,
      );
    }

    const config = JSON.parse(readFileSync(new URL(entry.config, ROOT), 'utf8'));
    assert.equal(config.id, entry.id);
    assert.ok(config.version && config.name, `模型 ${entry.id} 缺少 version 或 name`);
    assert.ok(
      config.triangleBudget > 0 && config.materialBudget > 0,
      `模型 ${entry.id} 预算必须为正整数`,
    );
  }

  assert.ok(ids.has(registry.defaultModel), 'defaultModel 必须在 models 列表中');
});
