# 素材来源与许可证

本项目所有运行时美术/字体文件均内置在仓库中，不引用外部 CDN。游戏默认离线可用。
角色、UI 图标、交互图钉和程序化像素小人由代码绘制，不依赖第三方角色素材。

## 1. Kenney Roguelike/RPG pack（1,700+ tiles）

| 项目 | 内容 |
|---|---|
| 作者 | Kenney Vleugels（with help by Lynn Evers） |
| 来源页 | https://opengameart.org/content/roguelikerpg-pack-1700-tiles |
| 作者站点 | https://kenney.nl/ |
| 许可证 | CC0 1.0（Creative Commons Zero） |
| 许可证文本 | https://creativecommons.org/publicdomain/zero/1.0/ |
| 下载日期 | 2026-12-09 |
| 仓库内许可证副本 | `src/game/assets/licenses/kenney-roguelike-license.txt` |
| 构建产物许可证副本 | `public/assets/licenses/kenney-roguelike-license.txt`（会复制到 `dist/assets/licenses/` 并进入离线缓存） |

### 实际使用的文件

| 文件 | 说明 |
|---|---|
| `src/game/assets/town.png` | 从 pack 的 `Map/sample_map.tmx` 裁剪 x=14,y=7,w=56,h=43（56×43 tiles），按 Ground/Overlay/Objects/Doors/Roof 图层绘制成的小镇地图（896×688 px，16px tile） |
| `src/game/assets/home.png` | 从 `Map/sample_indoor.tmx` 裁剪 x=7,y=8,w=22,h=16（22×16 tiles）绘制成的小屋室内地图（352×256 px） |

地图碰撞图在 `src/game/world.ts` 中由同一份裁剪图层（水面 + Objects/Doors/Roof）生成并固化；
不把整包 1,700+ 个 tile 都塞进产物。

### 署名

CC0 不要求署名。仍在此明确致谢：地图 tile 由 **Kenney (www.kenney.nl)** 制作，CC0 1.0。
如果你愿意，也可以在游戏关于页或 README 中保留这句致谢。

## 2. Fusion Pixel Font（12px monospaced, zh_hans）

| 项目 | 内容 |
|---|---|
| 项目 | Fusion Pixel Font（缝合像素字体） |
| 作者 | TakWolf 与贡献者 |
| 来源 | https://github.com/TakWolf/fusion-pixel-font |
| 发布版本 | 2026.11.10 |
| 下载地址 | https://github.com/TakWolf/fusion-pixel-font/releases/download/2026.11.10/fusion-pixel-font-12px-monospaced-ttf.woff2-v2026.11.10.zip |
| 许可证 | SIL Open Font License 1.1（OFL-1.1） |
| 许可证文本 | https://github.com/TakWolf/fusion-pixel-font/blob/master/LICENSE-OFL |
| 下载日期 | 2026-12-09 |
| 仓库内文件 | `src/game/fonts/fusion-pixel-12px-monospaced-zh_hans.woff2` |
| 仓库内许可证副本 | `src/game/fonts/OFL.txt` |
| 构建产物许可证副本 | `public/assets/fonts/OFL.txt`（会复制到 `dist/assets/fonts/` 并进入离线缓存） |

只取简体中文 12px 等宽字体文件；CSS `@font-face` 加载失败时自动回退到
`PingFang SC / monospace`，不影响游戏可玩性。

## 3. 未使用的备选素材

实现时还下载评估过 **Kenney 1-Bit Platformer Pack**（CC0，OpenGameArt：
https://opengameart.org/content/1-bit-platformer-pack），但它的 tile 偏平台跳跃/横版，
不适合俯视小镇，最终没有纳入仓库或产物。

## 4. 程序化内容

以下内容由 `src/game/renderer.ts`、`src/game/ui.ts` 和 `src/game/game.css` 直接用代码绘制/排版：

- 玩家与 NPC 的像素小人（4 方向、行走摆腿、退休老人配色）。
- 交互图钉、标签、相机跟随、阴影、暗角、场景淡入。
- HUD、开局面板、事件弹窗、结算卡、虚拟摇杆、移动端按钮。
- 没有任何从商业游戏里抠图或来源不明素材。
