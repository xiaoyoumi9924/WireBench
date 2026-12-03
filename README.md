# 🔌 WireBench · TDX-PITE 微机接口实验助手

![Platform](https://img.shields.io/badge/platform-TDX--PITE-1f6feb)
![Assembly](https://img.shields.io/badge/assembly-8086-8957e5)
![Offline](https://img.shields.io/badge/运行方式-纯离线-3fb950)
![License](https://img.shields.io/badge/license-MIT-3fb950)

> 从读题、查接线到写 8086 汇编。WireBench 把 TDX-PITE 十个微机接口实验的题目识别、逐根跳线、参考程序、故障排查与考前演练整合在一个网页里，所有识别与代码检查均在浏览器本地完成。

![WireBench 实验资料查阅与工作台](docs/images/library-overview.png)

## 🌐 在线访问

[立即打开 WireBench 在线版](https://xiaoyoumi9924.github.io/WireBench/)

## 快速开始

### 第一步：打开助手

在线版直接打开上方链接即可使用。如需纯离线使用或带入实验机房，在仓库首页点击 **Code → Download ZIP**，解压后按下表打开：

| 使用环境 | 打开方式 |
| --- | --- |
| Chrome、Edge 等现代浏览器 | 双击根目录的 `00_【双击打开】微机接口考场助手.html` |
| Win7 实验机房 | 保留整个 `考场交付包_TDX-PITE/` 文件夹，双击其中的 `02_【Win7机房专用】考场助手.hta` |
| 仅查接线与汇编源码 | 在交付包的 `assets/guides/` 查接线，在 `ASM/`、`BAODI/` 或 `MODULES/` 找对应参考程序 |

### 第二步：输入题目，核对接线和代码

1. 在「智能识别」粘贴题目，或输入 `E01B1` 试一下，再点击「识别题目」。
2. 在结果中核对片选 `IOY`、中断线 `MIR`、端口地址和逐根跳线，再下载参考 `.ASM`。
3. 用 TDX-PITE 打开程序前，建议先把 `.ASM` 复制到 `C:\TDX\` 这类短英文路径。导出的文件默认采用 GBK 编码和 CRLF 换行。

## 功能

- **智能识别**：提取题干中的芯片、片选、定时周期和串口参数，自动匹配或组合已有实验方案，并清晰标出待人工核对的条件。
- **资料查阅**：涵盖 8255、SRAM、8259、ADC0809、DAC、8254、8251、六位数码管、矩阵键盘和综合实验，提供接线图、讲义原图、端口速查、控制字、参考汇编与组合题库。
- **问题修复**：按上箱故障现象快速检索可能原因、排查顺序和对应的最小验证程序。
- **考前演练**：按实验主题刷题演练，完成后可直接对照逐根接线、参考源码与验收得分点。
- **速算与排雷**：对修改后的 8086 汇编做静态体检，排查奇地址端口、标号冲突、十六进制漏前导 `0`、误屏蔽 `IR4` 或缺失 `EOI` 等常见坑。

<details>
<summary>查看智能识别工作台与 8255 接线示例</summary>

![智能识别工作台](docs/images/app-overview.png)

<img src="docs/images/wiring-example.png" alt="智能识别的 8255 开关控制 LED 接线结果" width="390">

</details>

## 项目结构

```text
.
├── TDX-PITE 前端预览/        网页源码、识别引擎、接线数据、构建和回归脚本
├── 考场交付包_TDX-PITE/      离线单文件 HTML、Win7 HTA、参考 ASM 和速查手册
├── 实验代码/                按实验编号整理的基础题和选做题程序
├── 智能识别新题压力测试/     新编练习题、逐题明细、实测结论和复测脚本
├── docs/images/             界面展示截图
├── index.html               GitHub Pages 入口
├── LICENSE                  MIT
└── README.md
```

## 从源码运行与测试

直接双击 `TDX-PITE 前端预览/index.html` 即可运行源码版。修改前端或题库后，可在仓库根目录用 Python 3.8+ 和 Node.js 重新构建离线交付包并执行回归测试：

```bash
python3 "TDX-PITE 前端预览/build_exam_pack.py"
node "TDX-PITE 前端预览/verify_exam_helper.js"
```

识别能力在不同题面表述与多芯片组合下的实测情况，可查看 [新编练习题](智能识别新题压力测试/新编练习题.md) · [测试明细](智能识别新题压力测试/测试明细.md) · [实测结论](智能识别新题压力测试/实测结论.md)。

## 资料来源与许可

- 实验要求和讲义原图依据《微机系统与接口实验讲义（2026 版）》整理，原图旁保留讲义页码以便对照接线。
- 项目代码以 [MIT License](LICENSE) 开源，欢迎取用、修改并用于微机接口实验课程学习。
