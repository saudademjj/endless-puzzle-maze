<div align="center">

# 无尽迷塔 · Endless Sanctum

**零依赖、纯原生 HTML5 Canvas + Web Audio 写的 2D 像素逻辑解谜迷宫，打开浏览器就能玩。**

[English](README.md) · **简体中文**

[![在线试玩](https://img.shields.io/badge/在线试玩-saudade.me-f5b951?style=flat-square&labelColor=0F172A)](https://saudade.me/endless-puzzle-maze/)
[![Vanilla JS](https://img.shields.io/badge/技术栈-HTML5_Canvas_%2B_Web_Audio-28364d?style=flat-square)](https://github.com/saudademjj/endless-puzzle-maze)
[![Zero Dependencies](https://img.shields.io/badge/外部依赖-0-0D6B4E?style=flat-square&labelColor=0F172A)](https://github.com/saudademjj/endless-puzzle-maze)
[![MIT](https://img.shields.io/badge/MIT-0F172A?style=flat-square)](LICENSE)

**[点这里直接在线试玩](https://saudade.me/endless-puzzle-maze/)**

</div>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/preview-finale-f60.png" alt="第 60 层终章（虚空圣域）" />
      <br />
      <sub><strong>第 60 层终章（虚空圣域）</strong>：11×11 关卡，串联全部机关</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/preview-vault-echo.png" alt="第 15 层影偶秘室（熔铜地窖）" />
      <br />
      <sub><strong>第 15 层秘室（熔铜地窖）</strong>：左右镜像影偶协作与可选星核</sub>
    </td>
  </tr>
</table>

## 玩起来是什么样的

《无尽迷塔》是一款回合制 2D 像素解谜迷宫，画面全部用 16×16 纯色像素精灵绘制，音效由 Web Audio 实时合成，不依赖任何构建工具或第三方库。每一层随机生成的关卡都会先过一遍内置 BFS 求解器，确认有解再放出来。

- **机关互相联动**：木箱推下碎裂断桥可以填成新路，踩弹簧能越墙，进魔镜能跨岛，推到冰面上还能当急停挡板；扳拉杆不仅切蓝橙铁栅，还会把全场传送带反向；碰火盆点亮圣火后，踩进冰面会融化冰砖并立刻停住；影偶与主角左右镜像同步移动，可以隔墙踩压板、点火盆、拿钥匙。
- **手工关卡 + 程序化深塔**：前 12 层无字序章边玩边认机关，F15 到 F60 每隔 3 层有一座手工设计的秘室（共 16 座），其余深塔楼层由 16 套 4×4 房间模组拼成，按 6 套主题配色和配乐递进。
- **可选星核**：序章、秘室和深塔都藏着额外星核，每一颗都经过求解器校验可达。
- **迷雾与卡关提示**：重开本层（`R`）会保留已经探出来的地形轮廓；卡关时按 `H` 第 1 次给下一步方向和思路，第 2 次标出前 3 步路线；走成死局时会提示一键撤回最近的活路。

## 六种模式

| 模式 | 玩法 |
| :--- | :--- |
| **无尽迷塔** | 12 层序章 + 16 座手工秘室 + 无限深塔，支持 60 层星图跳层和换种子 |
| **极速连破** | 180 秒限时连闯，通关加时（`+12 / +15 / +18 秒`），12 秒内无提示通关额外奖 `+4 秒` |
| **铁人深渊** | 全图明棋、限定步数、一命深入，禁用撤回和提示，每过 2 层三选一项祝福 |
| **每日圣殿** | 每天按日期生成三关全球同种挑战（初阶、精研、宗师），支持复制战报 |
| **自由定制** | 6 套预设，可自选 7×7 到 15×15 盘面、机关组合与种子，并生成分享链接 |
| **迷宫工坊** | 30 种画笔自己画关，内置一键验通和试玩，支持 `MZ3:` 分享码与 `#play=` 链接 |

## 操作键位

| 操作 | 按键 / 手势 |
| :--- | :--- |
| 移动 | `W` `A` `S` `D`、方向键、触控滑动，或直接点邻格与已探明路径 |
| 撤回一步 | `Z` 或 `Backspace`（铁人深渊需对应祝福） |
| 重置本层 | `R`（保留已探轮廓；铁人深渊禁用） |
| 提示 | `H`（第 1 次方向，第 2 次前 3 步，死局可一键撤回；铁人深渊禁用） |
| 原位等一拍 | `Space`（配合祝福或日月节拍机关） |
| 开关迷雾 | `F`（铁人深渊固定明棋） |
| 暂停 / 菜单 | `Esc` |

## 本地运行与测试

克隆后在根目录起一个静态文件服务就能玩：

```bash
git clone https://github.com/saudademjj/endless-puzzle-maze.git
cd endless-puzzle-maze
python3 -m http.server 8080
```

浏览器打开 `http://127.0.0.1:8080/`。

运行 Node 18+ 求解器回归和随机种子压测：

```bash
node test_engine.mjs
```

<details>
<summary>目录结构</summary>

```text
endless-puzzle-maze/
├── index.html      # 多模式界面、星图、勋章馆与弹窗
├── style.css       # 深色与浅色纯实色主题样式
├── engine.js       # 规则引擎、完整状态 BFS 求解器、16 座秘室、4x4 拼构与死局检查
├── renderer.js     # 16x16 离屏像素图集、6 阶配色、迷雾与特效
├── audio.js        # Web Audio 合成音效
├── app.js          # 模式状态机、存档、通关回放、工坊编解码
├── test_engine.mjs # Node 端求解器回归与压测脚本
└── docs/           # 实机预览截图
```

</details>

## 许可证

[MIT](LICENSE)
