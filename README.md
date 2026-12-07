# 心屿 · Xinyu

一个温柔、私密的 AI 心灵陪伴桌面应用。用 Electron + React 构建，支持任何 OpenAI 兼容的流式聊天接口。

![心屿欢迎页](preview/welcome.png)

## 它是什么

心屿不是一个急着给答案的 AI，而是一个愿意先听你把话说完的地方。

- **陪伴式对话**：日常闲聊、情绪梳理、压力与关系困扰，都可以慢慢说。
- **流式回复**：边生成边显示，可随时停止；支持重新回应。
- **本地会话**：聊天记录以 JSON 保存在本机，可搜索、重命名、删除、导出。
- **加密 API Key**：使用操作系统安全存储（Windows DPAPI / Electron `safeStorage`）加密，界面永不回显完整密钥。
- **心情日记**：每天记录 1–5 分心情、情绪标签和一段文字，查看最近 14 天变化。
- **呼吸放松**：4-4-6 舒缓呼吸，5 轮引导，可暂停。
- **安全支持**：识别可能的自伤风险时，温和显示求助提示，提供 12356、120、110 等真实支持渠道。
- **明暗主题**：浅色、深色、跟随系统；首屏无主题闪烁。

![对话界面](preview/chat.png)

## 下载与使用

Windows 10/11 x64 免安装版本：

- GitHub Releases 里的 `Xinyu-1.0.2-Fixed-win-x64.zip`（约 146 MB，主要体积是 Electron 运行时）
- 压缩包不包含任何 API Key，也不包含开发者或用户数据

使用方法：

1. 把 ZIP 完整解压到一个普通目录，建议纯英文路径，例如 `D:\Apps\Xinyu`。
2. 双击 **`Xinyu.exe`**，等待 2～10 秒。
3. 不要双击 `Xinyu-Runtime.exe`，它是底层运行时，需要启动参数。
4. 可选：运行 `Create-Shortcut.cmd`，在桌面创建「心屿」快捷方式。

首次使用：

1. 打开心屿。
2. 点击侧边栏的 **设置**，进入 **模型服务**。
3. 选择服务商预设，或填写自定义的 Base URL 与模型名称。
4. 填入自己的 API Key，点 **测试连接**，成功后 **保存设置**。
5. 回到对话，开始说话。

> 构建产物未做商业代码签名，Windows SmartScreen 可能提示“未知发布者”。这是正常的，选择“更多信息 → 仍要运行”即可。公司或学校电脑的安全软件也可能拦截未签名程序。

### 发给别人时要知道

- 每个人需要填写**自己的 API Key**，ZIP 里没有可用密钥。
- 对话、心情和应用设置只保存在各自电脑的 `%APPDATA%\Xinyu`。
- 建议完整解压后再运行，不要在压缩包预览窗口里直接双击。
- 建议解压到纯英文路径，避免个别 Windows 环境对非 ASCII 路径的兼容问题。
- 如果对方无法启动，让 TA 运行 `Diagnose-Xinyu.cmd`，把窗口输出发回来。

### 为什么启动参数比较特殊

当前分发包针对部分 Windows 环境做了兼容处理：

- Chromium 在中文用户数据路径 `%APPDATA%\心屿` 下可能启动前原生崩溃；应用固定改用 `%APPDATA%\Xinyu`。
- Electron 默认沙箱在部分系统上会触发 `0x80000003`；原生启动器 `Xinyu.exe` 会自动传入 `--no-sandbox --disable-gpu`。
- 应用同时关闭了硬件加速。

聊天、流式回复、心情记录等功能不受影响，只影响界面动画的 GPU 加速。`--no-sandbox` 会降低 Chromium 的进程隔离强度，因此请只运行来自本仓库/本 Release 的包。

### 如果无法启动

1. 双击 `Start-Xinyu.cmd`。
2. 仍然不行，双击 `Diagnose-Xinyu.cmd`，它会在同目录生成 `startup.log` 并显示退出码。
3. 日志也会写到 `%APPDATA%\Xinyu\startup.log`。

## 支持的 API

心屿使用 OpenAI Chat Completions 格式，请求 `${Base URL}/chat/completions`，并把返回内容按 SSE 流式读取。

