#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
TDX-PITE 单一真源考场交付包一键构建脚本
以 `TDX-PITE 前端预览/` 为唯一真源，产出可直接拷进 U 盘带入 Win7 断网机房的完整交付包：
  考场交付包_TDX-PITE/
    ├── TDX-PITE-ExamHelper.html   (单文件离线网页版：CSS + 全部 JS 内联)
    ├── TDX-PITE-ExamHelper.hta    (Win7 原生双击独立窗口版：UTF-8 BOM + 静态展开 CSS 变量)
    ├── ASM/                       (104 份 GBK/CRLF 汇编，含中文分块注释)
    ├── BAODI/                     (24 份 GBK/CRLF 保底汇编 + 00_保底速查.txt)
    ├── MODULES/                   (基础模块新增的独立 ASM 源码)
    ├── assets/FIG/                (2026 版讲义关键电路图)
    ├── assets/guides/             (13 份纯文本复习速查手册)
    └── 00_考场使用说明.txt        (机房 U 盘实战步骤与短路径提醒)
"""

import json
import os
import re
import shutil
import subprocess

SRC_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(SRC_DIR)
OUT_DIR = os.path.join(ROOT_DIR, "考场交付包_TDX-PITE")

SCRIPT_ORDER = [
    "exam-engine.js",
    "baodi-data.js",
    "asm-sources.js",
    "asm-encoding.js",
    "reference-data.js",
    "diagnostic-data.js",
    "practice-data.js",
    "library-wiring.js",
    "preview.js",
    "recognition.js",
    "library-content.js",
    "library-combination-questions.js",
    "library-module-additions.js",
    "support.js",
    "practice.js",
]


def read_text(path):
    with open(path, "r", encoding="utf-8") as f:
        return f.read()


def write_text(path, content, bom=False, crlf=True):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    enc = "utf-8-sig" if bom else "utf-8"
    nl = "\r\n" if crlf else "\n"
    normalized = content.replace("\r\n", "\n")
    with open(path, "w", encoding=enc, newline=nl) as f:
        f.write(normalized)


def resolve_css_vars(css):
    """将 :root 中定义的 CSS custom properties 静态替换，兼容 Win7 IE11 / mshta.exe"""
    vars_map = {}
    for selector in (r":root", r'body\[data-page="recognize"\]', r"#library"):
        block = re.search(selector + r"\s*\{([^}]*)\}", css, re.S)
        if block:
            for declaration in re.finditer(r"(--[a-zA-Z0-9_-]+)\s*:\s*([^;]+);", block.group(1)):
                vars_map[declaration.group(1)] = declaration.group(2).strip()

    def repl(match):
        name = match.group(1).strip()
        fallback = match.group(2)
        if name in vars_map:
            return vars_map[name]
        return fallback.strip() if fallback else match.group(0)

    resolved = css
    for _ in range(3):
        resolved = re.sub(r"var\(\s*(--[a-zA-Z0-9_-]+)\s*(?:,\s*([^)]+))?\)", repl, resolved)
    return resolved


def build_single_files():
    html = read_text(os.path.join(SRC_DIR, "index.html"))
    css = read_text(os.path.join(SRC_DIR, "style.css"))

    # 补充 X-UA-Compatible，确保 Win7 IE/HTA 走最高文档模式
    if "X-UA-Compatible" not in html:
        html = html.replace(
            '<meta charset="UTF-8">',
            '<meta charset="UTF-8">\n<meta http-equiv="X-UA-Compatible" content="IE=edge">',
        )

    # 移除外部 <link rel="stylesheet" href="style.css"> 和全部 <script src="..." defer></script>
    html = re.sub(r'\s*<link\s+rel="stylesheet"\s+href="style\.css"\s*/?>', "\n<!-- INLINE_STYLE_HERE -->", html)
    html = re.sub(r'\s*<script\s+src="[^"]+"\s+defer></script>', "", html)

    # 读取并拼接全部 JS（放到 </body> 之前，确保 DOM 已解析完毕）
    js_blocks = []
    for fname in SCRIPT_ORDER:
        body = read_text(os.path.join(SRC_DIR, fname)).replace("</script>", "<\\/script>")
        js_blocks.append(f"/* === {fname} === */\n{body}")
    inline_js = "<script>\n" + "\n\n".join(js_blocks) + "\n</script>\n</body>"

    html_with_js = html.replace("</body>", inline_js, 1)

    # 1. 考场交付包内：单文件离线 HTML（同步展开 CSS 变量，兼容 Win7 IE11 / 旧版浏览器与现代浏览器）
    resolved_css = resolve_css_vars(css)
    out_html_content = html_with_js.replace(
        "<!-- INLINE_STYLE_HERE -->",
        "<style>\n" + resolved_css + "\n</style>",
        1,
    )
    out_html_path = os.path.join(OUT_DIR, "01_【双击打开】考场助手.html")
    write_text(out_html_path, out_html_content, bom=False, crlf=True)

    # 1b. 项目根目录快捷主入口（自动将 assets/ 指向 考场交付包_TDX-PITE/assets/，双击直接可用）
    root_html_content = (
        out_html_content
        .replace('href="assets/', 'href="考场交付包_TDX-PITE/assets/')
        .replace('src="assets/', 'src="考场交付包_TDX-PITE/assets/')
        .replace("var assetRoot = 'assets/';", "var assetRoot = '考场交付包_TDX-PITE/assets/';")
    )
    root_entry_path = os.path.join(ROOT_DIR, "00_【双击打开】微机接口考场助手.html")
    write_text(root_entry_path, root_html_content, bom=False, crlf=True)

    # 2. Win7 原生独立桌面版 HTA（静态展开 CSS 变量 + HTA 头 + UTF-8 BOM）
    hta_tag = (
        '\n<HTA:APPLICATION ID="TDXPITEExamHelper"\n'
        '  APPLICATIONNAME="TDX-PITE 微机接口考场助手"\n'
        '  BORDER="thick"\n'
        '  CAPTION="yes"\n'
        '  MAXIMIZEBUTTON="yes"\n'
        '  MINIMIZEBUTTON="yes"\n'
        '  SCROLL="yes"\n'
        '  SINGLEINSTANCE="yes"\n'
        '  WINDOWSTATE="maximize" />'
    )
    hta_content = html_with_js.replace(
        '<meta http-equiv="X-UA-Compatible" content="IE=edge">',
        '<meta http-equiv="X-UA-Compatible" content="IE=edge">' + hta_tag,
        1,
    ).replace(
        "<!-- INLINE_STYLE_HERE -->",
        "<style>\n" + resolved_css + "\n</style>",
        1,
    )
    out_hta_path = os.path.join(OUT_DIR, "02_【Win7机房专用】考场助手.hta")
    write_text(out_hta_path, hta_content, bom=True, crlf=True)

    print(f"[OK] Built {root_entry_path} ({len(root_html_content):,} chars)")
    print(f"[OK] Built {out_html_path} ({len(out_html_content):,} chars)")
    print(f"[OK] Built {out_hta_path} ({len(hta_content):,} chars)")


def read_asm_registry():
    """读取网页使用的源码和保底索引。"""
    runner = r"""
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ctx = {};
ctx.window = ctx;
vm.createContext(ctx);
for (const name of ['asm-sources.js', 'baodi-data.js', 'library-module-additions.js']) {
  vm.runInContext(fs.readFileSync(path.join(process.argv[1], name), 'utf8'), ctx);
}
const { formatStudyAsm } = require(path.join(process.argv[1], 'exam-engine.js'));
function formatted(sources) {
  return Object.fromEntries(Object.entries(sources).map(([id, code]) => [id, formatStudyAsm(code).source]));
}
console.log(JSON.stringify({
  main: formatted(ctx.tdxAsmSources),
  baodi: ctx.tdxBaodiData.items.map(item => ({...item, code: formatStudyAsm(item.code).source})),
  modules: formatted(ctx.tdxLibraryModuleAsm)
}));
"""
    res = subprocess.run(["node", "-e", runner, SRC_DIR], capture_output=True, text=True, check=True)
    return json.loads(res.stdout)


def build_asm_encoding(registry):
    """生成离线网页下载所需的 GBK 字表，旧版浏览器也可用。"""
    sources = list(registry["main"].values()) + list(registry["modules"].values())
    sources.extend(item["code"] for item in registry["baodi"])
    sources.append(read_text(os.path.join(SRC_DIR, "exam-engine.js")))
    charset = {}
    for char in sorted(set("".join(sources))):
        if ord(char) > 127:
            try:
                charset[char] = int.from_bytes(char.encode("gbk"), "big")
            except UnicodeEncodeError:
                pass
    # 定时点灯工作台会用当前秒数替换源码首注释。
    for char in set("定时点灯每秒累加点亮一盏"):
        charset[char] = int.from_bytes(char.encode("gbk"), "big")
    js = "// GBK 码表由 build_exam_pack.py 从汇编源码生成。\n"
    js += "var tdxAsmGbk = " + json.dumps(charset, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + ";\n"
    write_text(os.path.join(SRC_DIR, "asm-encoding.js"), js, crlf=False)


def write_asm(path, code):
    lines = code.replace("\r\n", "\n")
    with open(path, "wb") as stream:
        stream.write(lines.replace("\n", "\r\n").encode("gbk"))


def export_asm_and_baodi(registry):
    """导出与网页一致的 GBK/CRLF 源码和保底索引。"""
    programs = {
        "ASM": registry["main"],
        "BAODI": {item["id"]: item["code"] for item in registry["baodi"]},
        "MODULES": registry["modules"],
    }
    for folder, sources in programs.items():
        destination = os.path.join(OUT_DIR, folder)
        os.makedirs(destination, exist_ok=True)
        for name, source in sources.items():
            write_asm(os.path.join(destination, name + ".ASM"), source)
        print(f"[OK] Exported {len(sources)} {folder} programs")

    txt = [
        "====================================================================",
        "  TDX-PITE 考场保底速查（24 份中文注释汇编，GBK 编码）",
        "====================================================================",
        "遇到陌生大题，可先跑 1–2 套保底程序，确认接线和初始化正常。",
        "",
    ]
    for item in registry["baodi"]:
        txt.extend([
            f'[{item["id"]}.ASM] {item["title"]}',
            f'  拿分点：{item["scoreTag"]}',
            f'  适  用：{item["whenToUse"]}',
            f'  接  线：{"；".join(item["wiring"])}',
            f'  验  收：{item["demoTip"]}',
            "",
        ])
    write_text(os.path.join(OUT_DIR, "BAODI", "00_保底速查.txt"), "\n".join(txt), bom=True)

    supplements = os.path.join(SRC_DIR, "assets", "补充练习ASM")
    for filename in os.listdir(supplements):
        if filename.upper().endswith(".ASM") and filename[:-4] in registry["main"]:
            write_asm(os.path.join(supplements, filename), registry["main"][filename[:-4]])


def copy_assets_and_readme():
    src_assets = os.path.join(SRC_DIR, "assets")
    dst_assets = os.path.join(OUT_DIR, "assets")
    for sub in ("FIG", "guides", "补充练习ASM"):
        s = os.path.join(src_assets, sub)
        d = os.path.join(dst_assets, sub)
        if os.path.exists(s):
            if sub == "guides":
                os.makedirs(d, exist_ok=True)
                for fn in sorted(os.listdir(s)):
                    if not fn.lower().endswith(".txt"):
                        continue
                    sp = os.path.join(s, fn)
                    dp = os.path.join(d, fn)
                    with open(sp, "r", encoding="utf-8-sig") as f:
                        guide_text = f.read()
                    write_text(sp, guide_text, bom=True, crlf=True)
                    write_text(dp, guide_text, bom=True, crlf=True)
            else:
                shutil.copytree(s, d, dirs_exist_ok=True)
            print(f"[OK] Copied assets/{sub} ({len(os.listdir(s))} files)")
    os.makedirs(dst_assets, exist_ok=True)
    for artwork in ("recognition-hero.png", "library-chip-8255.png", "repair-hero.png"):
        shutil.copy2(os.path.join(src_assets, artwork), os.path.join(dst_assets, artwork))
    pdf_name = "微机系统与接口实验讲义（2026版）.pdf"
    src_pdf = os.path.join(src_assets, pdf_name)
    if os.path.exists(src_pdf):
        os.makedirs(dst_assets, exist_ok=True)
        shutil.copy2(src_pdf, os.path.join(dst_assets, pdf_name))
        print(f"[OK] Copied assets/{pdf_name}")

    write_usage_readme()


def write_combo_wiring_guide():
    """从识别页和资料页共用的接线数据导出记事本版。"""
    js_runner = r"""
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ctx = { document: { getElementById: () => null } };
ctx.window = ctx;
vm.createContext(ctx);
for (const name of ['exam-engine.js', 'asm-sources.js', 'reference-data.js', 'library-wiring.js', 'recognition.js']) {
  vm.runInContext(fs.readFileSync(path.join(process.argv[1], name), 'utf8'), ctx);
}
const reference = ctx.tdxReferenceFiles;
const combos = Object.keys(ctx.tdxAsmSources).filter(id => /^C/.test(id)).map(id => {
  const plan = ctx.tdxTemplateWiring(id);
  return {
    id, title: reference.sourceNotes[id], ...plan,
    connections: plan.wires.map(row => ctx.tdxLibraryWiring.describe(row, '  →  '))
  };
});
console.log(JSON.stringify({ guide: reference.guides['04'], pairs: reference.comboPairs, combos }));
"""
    result = subprocess.run(
        ["node", "-e", js_runner, SRC_DIR], check=True, capture_output=True, text=True,
    )
    data = json.loads(result.stdout)
    guide_text = data["guide"]["body"]
    intro, variants = guide_text.split("\n\n", 1)
    titles = {combo["id"]: combo["title"] for combo in data["combos"]}
    lines = [intro, "", "45 对组合与对应源码"]
    for pair, code in data["pairs"]:
        lines.append(f"  {pair}  {code}.ASM  {titles[code]}")
    lines.extend(["", variants.rstrip(), "", "各组合模板的逐根接线", "======================"])
    for combo in data["combos"]:
        lines.extend(["", f'[{combo["id"]}.ASM] {combo["title"]}'])
        lines.append("  原图  " + "  ".join(f"FIG/P{page}.png" for page in combo["figures"]))
        for chip in combo["chips"]:
            addresses = " / ".join(f'{equ["name"]}={equ["addr"]:04X}H' for equ in chip["equs"])
            lines.append(f'  {chip["label"]}  IOY{chip["slot"]}  {addresses}')
        if combo["controlWord"]:
            lines.append(f'  8255 方式控制字  {combo["controlWord"]}')
        lines.append(f'  外接跳线共 {len(combo["wires"])} 根')
        for index, connection in enumerate(combo["connections"], start=1):
            lines.append(f"    {index:02}. {connection}")
        lines.extend(f"  {note}" for note in combo["notes"])
        lines.append(f'  验收  {combo["check"]}')
    guide_path = os.path.join(SRC_DIR, "assets", "guides", data["guide"]["file"])
    write_text(guide_path, "\n".join(lines) + "\n", bom=True)
    print(f'[OK] Wrote 45 pair references and {len(data["combos"])} wiring sheets')


def write_usage_readme():
    readme = """TDX-PITE 微机接口考场交付包 · 使用说明
