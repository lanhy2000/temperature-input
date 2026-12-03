# AGENTS.md — AI 协作开发指引

面向在本仓库工作的 AI 编码助手与新协作者的项目约定。Multica 平台会在其工作区单独注入运行时说明，本文件只描述**项目本身**。

## 项目概览

- 零依赖原生 JS 体温录入插件：方块点选（整数位 36–39 + 小数位 0–9）与文本框双通道输入；
- `temperature-input.js` 为 UMD 模块，模型/视图分离：`TemperatureInputModel`（纯状态机）+ `TemperatureInput`（视图控制器）；
- `temperature-input.css` 使用 BEM 风格前缀（`temperature-input__`）与 CSS 变量主题（`--ti-*`）；
- 国际化：`I18N` 对象内置 zh-CN / en 语言包，`resolveLocale` 解析 `locale` 选项；
- 远端：`origin` = Gitee（主仓库），`github` = GitHub Pages 演示托管。**每次改动需推送两个远端**：`git push origin main && git push github main`。

## 常用命令

- `npm test` — 模型单元测试（node --test）；
- 浏览器交互测试：headless Chrome 打开 `test/browser.test.html`，从 `document.body.dataset.status`（passed/failed）与 `data-failures` 读取结果；
- 弹框双字段场景回归：`test/modal-scenario.html`，同样读取 dataset；
- 发布包：`tar -a -cf temperature-input-plugin.zip …`（系统 bsdtar，勿用 Compress-Archive，会产生 `\` 路径分隔符）。

## 关键机制（改动前必读，均有测试保护）

1. **焦点守卫**：编辑态键盘按键（数字/小数点/删除/撤销/重做）通过 `_preventFocusLoss` 注册 `pointerdown` + `mousedown` 双事件 `preventDefault`，防止点击按键导致输入框失焦退出编辑态；
2. **blur 延迟一拍**：部分手机内核 `preventDefault` 不生效，blur 处理器用 `setTimeout(0)` 检查 `document.activeElement`——按键 click 已把焦点拉回则保持编辑态。**勿改回同步处理**，否则连续输入中断；
3. **编辑会话**：聚焦开启会话、失焦结束；会话内 `setValue` 不逐字入历史，`endEditSession` 只记一次完整温度；会话内撤销一步回到会话起点；
4. **测试是异步的**：`browser.test.html` 运行器顺序 `await`，涉及失焦的断言前必须 `await flushBlur()`；
5. **测试确定性**：`setup()` 固定 `locale: "zh-CN"`——headless 浏览器语言是 en-US，省略 locale 会让 aria 标签变英文、选择器失效；
6. **布局红线**：移动端 ≤560px 断点，小数列必须 `minmax(0, 1fr)` 可收缩、键高统一 38px 对齐。改动布局后用 320/340/430px 容器宽度回归验证（0 溢出、行对齐）。

## 约定

- **零依赖**：不引入任何 npm 运行时依赖与第三方 UI 库；
- 版本号同步两处：`package.json` 的 `version` 与 `temperature-input.js` 顶部的 `VERSION`（运行时暴露为 `TemperatureInput.version`）；
- 行为或文案变化后同步更新 `README.md` 与 `README.en.md`（双语）；
- 提交信息使用中文描述行为变化；默认中文交流。
