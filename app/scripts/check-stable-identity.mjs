#!/usr/bin/env node
/** 初始化身份解析：只收不可变生理字段，name/self_claim/roles 不进稳定身份。 */
import assert from 'node:assert/strict';
import { stableIdentityOfBlocks } from '../dist/adapters/ui-api.js';

const fields = stableIdentityOfBlocks({
  identity: [
    '名字：蓝安安',
    '生理性别：女',
    '种族：精灵',
    '创生日期：2006-03-04',
    '创生年龄：20 岁',
    '社会身份／职业：图书管理员',
    '你怎么称呼TA：大肥鱼',
  ].join('\n'),
});
assert.deepEqual(fields, { sex: '女', race: '精灵', bornAt: '2006-03-04', ageAtBirth: '20 岁' });

// 没有不可变字段 ⇒ null，不拿 name 冒充
assert.equal(stableIdentityOfBlocks({ identity: '名字：只有名字' }), null);

// 外貌有独立区块才收；没给就不编
const withAppearance = stableIdentityOfBlocks({ identity: '生理性别：男\n种族：人类', appearance: '高个子，戴眼镜' });
assert.equal(withAppearance?.appearance, '高个子，戴眼镜');

console.log('check-stable-identity: PASS');
