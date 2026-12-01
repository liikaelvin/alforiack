/**
 * store.ts —— 存储端口(**按域分方法,不给泛 `get/set`**)
 *
 * **只声明,不实现。** 依据:`施工决策.md` §六 端口正典表(`Store` 一行):
 * > **★ 按域分方法,不给泛 `get/set`** —— 域至少四个:`archive` · `longTerm` · `cache` · `worldAnchor`。
 * > **理由:泛 `get/set` 会让 core 里的域名字符串到处漏,而域是架构概念,不是配置。**
 */
/**
 * 存储端口。
 *
 * ## ★ 为什么每个域一个方法,而不是 `get(domain, key)`
 * **`domain` 一旦变成字符串参数,它就变成了配置** —— 而它是**架构概念**
 * (三部分 + 世界锚点,见 `三部分架构.md`)。**泛 `get/set` 会让域名字符串漏到 core 各处**,
 * 于是"哪一层能读写哪个域"这条边界就不再由类型保护。
 *
 * ⚠️ **两处如实标注的待定**:
 * 1. **每个域里存什么形状** —— 文档给了三部分(`档案` / `长期记忆` / `缓存`)与**世界锚点**,
 *    但**没有给每个域的读写方法签名**;
 * 2. **加密** —— `三部分架构.md` 提到日记的**独立加密存储**,而"加密是哪一侧的事"
 *    (端口还是 core)**文档未给**。
 *
 * ⇒ 所以下面只声明**四个域的存在**与**读/写这一对动作**;
 * **具体的载荷类型与签名待裁,不要照它建实现。**
 */
export interface Store {
    /** **档案**(只读配置:「她是谁」)。依据:`三部分架构.md` —— 档案只有管理员能改,入口在重编译。 */
    readArchive(): Promise<unknown>;
    /** **长期记忆**(三部分②)。 */
    readLongTerm(): Promise<unknown>;
    writeLongTerm(value: unknown): Promise<void>;
    /** **缓存**(三部分③,意识场)。 */
    readCache(): Promise<unknown>;
    writeCache(value: unknown): Promise<void>;
    /** **世界锚点**(唯一上游是时钟;见 `世界系统.md` §五「锚点 + 时间种子的纯函数」)。 */
    readWorldAnchor(): Promise<unknown>;
    writeWorldAnchor(value: unknown): Promise<void>;
}
