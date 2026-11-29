"""Build the Chinese drop-in page guide as a DOCX."""

from __future__ import annotations

from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_LINE_SPACING, WD_TAB_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "PAGE-DROP-IN-GUIDE.zh-CN.docx"

INK = "111827"
BODY = "1F2937"
MUTED = "6B7280"
ACCENT = "B45309"
ACCENT_LIGHT = "FBF3E6"
LINE = "D1D5DB"
CODE_BG = "F3F0EA"


def rgb(hex_value: str) -> RGBColor:
    return RGBColor.from_string(hex_value)


def set_run(run, size=10.5, bold=False, color=BODY, font="Calibri", east="Microsoft YaHei", italic=False):
    run.font.name = font
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = rgb(color)
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    rfonts.set(qn("w:ascii"), font)
    rfonts.set(qn("w:hAnsi"), font)
    rfonts.set(qn("w:eastAsia"), east)
    rfonts.set(qn("w:cs"), font)


def shade(cell_or_paragraph, fill: str) -> None:
    if hasattr(cell_or_paragraph, "_tc"):
        pr = cell_or_paragraph._tc.get_or_add_tcPr()
    else:
        pr = cell_or_paragraph._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    pr.append(shd)


def set_cell_borders(cell, color=LINE, size=4) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    borders = OxmlElement("w:tcBorders")
    for edge in ("top", "left", "bottom", "right"):
        element = OxmlElement(f"w:{edge}")
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), str(size))
        element.set(qn("w:space"), "0")
        element.set(qn("w:color"), color)
        borders.append(element)
    tc_pr.append(borders)


def set_table_borders(table, color=LINE, size=4) -> None:
    tbl = table._tbl
    tbl_pr = tbl.tblPr
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        element = OxmlElement(f"w:{edge}")
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), str(size))
        element.set(qn("w:space"), "0")
        element.set(qn("w:color"), color)
        borders.append(element)
    tbl_pr.append(borders)


def add_bottom_border(paragraph, color=ACCENT, size=18, space=8) -> None:
    p_pr = paragraph._p.get_or_add_pPr()
    p_bdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), str(size))
    bottom.set(qn("w:space"), str(space))
    bottom.set(qn("w:color"), color)
    p_bdr.append(bottom)
    p_pr.append(p_bdr)


def add_page_field(paragraph) -> None:
    run = paragraph.add_run()
    set_run(run, 8, color=MUTED)
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    text = OxmlElement("w:t")
    text.text = "1"
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    run._r.append(begin)
    run._r.append(instr)
    run._r.append(separate)
    run._r.append(text)
    run._r.append(end)


def add_total_field(paragraph) -> None:
    run = paragraph.add_run()
    set_run(run, 8, color=MUTED)
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " NUMPAGES "
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    text = OxmlElement("w:t")
    text.text = "6"
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    run._r.append(begin)
    run._r.append(instr)
    run._r.append(separate)
    run._r.append(text)
    run._r.append(end)


def para(doc, text="", size=10.5, color=BODY, bold=False, space_before=0, space_after=6, line=1.3, align=None):
    paragraph = doc.add_paragraph()
    pf = paragraph.paragraph_format
    pf.space_before = Pt(space_before)
    pf.space_after = Pt(space_after)
    pf.line_spacing = line
    if align is not None:
        paragraph.alignment = align
    if text:
        run = paragraph.add_run(text)
        set_run(run, size=size, color=color, bold=bold)
    return paragraph


def heading(doc, number, title, subtitle=None):
    paragraph = doc.add_paragraph()
    pf = paragraph.paragraph_format
    pf.space_before = Pt(20)
    pf.space_after = Pt(8)
    pf.keep_with_next = True
    run = paragraph.add_run(f"{number}  ")
    set_run(run, 9, bold=True, color=ACCENT)
    run = paragraph.add_run(title)
    set_run(run, 17, bold=True, color=INK)
    if subtitle:
        sub = doc.add_paragraph()
        sub.paragraph_format.space_before = Pt(0)
        sub.paragraph_format.space_after = Pt(10)
        sub.paragraph_format.keep_with_next = True
        run = sub.add_run(subtitle)
        set_run(run, 9, color=MUTED)
        add_bottom_border(sub, color=LINE, size=6, space=6)
    else:
        add_bottom_border(paragraph, color=LINE, size=6, space=6)
    return paragraph


