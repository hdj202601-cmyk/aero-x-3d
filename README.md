<div align="center">

# ✈️ AERO-X 3.1 · 流光

**打开浏览器即玩的 3D 航空机库、涂装工坊与群岛飞行沙盒**

[![Three.js](https://img.shields.io/badge/Three.js-r187-black?logo=three.js)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Version](https://img.shields.io/badge/version-3.1.0-ff7a18)](https://github.com/hdj202601-cmyk/aero-x-3d/releases)
[![GitHub Pages](https://img.shields.io/badge/GitHub_Pages-在线畅玩-2ea44f?logo=github)](https://hdj202601-cmyk.github.io/aero-x-3d/)

<br />

[![立即在线试玩](https://img.shields.io/badge/🎮_立即在线试玩-点击启动-ff6b35?style=for-the-badge)](https://hdj202601-cmyk.github.io/aero-x-3d/)
&nbsp;&nbsp;
[![下载离线单文件版](https://img.shields.io/badge/📦_离线单文件版-Releases_下载-1f6feb?style=for-the-badge)](https://github.com/hdj202601-cmyk/aero-x-3d/releases/latest)

<br />

![AERO-X 3.1 实机飞行演示](screenshots/demo.gif)

</div>

> [!TIP]
> 推荐使用电脑端 **Chrome** 或 **Edge**（开启硬件加速 / WebGL 2）访问。除了在线畅玩，也可以在右侧 **Releases** 下载 `AERO-X-3.1-offline.html`，断网双击单个 HTML 文件即可运行！

---

## 🖼️ 实机画面预览

<table>
  <tr>
    <td width="50%">
      <img src="screenshots/hangar.jpg" alt="3D 航空机库" />
      <p align="center"><b>🏠 03 号交互式 3D 航空机库（全机 / 座舱 / 机翼 / 机尾特写）</b></p>
    </td>
    <td width="50%">
      <img src="screenshots/paint-workshop.jpg" alt="涂装工坊" />
      <p align="center"><b>🎨 涂装工坊（自定义主色 / 副色 / 饰条 + 两位机身编号）</b></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="screenshots/cockpit.jpg" alt="定制 3D 座舱仪表台" />
      <p align="center"><b>🕹️ 专属 3D 座舱第一视角与实时动态航电仪表</b></p>
    </td>
    <td width="50%">
      <img src="screenshots/flight.jpg" alt="群岛巡航与编队" />
      <p align="center"><b>🏝️ 群岛跨海航线巡航与全编队同步个人涂装</b></p>
    </td>
  </tr>
</table>

---

## ✨ 3.1「流光」升级亮点

- 🆕 **全新 6 号机 NX-7「流光」双尾撑竞速机**：流线双尾撑推进式气动布局，配备碳纤维运动仪表台，支持群岛自由竞速飞行。
- 🏠 **交互式 3D 航空机库**：支持鼠标拖拽旋转、滚轮缩放、双击复位，一键切换 **全机 / 座舱 / 机翼 / 机尾** 镜头与自动环绕展示；点击 **「动作展示」** 可近距离观察螺旋桨、控制翼面与可变后掠翼扫掠机构。
- 🎨 **涂装工坊与全编队同步**：按 `E` 打开涂装工坊，自由定制**主色、副色、饰条色**及**两位机身编号**（如 `86`），支持本地持久化保存，且个人配色与编号实时同步至整个飞行编队。
- 🕹️ **差异化 3D 座舱仪表**：`NX-7` 搭载运动数字/指针混合仪表台，`A-929` 采用宽幅分窗多发客机面板，`EX-X` 配备复古机械指针表盘。
- 🌦️ **四套天气与三档画质**：支持 **晴空 / 晚霞 / 星夜 / 雷暴** 实时切换，右上角提供 **流畅 / 均衡 / 精细** 三档渲染画质并自动记忆偏好。
- 📦 **离线单文件打包 (`portable.mjs`)**：一键将全部脚本、样式与 3D 逻辑内联生成单个 `.html` 离线文件，双击即玩。

---

## 🛩️ 六大可选机型（按键 `1` ~ `6`）

| 编号 | 代号 | 机型名称 | 机体与座舱特色 |
| :---: | --- | --- | --- |
| `1` | **J-X** | 逐光 · 双发喷气机 | 重型隐身气动外形、矢量尾喷口与战斗机平显座舱 |
| `2` | **VF-88** | 游隼 · 可变后掠翼 | 机库与飞行中均可观察无级可变后掠翼动态扫掠 |
| `3` | **HX-6** | 暗星 · 试验飞行器 | 无尾三角翼高超音速构型与等离子流光尾焰 |
| `4` | **A-929** | 远洋 · 四发宽体客机 | 翼下四台涡扇叶轮旋转发动机、分窗宽幅四发仪表盘 |
| `5` | **EX-X** | 流星 · 螺旋桨特技机 | 高转速四叶螺旋桨与复古机械指针仪表台 |
| `6` | **NX-7** | 流光 · 双尾撑竞速机 | **3.1 主打新机**，双尾撑推进桨构型 + 橙黑碳纤运动仪表台 |

---

<details>
<summary><b>⌨️ 点击展开完整键盘与鼠标操作表</b></summary>

<br />

- **机库检视**：鼠标左键拖动旋转、滚轮缩放、双击画面复位视角。
- **飞行接管**：进入飞行后默认沿群岛航线自动巡航；按 **方向键** 即可手动接管飞行，按 `P` 重新切回自动巡航。

| 按键 | 功能 | 按键 | 功能 |
| :---: | --- | :---: | --- |
| `1` – `6` | 切换六大机型 | `E` | 打开涂装工坊（机库内） |
| `V` | 切换五套预设涂装 | `C` | 循环切换六种相机视角 |
| `N` | 翼侧近景 / 尾追视角快速切换 | `G` | 起落架收放动画 |
| `Shift` / `Ctrl` | 手动飞行时增加 / 降低油门 | `P` | 自动巡航开关 |
| `U` | 切换编队队形 | `T` | 切换拉烟效果 |
| `Tab` | 展开 / 收起飞行菜单 | `Z` | 暂停 / 继续 |
| `H` | 隐藏 UI 界面（纯净观景） | `I` | 一键拍摄保存 PNG 截图 |
| `M` | 环境与机械音效开关 | `Esc` | 关闭面板 / 恢复界面 / 返回机库 |

</details>

---

## 💻 本地开发与构建

```bash
git clone https://github.com/hdj202601-cmyk/aero-x-3d.git
cd aero-x-3d
npm ci
npm run dev
```

执行打包会同时生成在线部署目录 `dist/` 与可双击直接运行的离线单文件 `AERO-X 3.1.html`：

```bash
npm run build
```

## 🛠️ 项目结构

```text
src/
├── main.js           # 主循环、状态管理、UI 与快捷键调度
├── hangar.js         # 03 号 3D 航空机库场景、镜头与动作展示
├── studio.js         # 机库界面、机型卡片与画质/天气控制
├── designer.js       # 涂装工坊（主副色、饰条、机身编号定制与持久化）
├── airframeArt.js    # 程序化机身涂装纹理与编号绘制
├── racer.js          # 3.1 新机 NX-7「流光」双尾撑竞速机建模
├── aircraft.js       # J-X / VF-88 / HX-6 / A-929 / EX-X 机体建模
├── cabin.js          # 3D 第一视角座舱结构
├── cabinEditions.js  # 各机型定制航电仪表盘动态绘制
├── flightMotion.js   # 飞行姿态动力学与平滑控制
├── cruise.js         # 群岛巡航航线引导
├── scenery.js        # 岛屿、机场跑道与跨海大桥场景细节
├── world.js          # 地形、海面、天空与四套天气环境
├── wingmen.js        # 编队飞行与涂装同步
├── combat.js         # 特效与交互拓展模块
├── antialias.js      # 多档画质与抗锯齿渲染管线
└── audio.js          # Web Audio 实时引擎与机械音效合成
```

---

<div align="center">
  <sub>如果觉得好玩，欢迎点右上角 ⭐ <b>Star</b> 支持一下！</sub>
</div>
