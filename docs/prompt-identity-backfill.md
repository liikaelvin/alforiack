# 旧档案身份补填清单（prompt-layers）

> 稳定层只收**不可变生理事实**：生理性别 `sex`、种族 `race`、生理外貌 `appearance`（有则收）、创生日期 `bornAt`、创生年龄 `ageAtBirth`。  
> 名字 `name`、自称 `self_claim` 可改，**不进稳定身份**；对方信息未经确认，也不进。

## 现状

- 初始化界面有 `name/sex/race/ageAtBirth/bornAt` 等字段。
- 但旧运行目录只持久化 `dead-archive.json` 六项：
  `name/self_claim/birthday/user_name/user_gender/user_birth_month`。
- `sex/race/ageAtBirth` **没有落点**；`{blocks}.identity` 也不持久化。
- 因此旧档案的稳定身份卡默认为空，并在 `prompt-layers-wire` 里记一条 gap，不拿名字冒充。

## 新档案

`POST /init/archive` 已自动写：

```json
{
  "schema": "stable-identity/v1",
  "source": "init/archive blocks.identity",
  "fields": {
    "sex": "女",
    "race": "精灵",
    "appearance": "（可空）",
    "bornAt": "2006-03-04",
    "ageAtBirth": "20 岁"
  }
}
```

落点：运行目录的 `identity.json`
（产品：`product/app/runtime/identity.json`；沙盒：`_tmp/<run>/app/runtime/identity.json`）。

## 旧档案补填

如果旧档案要启用稳定身份卡，需要所有者在**对应运行目录**手工补：

1. 在 `app/runtime/identity.json` 写上面的结构；
2. `sex/race/bornAt` 必须有值；`appearance/ageAtBirth` 可空；
3. 不要写 `name/self_claim/user_*`（这些不是稳定身份）；
4. 不补就保持空：分层器会记 gap，旧路不受影响。

## 验证

```bash
# 类型 + 纯夹具
./product/desktop/runtime/node.exe app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
./product/desktop/runtime/node.exe app/scripts/check-stable-identity.mjs

# 用测试运行目录预览
./product/desktop/runtime/node.exe app/scripts/preview-prompt-layers.mjs _tmp/prompt-test-runtime
```

预览里应出现：

```
【身份卡】
生理性别：女
种族：精灵
创生日期：2006-03-04
创生年龄：20 岁
```

没补时，稳定层不出现身份卡，`gaps` 里有“无 identity.json 或没有不可变字段（旧档案需补填；不拿 name/self_claim 冒充）”。

## 边界

- 不凭空补 `sex/race`；
- 不把 `name/self_claim` 当稳定身份；
- 不把对方信息当客观事实；
- 不改 live 档案，除非所有者明确给值并授权。