def bullet(doc, text, bold_prefix=None, size=10.5):
    paragraph = doc.add_paragraph(style="List Bullet")
    paragraph.paragraph_format.space_before = Pt(0)
    paragraph.paragraph_format.space_after = Pt(3)
    paragraph.paragraph_format.line_spacing = 1.25
    if bold_prefix:
        run = paragraph.add_run(bold_prefix)
        set_run(run, size=size, bold=True, color=INK)
    run = paragraph.add_run(text)
    set_run(run, size=size, color=BODY)
    return paragraph


def code_block(doc, lines, size=8.6):
    paragraph = doc.add_paragraph()
    pf = paragraph.paragraph_format
    pf.left_indent = Inches(0.12)
    pf.right_indent = Inches(0.12)
    pf.space_before = Pt(4)
    pf.space_after = Pt(8)
    pf.line_spacing = 1.08
    shade(paragraph, CODE_BG)
    p_pr = paragraph._p.get_or_add_pPr()
    borders = OxmlElement("w:pBdr")
    left = OxmlElement("w:left")
    left.set(qn("w:val"), "single")
    left.set(qn("w:sz"), "18")
    left.set(qn("w:space"), "8")
    left.set(qn("w:color"), ACCENT)
    borders.append(left)
    p_pr.append(borders)
    for i, line in enumerate(lines):
        run = paragraph.add_run(line)
        set_run(run, size, color=BODY, font="Consolas", east="Microsoft YaHei")
        if i < len(lines) - 1:
            run.add_break()
    return paragraph


def callout(doc, title, text):
    table = doc.add_table(rows=1, cols=1)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = True
    cell = table.cell(0, 0)
    shade(cell, ACCENT_LIGHT)
    set_cell_borders(cell, color="E7C9A6", size=4)
    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
    p = cell.paragraphs[0]
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing = 1.25
    run = p.add_run(title + "  ")
    set_run(run, 9.5, bold=True, color=ACCENT)
    run = p.add_run(text)
    set_run(run, 9.5, color=BODY)
    doc.add_paragraph().paragraph_format.space_after = Pt(0)


def table(doc, headers, rows, widths, header_fill=INK):
    table_obj = doc.add_table(rows=1, cols=len(headers))
    table_obj.alignment = WD_TABLE_ALIGNMENT.CENTER
    table_obj.autofit = False
    set_table_borders(table_obj)
    hdr = table_obj.rows[0]
    for i, header in enumerate(headers):
        cell = hdr.cells[i]
        cell.width = Inches(widths[i])
        shade(cell, header_fill)
        p = cell.paragraphs[0]
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(2)
        run = p.add_run(header)
        set_run(run, 8.5, bold=True, color="FFFFFF")
    for row_index, row in enumerate(rows):
        cells = table_obj.add_row().cells
        for i, value in enumerate(row):
            cell = cells[i]
            cell.width = Inches(widths[i])
            if row_index % 2 == 1:
                shade(cell, "F7F5F1")
            p = cell.paragraphs[0]
            p.paragraph_format.space_before = Pt(2)
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.line_spacing = 1.15
            run = p.add_run(value)
            set_run(run, 8.6, color=BODY)
    doc.add_paragraph().paragraph_format.space_after = Pt(0)


doc = Document()
section = doc.sections[0]
section.page_width = Inches(8.5)
section.page_height = Inches(11)
section.top_margin = Inches(0.72)
section.bottom_margin = Inches(0.65)
section.left_margin = Inches(0.82)
section.right_margin = Inches(0.82)
section.header_distance = Inches(0.28)
section.footer_distance = Inches(0.28)
section.different_first_page_header_footer = True

normal = doc.styles["Normal"]
normal.font.name = "Calibri"
normal.font.size = Pt(10.5)
normal.font.color.rgb = rgb(BODY)
normal.paragraph_format.space_after = Pt(6)
normal.paragraph_format.line_spacing = 1.3
rpr = normal.element.get_or_add_rPr()
rfonts = rpr.find(qn("w:rFonts"))
if rfonts is None:
    rfonts = OxmlElement("w:rFonts")
    rpr.append(rfonts)