| 服务 | Base URL 示例 | 模型示例 |
| --- | --- | --- |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat` |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| 阿里云百炼 | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-plus` |
| Kimi | `https://api.moonshot.cn/v1` | `moonshot-v1-8k` |
| 硅基流动 | `https://api.siliconflow.cn/v1` | `deepseek-ai/DeepSeek-V3` |
| 自定义 | 你的兼容网关地址 | 你的模型名 |

说明：

- Base URL 填到 `/v1` 即可，心屿会自动补 `/chat/completions`；也可以直接填完整的 `/chat/completions` 地址。
- 自建网关如果不需要鉴权，可以填一个占位 Key（如 `local`）。
- 目前只适配 OpenAI Chat Completions 兼容协议，不直接支持 Anthropic、Gemini 等原生协议；可以通过兼容网关接入。

## 开发

要求 Node.js 22+、Windows x64。

```bash
npm install
npm run dev          # Electron 开发模式
npm run typecheck    # TypeScript 检查
npm run build        # 构建主进程、预加载和渲染层
npm run test:main    # 本地模拟 API 测试：加密、设置、流式解析、持久化
npm run preview:web  # 只预览界面，不启动 Electron
```

发布版不是用 electron-builder 的 asar 包装生成的，而是：

- 使用 Electron 44.7.0 原始运行时
- 把 `out/` 放进 `resources/app/out/`
- 用 `build/Launcher.cs` 编译出双击启动器 `Xinyu.exe`
- 启动器自动传入 `--no-sandbox --disable-gpu`，并调用 `Xinyu-Runtime.exe`

兼容分发包使用上述原始运行时布局，因为在本机上 electron-builder 修改后的可执行文件会触发 Electron 原生崩溃；源码中保留了 `build/Launcher.cs` 和启动脚本，方便复现同样的便携目录。

只预览界面（浏览器，不启动 Electron）：

```bash
npm run preview:web
# 打开 http://127.0.0.1:5174/?demo=1
# 可加 &view=welcome / settings / mood / breathing / crisis / theme=dark
```

## 数据与隐私

- 打包后数据位于 `%APPDATA%\Xinyu\`：
  - `conversations.json`：会话与心情记录。
  - `settings.json`：模型配置和加密后的 API Key。
  - `startup.log`：最近一次启动的诊断日志。
- 界面不直接接触 API Key；密钥只在 Electron 主进程中解密，用于直接请求你配置的模型服务。
- 对话不经过心屿的中转服务器。消息会发送给你选择的模型服务商，受该服务商的隐私政策约束。
- 设置中可以导出全部数据为 JSON，或清空本地数据。

## 安全边界

心屿不是医疗器械，也不是持证心理咨询、诊断或急救服务，不能替代专业帮助。

如果出现自伤、自杀或伤人风险，请优先确保当下安全，联系身边可信任的人，并拨打：

- 全国心理援助热线 **12356**
- 急救 **120**
- 报警 **110**

如果你不在中国大陆，请联系当地急救电话或心理危机热线。

## 项目结构

```text
src/
  main/index.ts          主进程：窗口、加密设置、API 请求、流式解析、本地存储
  preload/index.ts       安全桥接：contextBridge 暴露最小 API
  shared/types.ts        主进程与渲染层共享类型
  renderer/
    index.html
    public/theme-init.js 首屏主题初始化
    src/
      App.tsx            应用状态与核心流程
      components/        聊天、设置、心情、呼吸、危机支持等界面
      lib/               工具、浏览器预览 mock、演示数据
scripts/
  test-main.cjs          主进程集成测试（模拟 Electron + 本地 SSE 服务）
  make_icon.py           生成应用图标
build/
  Launcher.cs            双击启动器：自动传入兼容参数并启动运行时
  icon.png / icon.ico    应用图标
preview/                 界面预览图
```

## 发布与 GitHub

发布包约 146 MB，超过 GitHub 普通文件 100 MB 限制，因此：

- **不要把 ZIP 提交到 Git 仓库**（`.gitignore` 已忽略 `release/`）。
- 把 ZIP 上传到 GitHub 的 **Releases** 附件。

源码仓库包含应用的全部源代码、构建配置、测试、图标源文件和界面预览，不包含任何用户数据或 API Key。

## 许可证

本项目代码使用 MIT License，见 [LICENSE](LICENSE)。

- Electron / Chromium 及其运行时文件保留各自许可证，ZIP 中附有 `LICENSE` 与 `LICENSES.chromium.html`。
- React、React Markdown、Lucide 等依赖保留各自开源许可证。

## 版本

v1.0.2 · 2026
