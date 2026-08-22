// 模型构建测试:验证每个网页模型可构建、有几何、面数在预算内
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildApple } from '../src/models/apple.js';
import { buildTiananmen } from '../src/models/tiananmen.js';
import { buildMaodieCat } from '../src/models/maodie_cat.js';
import { buildIronCross } from '../src/models/iron_cross.js';
import { buildMedalOfRepublic } from '../src/models/medal_of_republic.js';
import { triangleCount } from '../src/models/shared.js';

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