rfonts.set(qn("w:ascii"), "Calibri")
rfonts.set(qn("w:hAnsi"), "Calibri")
rfonts.set(qn("w:eastAsia"), "Microsoft YaHei")

# Header
header = section.header
hp = header.paragraphs[0]
hp.paragraph_format.tab_stops.add_tab_stop(Inches(6.86), WD_TAB_ALIGNMENT.RIGHT)
run = hp.add_run("Zhao Liu — Portfolio 2026")
set_run(run, 8, color=MUTED)
run = hp.add_run("\tPage System Guide")
set_run(run, 8, color=MUTED)
add_bottom_border(hp, color=LINE, size=4, space=4)

# Footer
footer = section.footer
fp = footer.paragraphs[0]
fp.paragraph_format.tab_stops.add_tab_stop(Inches(6.86), WD_TAB_ALIGNMENT.RIGHT)
run = fp.add_run("子页面拖拽指南 · v1.0")
set_run(run, 8, color=MUTED)
run = fp.add_run("\t第 ")
set_run(run, 8, color=MUTED)
add_page_field(fp)
run = fp.add_run(" 页 / 共 ")
set_run(run, 8, color=MUTED)
add_total_field(fp)
run = fp.add_run(" 页")
set_run(run, 8, color=MUTED)

# Cover
for _ in range(3):
    doc.add_paragraph()
p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(8)
run = p.add_run("PORTFOLIO 2026  /  SITE SYSTEM")
set_run(run, 9, bold=True, color=ACCENT)
p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(4)
run = p.add_run("子页面拖拽指南")
set_run(run, 34, bold=True, color=INK)
p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(18)
run = p.add_run("Drop-in Pages · Structure, Naming & Workflow")
set_run(run, 13, color=ACCENT)
add_bottom_border(p, color=ACCENT, size=18, space=12)

p = doc.add_paragraph()
p.paragraph_format.space_before = Pt(14)
p.paragraph_format.space_after = Pt(4)
run = p.add_run("如何把一个新页面文件夹放进网站，让它自动出现在主页按钮、导航和 All pages 索引里。")
set_run(run, 11, color=BODY)

p = doc.add_paragraph()
p.paragraph_format.space_before = Pt(120)
run = p.add_run("版本 1.0\n2026.11.29\n适用目录：website/")
set_run(run, 9, color=MUTED)
p.paragraph_format.line_spacing = 1.6

doc.add_page_break()

# 01 Overview
heading(doc, "01", "这套结构怎么工作", "先理解三件事：页面在文件夹里、清单由脚本生成、浏览器只读清单。")

para(doc, "主页是一个极简按钮页。按钮不是手写的，而是从 assets/js/pages-data.js 里读取页面清单生成的。每个子页面都是一个独立文件夹，文件夹里放 index.html，必要时再加一个 page.json。")
para(doc, "build_pages.py 会扫描 pages/ 下的所有页面文件夹，读取标题、描述、排序和显示设置，然后重写 pages-data.js。home.js 用这份清单生成主页按钮，layout.js 用它生成子页导航，pages.js 用它生成 All pages 索引。")
code_block(
    doc,
    [
        "pages/<slug>/index.html  +  page.json（可选）",
        "        ↓  python build_pages.py",
        "assets/js/pages-data.js",
        "        ↓",
        "主页按钮  +  子页导航  +  pages/index.html",
    ],
)
callout(doc, "为什么需要这一步？", "浏览器出于安全限制，不能自己枚举本地文件夹。build_pages.py 只做一件事：把 pages/ 扫一遍，写成一个 JS 清单。没有后端，也没有数据库。")