========================================

一、拷进 U 盘后怎么打开（纯离线、零依赖）
1. 优先用浏览器直接双击打开：01_【双击打开】考场助手.html
2. 若机房电脑是 Win7 且浏览器过旧：双击打开 02_【Win7机房专用】考场助手.hta
3. 不开网页时，用记事本打开 assets/guides/04_组合题全表.txt 查完整接线，
   用 TDX-PTE 打开 ASM/、BAODI/ 或 MODULES/ 下的同名 .ASM。

二、进 TDX-PTE 前核对路径和编码
- 建议把需要的 .ASM 复制到电脑本地短英文路径，例如 C:\\TDX\\
- 不要直接在带中文名称的文件夹里编译链接，老版本 TDX-PTE 容易路径报错。
- 交付的 .ASM 和网页「下载 ASM」为 GBK、CRLF。手动粘贴另存时选 ANSI（中文 Windows）。

三、考场实战五步流
1. 粘贴电子考题并点击「识别题目」，查看接线、参考 ASM 和题目解析。
2. 参数有变化时，把题目指定的片选、周期或次数写进题面并重新识别。在「题目解析」核对实际采用的参数。
3. 综合题卡住时，打开「资料查阅 → 基础模块」，选一个与题目要求相符的功能，
   依照逐根接线和验收现象先做出可演示的一步。回到整题时重新核对片选与 MIR。
4. 自己手改过汇编代码 → 务必先点「排雷体检」扫一遍，拦掉 DL 标号、漏前导 0、
   奇地址端口、误屏蔽 IR4、漏发 EOI 等致命坑再进 TDX-PTE；
5. 上箱现象不对 → 点「问题修复」按故障现象 10 秒定位。

安全铁律：一切改线务必先断电，核对完片选 IOY 与代码端口地址再通电！
"""
    write_text(os.path.join(OUT_DIR, "00_考场使用说明.txt"), readme, bom=True, crlf=True)
    print("[OK] Wrote 00_考场使用说明.txt")


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    registry = read_asm_registry()
    build_asm_encoding(registry)
    build_single_files()
    export_asm_and_baodi(registry)
    write_combo_wiring_guide()
    copy_assets_and_readme()
    print(f"\n[DONE] 考场交付包已构建完成：{OUT_DIR}")


if __name__ == "__main__":
    main()
