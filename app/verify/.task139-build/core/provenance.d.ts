/**
 * core/provenance.ts —— **团队自造名与注入形态的集中声明**(task-61;只声明一次)
 *
 * ## 一 · 十个**暴露在产出里**的团队自造字段名
 * 依据:`team/terminology-alignment.md` §4(逐项核对表)与 task-61 第三条。
 * 口径:**文档确实没规定代码变量名**,但这十个名字**出现在产出里,就成了产出契约** ⇒
 * **集中声明一次即够**(不逐项打「未载」标注 —— 那是形式主义,见 L-63)。
 *
 * ## 二 · 权威写法(已对齐)
 * - `address_terms` → **称呼词表**;`notice_whitelist` → **抓取白名单**
 *   (`team/terminology-alignment.md` §4 #5／#6、§5 P1;内部标识符保留,映射见
 *   `./compile/chain.js` 的 `BLOCK_TERMS`);
 * - **称呼三路选择器**:值＝「**默认／直呼／防御式**」(权威选项名,§3);
 *   **旧的 `1|2|3` 已废除**。
 *
 * ## 三 · 注入形态版本(C 段影响)
 * 选择器值改形 ⇒ **注入文本形态已变**。既有 C 段证据**仍有效**(效应来自五个连续量与键名),
 * 但**将来的对照必须用新形态重跑并重新登记**。
 */
/** **集中声明(只此一处)**:以下字段名为**团队自造 · 文档未载**。 */
export declare const TEAM_INVENTED_FIELDS_NOTE: string;
/** 注入文本形态版本(选择器改形后)。 */
/** **注入形态的版本 id**(供落盘与对接;**判等请用这个字段**)。 */
export declare const INJECTION_FORM_ID = "injection-form-v2";
/** 注入文本形态版本(选择器改形后;长文说明,判等请用 `INJECTION_FORM_ID`)。 */
export declare const INJECTION_FORM_VERSION = "injection-form-v2(\u79F0\u547C\u9009\u62E9\u5668\uFF1D\u9ED8\u8BA4\uFF0F\u76F4\u547C\uFF0F\u9632\u5FA1\u5F0F;v1 \u4E3A\u5E8F\u53F7 1|2|3,\u5DF2\u5E9F\u9664)";
/** C 段影响的说明(与结论同读)。 */
export declare const C_SECTION_IMPACT_NOTE: string;