# 02 Structure
heading(doc, "02", "当前文件结构", "每个页面一个子目录；共享样式和脚本留在 assets/。")
code_block(
    doc,
    [
        "website/",
        "  index.html                  ← 按钮主页",
        "  pages/",
        "    index.html                ← All pages 索引",
        "    portfolio/",
        "      index.html              ← 作品集 + Resume 2026 子页",
        "      page.json               ← 标题、描述、排序、显示设置",
        "    _template/",
        "      index.html              ← 新页面模板（下划线开头，不会被收录）",
        "      page.json",
        "    <new-page>/",
        "      index.html              ← 新页面；必须有这个文件",
        "      page.json               ← 可选；没有就用文件夹名当标题",
        "      images/                 ← 页面自己的图片",
        "  site.json                    ← 姓名 / 邮箱 / Resume 路径",
        "  build_pages.py               ← 扫描 pages/，生成页面清单",
        "  watch_pages.py               ← 每 2 秒检查一次，自动重建",
        "  assets/                      ← 共享 CSS / JS / 图片 / PDF",
    ],
)

para(doc, "命名规则（重要）", bold=True, size=11, color=INK, space_before=6, space_after=4)
table(
    doc,
    ["对象", "推荐写法", "说明"],
    [
        ["页面文件夹", "case-study", "小写、连字符；它会变成 URL 的一部分。避免空格和中文文件夹名。"],
        ["入口文件", "index.html", "必须是这个名字；不要用 index.htm 或 default.html。"],
        ["页面配置", "page.json", "可选。文件名固定，小写。"],
        ["页面图片", "images/hero-01.jpg", "放在页面自己的文件夹里，使用相对路径。"],
        ["共享资源", "../../assets/...", "页面在 pages/<slug>/ 下，所以共享资源要退两级。"],
        ["隐藏的模板", "_template/", "下划线或点开头的文件夹会被扫描器跳过。"],
    ],
    [1.25, 1.55, 3.65],
)

# 03 Contract
heading(doc, "03", "最小可用页面", "拖进来的文件夹只要满足这个契约，就能被识别。")
code_block(
    doc,
    [
        "pages/my-page/",
        "  index.html        ← 必需",
        "  page.json         ← 可选（推荐）",
        "  images/           ← 可选，页面自己的图",
    ],
)
para(doc, "page.json 字段", bold=True, size=11, color=INK, space_before=6, space_after=4)
table(
    doc,
    ["字段", "类型", "作用"],
    [
        ["title", "字符串", "页面标题；用于主页按钮、导航和索引。"],
        ["navLabel", "字符串", "导航里显示的文字；不填就用 title。"],
        ["description", "字符串", "All pages 索引和主页按钮的一行说明。"],
        ["order", "数字", "排序，越小越靠前。默认 999。"],
        ["button", "true / false", "是否出现在主页按钮里。默认 true。"],
        ["nav", "true / false", "是否出现在子页导航/页脚里。默认 true。"],
    ],
    [1.2, 1.2, 4.05],
)
para(doc, "一个完整的 page.json：", bold=True, size=10, color=INK, space_before=6, space_after=3).paragraph_format.keep_with_next = True
code_block(
    doc,
    [
        "{",
        '  "title": "About",',
        '  "navLabel": "About",',
        '  "description": "A short line for the page index.",',
        '  "order": 2,',
        '  "button": true,',
        '  "nav": true',
        "}",
    ],
)

para(doc, "index.html 里必须保留这三件事：", bold=True, size=10, color=INK, space_before=6, space_after=3)
code_block(
    doc,
    [
        '<link rel="stylesheet" href="../../assets/css/site.css">',
        '<script src="../../assets/js/pages-data.js" defer></script>',
        '<script src="../../assets/js/layout.js" defer></script>',
        "",
        '<body id="top" data-page="my-page" data-base="../../">',
        '  <header class="site-header" data-site-header></header>',
        "  <main> ... 页面内容 ... </main>",
        '  <footer class="site-footer" data-site-footer></footer>',
        "</body>",
    ],
)
para(doc, "data-base=\"../../\" 是共享资源的相对路径。页面在 pages/my-page/ 下，所以 CSS、JS、共享图片都要从 ../../assets/ 开始。图片放在页面自己的 images/ 里时，直接写 images/xxx.jpg。")
callout(doc, "独立应用也可以放进来", "像 Room Route Lab 这种完整的小应用，可以不引用共享 CSS/JS，也不需要站点 header/footer。扫描器仍会把它收录到主页按钮、导航和 All pages；它保持自己的全屏界面，浏览器返回即可回到上一页。需要固定返回链接时，再在页面里加一个即可。")

