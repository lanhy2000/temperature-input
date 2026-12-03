# temperature-input 体温录入插件

[中文](README.md) | [English](README.en.md)

零依赖的原生 JS 体温录入组件：方块点选（整数位 36–39、小数位 0–9）与文本框直接输入双通道，内置撤销/重做、范围校验（24.0–46.5℃）、无障碍标注与移动端适配。不依赖任何框架，可在原生页面、Vue、React 等环境中嵌入。

## 预览

移动端真机截图（选中 38.7 ℃ 的状态）：

<p>
  <img src="temperature-input-mobile.jpg" alt="移动端真机预览：体温 38.7，整数位 38 与小数位 7 高亮选中" width="300">
</p>

## 在线演示

**<https://lanhy2000.github.io/temperature-input/demo.html>**（GitHub Pages，push 后自动部署）

- 国内访问若较慢，可克隆或下载本仓库后用浏览器直接打开 `demo.html`（纯静态、零依赖，无需构建）；
- 本仓库同时发布于 Gitee：<https://gitee.com/bjfu_lhy_lanhy2000/temperature-input>

## 引入

```html
<link rel="stylesheet" href="temperature-input.css">
<script src="temperature-input.js"></script>
<div id="temperature"></div>
<script>
  const input = new TemperatureInput("#temperature", {
    value: "36.5",
    onChange: (detail) => console.log(detail.value)
  });
</script>
```

CommonJS 环境（打包器）同样可用：`const { TemperatureInput, TemperatureInputModel } = require("./temperature-input.js")`。

同一页面可挂载多个实例，DOM id、事件监听互不干扰。

## 选项

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | string | `""` | 初始值；格式非法自动置空，完整但超范围按 `invalidPolicy` 处理 |
| `locale` | `"zh-CN" \| "en" \| "auto"` | `"auto"` | 界面与无障碍文案语言；`auto` 按 `navigator.language` 自动选择（zh 前缀 → zh-CN，其余 → en），未知语言回退 zh-CN |
| `label` | string | `"体温"` | 输入框标签文本（也可经 `texts.label` 配置） |
| `placeholder` | string | `"可输入 24.0-46.5"` | 输入框占位文本，传空字符串可隐藏 |
| `invalidPolicy` | `"clear" \| "keep"` | `"clear"` | 完整值超范围时的处理：`clear` 立即清空并提示；`keep` 保留值、标红提示待修改，失焦仍未修正才清空 |
| `texts` | object | 见下文 | 自定义界面与无障碍文案，在当前语言包基础上浅合并覆盖 |
| `onChange` | function | — | 值变化回调，参数与自定义事件 `detail` 相同 |

`texts` 可覆盖的键及默认值（随 `locale` 语言包变化）：`label`（体温 / Temperature）、`placeholder`（可输入 24.0-46.5 / Enter 24.0-46.5）、`rangeError`（温度不合理，请输入 24.0-46.5℃ / Invalid temperature. Enter a value between 24.0 and 46.5 ℃）、`integerGroup`（整数位 / Integer part）、`decimalGroup`（小数位 / Decimal digit）、`keypadGroup`（数字键盘 / Numeric keypad）、`historyGroup`（录入历史 / Input history）、`undo`（撤销录入 / Undo entry）、`redo`（重做录入 / Redo entry）、`undoTitle`（撤销 / Undo）、`redoTitle`（重做 / Redo）、`delete`（删除 / Delete）、`integerKeyFormat`（`整数 {n}` / `Integer {n}`）、`decimalKeyFormat`（`小数 {n}` / `Decimal {n}`），格式串中 `{n}` 为占位符。

## 国际化

- 内置 `zh-CN`（简体中文）与 `en`（English）两个语言包，覆盖界面文案与全部无障碍标注；
- `locale: "auto"`（默认）按浏览器语言自动选择；显式传 `"zh-CN"` / `"en"` 强制指定，语言前缀亦可匹配（如 `en-GB` → en）；
- `texts` 选项在当前语言包基础上浅合并覆盖单个键，适合中英混排或品牌定制文案；
- 新增语言：在 `temperature-input.js` 的 `I18N` 对象中按现有键结构添加语言包即可，无需改动组件逻辑；运行时可通过 `plugin.locale` 读取解析后的语言。

## 实例方法（均可链式调用）

- `getValue()` — 当前值，如 `"36.5"`、中间态 `"36."`，空为 `""`
- `getNumber()` — 完整且在范围内的温度返回数值（如 `36.5`），其余返回 `null`
- `setValue(value)` — 外部赋值；完整值超范围时按 `invalidPolicy` 处理
- `undo()` / `redo()` — 撤销 / 重做
- `destroy()` — 解绑全部监听并清空挂载元素

