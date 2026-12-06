// 模型构建测试:验证多资产注册表配置完整，以及历史网页模型可构建、有几何、面数在预算内
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { buildApple } from '../src/models/apple.js';
import { buildTiananmen } from '../src/models/tiananmen.js';
import { buildMaodieCat } from '../src/models/maodie_cat.js';
import { buildIronCross } from '../src/models/iron_cross.js';
import { buildMedalOfRepublic } from '../src/models/medal_of_republic.js';
import { triangleCount } from '../src/models/shared.js';

const ROOT = new URL('..', import.meta.url);

test('models/index.json 多资产注册表与模型配置有效', () => {
  const registry = JSON.parse(
    readFileSync(new URL('models/index.json', ROOT), 'utf8'),
  );
  assert.ok(Array.isArray(registry.models) && registry.models.length > 0);
  const ids = new Set();
  for (const entry of registry.models) {
    assert.ok(entry.id && !ids.has(entry.id), `重复或缺失的模型 ID: ${entry.id}`);
    ids.add(entry.id);
    assert.ok(existsSync(new URL(entry.config, ROOT)), `缺少配置文件: ${entry.config}`);
    assert.ok(existsSync(new URL(entry.script, ROOT)), `缺少建模脚本: ${entry.script}`);
    const config = JSON.parse(readFileSync(new URL(entry.config, ROOT), 'utf8'));
    assert.equal(config.id, entry.id);
    assert.ok(config.version && config.name);
    assert.ok(config.triangleBudget > 0 && config.materialBudget > 0);
  }
  assert.ok(ids.has(registry.defaultModel), 'defaultModel 必须在 models 列表中');
});

const MODELS = [
  ['苹果', buildApple],
  ['天安门', buildTiananmen],
  ['耄耋橘猫', buildMaodieCat],
  ['铁十字勋章', buildIronCross],
  ['共和国勋章', buildMedalOfRepublic],
];

for (const [name, build] of MODELS) {
  test(`${name}: 可构建且三角面在预算内`, () => {
    const group = build();
    const count = triangleCount(group);
    assert.ok(count > 0, `${name} 没有三角面`);
    assert.ok(count < 100_000, `${name} 三角面 ${count} 超出预算`);
  });

  test(`${name}: 全部网格具名且材质非空`, () => {
    const group = build();
    let meshCount = 0;
    group.traverse((child) => {
      if (!child.isMesh) return;
      meshCount += 1;
      assert.ok(child.name, `${name} 存在未命名网格`);
      assert.ok(child.material, `${name} ${child.name} 缺少材质`);
    });
    assert.ok(meshCount > 0, `${name} 没有任何网格`);
  });
}