# 04 Step-by-step
heading(doc, "04", "手动添加一个页面", "两种方式：复制模板，或直接拖入一个已有文件夹。")

para(doc, "方式 A：复制 _template（推荐）", bold=True, size=11, color=INK, space_before=6, space_after=4)
for item in [
    "在资源管理器里复制 pages/_template，粘贴为 pages/my-page。",
    "打开 pages/my-page/page.json，改 title、description、order。",
    "打开 pages/my-page/index.html，改标题、正文和图片；data-page 可以保留，系统会根据 URL 自动匹配导航高亮。",
    "运行 python build_pages.py；或者保持 python watch_pages.py 开着。",
    "刷新主页，新按钮出现；刷新子页，导航出现；打开 pages/index.html，索引里也会出现。",
]:
    bullet(doc, item)

para(doc, "方式 B：拖入一个已有文件夹", bold=True, size=11, color=INK, space_before=8, space_after=4)
for item in [
    "文件夹里必须有 index.html；这是扫描器识别页面的唯一硬性条件。",
    "把整个文件夹拖进 pages/。文件夹名就是 slug/URL；建议改成小写连字符。",
    "如果文件夹里有 page.json，改成上面的字段；没有也能用，文件夹名会自动变成标题。",
    "运行 python build_pages.py，或等 watch_pages.py 自动更新，然后刷新浏览器。",
]:
    bullet(doc, item)

para(doc, "页面会出现在哪里？", bold=True, size=10, color=INK, space_before=6, space_after=3).paragraph_format.keep_with_next = True
table(
    doc,
    ["位置", "条件", "说明"],
    [
        ["主页按钮", "button = true", "排在 Portfolio 之后；Resume / Email / All pages 是固定工具按钮。"],
        ["子页导航", "nav = true", "layout.js 生成；主页本身没有共享导航。"],
        ["All pages", "总是出现", "pages/index.html 会列出 Home + 所有页面。首页按钮只显示 button = true 的页面。"],
    ],
    [1.3, 1.45, 3.7],
)

# 05 Watch
heading(doc, "05", "自动监视：拖完不用手动 build", "适合边拖边看效果。")
watch_intro = para(doc, "在 website/ 目录运行：")
watch_intro.paragraph_format.keep_with_next = True
code_block(
    doc,
    [
        "cd D:\\JOHN46\\Dropbox\\Works\\portfolio\\website",
        "python watch_pages.py",
    ],
)
para(doc, "它会先 build 一次，然后每 2 秒检查 pages/ 和 site.json。新增、删除、改名页面文件夹，或修改 page.json，都会触发重建，并在终端打印 Change detected。刷新浏览器就能看到变化。")
callout(doc, "注意", "watch_pages.py 只更新页面清单，不会自动刷新浏览器，也不会处理图片压缩。作品集图片仍用 add_image.py；单页图片直接放进页面自己的 images/ 文件夹。")

# 06 Mapping
doc.add_page_break()
heading(doc, "06", "从另一个工作区搬页面：结构与名称映射", "你说会给我看另一个工作区的结构。下面这张表就是需要对齐的地方。")
para(doc, "假设另一个工作区的页面叫 SomePage，里面有自己的 index.html、图片和样式。推荐这样放：")
table(
    doc,
    ["另一个工作区", "放到这里", "改名 / 注意"],
    [
        ["SomePage/index.html", "pages/some-page/index.html", "文件夹改小写连字符；index.html 名字不变。"],
        ["SomePage/page.json", "pages/some-page/page.json", "可选；改 title / description / order。"],
        ["SomePage/images/*", "pages/some-page/images/*", "图片留在页面文件夹里，路径保持相对。"],
        ["SomePage/style.css", "pages/some-page/style.css", "如果页面有自己的样式，链接用 style.css。"],
        ["SomePage/script.js", "pages/some-page/script.js", "自己的脚本放同目录，defer 引入。"],
        ["SomePage/assets/*", "website/assets/*", "只有多个页面共享的资源才上移；否则留在页面里。"],
    ],
    [1.8, 2.0, 2.65],
)

