# pages/ — 子页面投放目录

这里每个文件夹 = 一个页面。文件夹里必须有 `index.html`。

- 从 `_template/` 复制一份，改名为你的页面名，例如 `about/`。
- 编辑 `page.json`：标题、描述、排序、是否出现在主页/导航。
- 运行 `python build_pages.py`，或保持 `python watch_pages.py` 开着。
- 刷新浏览器：主页按钮、子页导航、`pages/index.html` 会自动更新。

文件夹名建议用小写和连字符：`case-study`、`tmnt-breakdown`。以下划线或点开头的文件夹会被扫描器忽略（`_template/` 就是模板）。

完整说明见 `../docs/PAGE-DROP-IN-GUIDE.zh-CN.pdf`。