`TemperatureInput.version` 为插件版本号，与 `package.json` 保持同步。

实例属性 `element`、`input`、`model` 可用于测试或扩展。

## 事件

值变化时在挂载元素上冒泡派发 `temperature-input:change`：

```js
detail = { value: "36.5", integer: 36, decimal: 5, source: "decimal" }
```

`source` 取值：`integer`、`decimal`（点选方块）、`keypad`、`delete`（编辑态键盘）、`input`（直接输入）、`blur`（失焦校验清空）、`undo`、`redo`、`api`（程序赋值）。

## 值规则

- 允许中间态：1–2 位整数、可选的小数点与 1 位小数（如 `36`、`36.`）；
- 完整值 `NN.N` 必须在 24.0–46.5 之间：默认策略（`invalidPolicy: "clear"`）立即清空并显示错误提示；`"keep"` 策略保留值、标红提示待修改，失焦时仍未修正才清空；
- 方块点选永远产出合法完整值：点选整数位默认补 `.5`（无选中小数位时），点选小数位默认使用整数 36；切换整数位保留当前小数位；
- 文本框失焦时若为完整超范围值同样清空提示（两种策略一致）。

## 撤销与重做

- 方块快捷录入：每次点击记录一步历史；
- 编辑会话（聚焦文本框后的数字键盘输入与直接输入）：整段输入视为一次录入，只在会话结束（失焦）时记为一次完整温度；会话内撤销一步回到会话起点，而非逐字符回退；
- 以不完整值（如 `36.`）结束的会话、与会话起点相同的结果不写入历史。

## 主题定制

在 `.temperature-input` 或其祖先上覆盖 CSS 变量即可换肤：

```css
.my-theme .temperature-input {
  --ti-accent: #0f766e;      /* 主色（选中、悬停） */
  --ti-accent-soft: #ccfbf1; /* 主色浅色（焦点环回退） */
  --ti-border: #94a3b8;      /* 边框 */
  --ti-text: #1c1917;        /* 文本 */
  --ti-surface: #fafaf9;     /* 按键/输入框背景 */
}
```

字体默认继承宿主页面（`font-family: inherit`），组件自动跟随页面深浅风格时只需覆盖以上变量。

## 交互与触控

- 所有按键带 `:active` 按压反馈，并关闭系统点击高亮（`-webkit-tap-highlight-color: transparent`），触屏上按下即有即时视觉响应；
- 按键命中区向四周外扩 3px（视觉尺寸不变），38px 键高的实际触控目标约 44px；320px 级小屏上键宽仍受 11 列布局限制，无法达到 44px 宽；
- 编辑态数字键盘沿用快捷态小数方块的两行布局（1-5 / 6-0），为有意取舍：跨模式空间记忆一致优先于电话式 3×4 惯例；
- 部分手机内核点击自绘按键会先触发输入框失焦：插件以 `pointerdown` + `mousedown` 双守卫阻止焦点转移，并对失焦做延迟一拍判定（按键 click 已把焦点拉回则保持编辑态），保证连续输入不中断。

## 无障碍

- 整数/小数分组带 `role="group"` 与中文标签，方块用 `aria-pressed` 表达选中；
- 错误提示 `role="alert"`，输入框通过 `aria-describedby`、`aria-invalid` 关联；
- 全键盘可操作，`inputMode="none"` 避免移动端唤起原生键盘与自绘键盘叠加；
- 焦点环对不支持 `color-mix()` 的浏览器提供实色回退。

## 浏览器支持

Chrome/Edge 88+、Firefox 89+、Safari 15+（依赖 CSS Grid 与 `aspect-ratio`）。

## 赞助

如果这个插件帮到了你，欢迎请作者喝杯茶 ☕

<p>
  <img src="docs/donate-wechat.jpg" alt="微信赞赏码：请作者喝杯茶" width="220">
  <img src="docs/donate-alipay.jpg" alt="支付宝收款码" width="220">
</p>

## 开发与测试

```
npm test                      # 模型单元测试（node --test）
test/browser.test.html        # 浏览器交互测试，打开页面自动运行并显示结果
```

## 版本与发布

- 版本号同步两处：`package.json` 的 `version` 与 `temperature-input.js` 顶部的 `VERSION` 常量（运行时暴露为 `TemperatureInput.version`）；
- 发布前运行 `npm test`，并打开 `test/browser.test.html` 确认交互测试全部通过；
- 打包使用系统自带的 bsdtar，保证压缩包内路径为标准 `/` 分隔符（避免 `Compress-Archive` 产生 `\` 导致 Linux 解压异常）：

  ```
  tar -a -cf temperature-input-plugin.zip demo.html package.json README.md README.en.md temperature-input.css temperature-input.js test
  ```