para(doc, "改名规则", bold=True, size=11, color=INK, space_before=8, space_after=4)
for item in [
    "文件夹名只保留小写字母、数字和连字符：case-study、about、tmnt-breakdown。",
    "不要在文件夹名里用空格、#、?、中文或大写；这些会让 URL 变长或在不同系统上出问题。",
    "入口文件统一改成 index.html；如果原工作区用的是 index.htm、default.html，先改名。",
    "page.json 可选，但如果保留，必须改成一个合法 JSON；文件名固定为 page.json。",
    "页面自己的图片/样式/脚本放在页面文件夹内，用相对路径；不要写 C:\\ 或绝对路径。",
    "共享 CSS/JS 从 ../../assets/ 引入；如果页面层级改变，这个前缀也要跟着改。",
]:
    bullet(doc, item)

para(doc, "需要我看另一个工作区时，请发这些：", bold=True, size=10, color=INK, space_before=8, space_after=3)
for item in [
    "目录树（文本或截图）：页面文件夹、index.html、图片放哪里。",
    "一个样例页面文件夹的完整内容。",
    "页面里的资源引用方式：图片、CSS、JS 是相对路径还是绝对路径。",
    "是否每个页面都有 index.html / page.json；命名习惯是什么。",
    "有没有多个页面共享的 assets、字体或组件。",
]:
    bullet(doc, item)
callout(doc, "收到后我会做什么", "按实际目录把上面的映射表改成你的文件名；必要时调整 build_pages.py 的扫描规则、共享资源路径和页面模板，让文件夹拖进 pages/ 就能用。")

# 07 Troubleshooting
heading(doc, "07", "排查清单", "按顺序检查，通常 1 分钟内能定位。")
table(
    doc,
    ["现象", "先检查", "修复"],
    [
        ["主页没有新按钮", "文件夹里有 index.html 吗？运行 build_pages.py 了吗？刷新了吗？", "补 index.html；运行 build；刷新。文件夹不能以 _ 或 . 开头。"],
        ["页面能打开但没样式", "CSS 路径是不是 ../../assets/css/site.css？data-base 是不是 ../../？", "改成正确的相对路径。"],
        ["图片打不开", "大小写、空格、路径层级。", "改成小写连字符文件名，放在页面 images/ 里，用相对路径。"],
        ["标题不对", "page.json 的 title 是否生效？", "改 title 后重新 build；没有 page.json 就用文件夹名。"],
        ["导航太长", "是否每个页面都 nav: true。", "给不需要的页面设 nav: false；或调 order。"],
        ["build 报错", "page.json 是否合法 JSON（逗号、引号）。", "用 JSON 校验器检查；先修复报错文件再 build。"],
        ["想看当前效果", "本地服务是否在运行。", "运行 python -m http.server 8000，访问 localhost:8000。"],
    ],
    [1.55, 2.4, 2.5],
)

para(doc, "最后的检查清单", bold=True, size=10, color=INK, space_before=8, space_after=3)
for item in [
    "pages/<slug>/index.html 存在。",
    "page.json 是合法 JSON；title / description / order / button / nav 已设置。",
    "data-base=\"../../\"，共享 CSS/JS 路径正确。",
    "页面图片在 pages/<slug>/images/ 内，使用相对路径。",
    "运行 build_pages.py 或 watch_pages.py，并刷新浏览器。",
]:
    run = doc.add_paragraph()
    run.paragraph_format.left_indent = Inches(0.18)
    run.paragraph_format.space_after = Pt(2)
    r = run.add_run("☐  " + item)
    set_run(r, 9.5, color=BODY, font="Segoe UI Symbol", east="Microsoft YaHei")

para(doc, "当前站点预览：http://127.0.0.1:4173/  ·  Portfolio: pages/portfolio/index.html", size=9, color=MUTED, space_before=10)
para(doc, "相关文件：build_pages.py · watch_pages.py · pages/_template/ · README.md", size=9, color=MUTED, space_before=0)

# Metadata
doc.core_properties.title = "子页面拖拽指南 — Zhao Liu Portfolio 2026"
doc.core_properties.author = "Zhao Liu"
doc.core_properties.subject = "Drop-in pages, structure, naming and workflow"
doc.core_properties.keywords = "portfolio, pages, static site, drop-in, page.json"

OUT.parent.mkdir(parents=True, exist_ok=True)
doc.save(OUT)
print(OUT)
