# 搜索笔记

搜索功能允许用户按标题或正文文本查找笔记、查看匹配的笔记，并将无匹配结果与搜索不可用区分开。

## 验收判据

- `search-open` 从每个受支持的浏览器入口点打开搜索。
- `search-match` 返回标题和正文匹配结果，同时不修改笔记数据。
- `search-open-result` 在笔记编辑器中打开一条结果。
- `search-empty` 对没有匹配结果的查询显示完整的空状态。
- `search-clear` 清空查询词并恢复最近笔记视图。
- `search-cli` 从终端返回相同的匹配笔记。

## How to get to it (user POV)

- 在浏览器工具栏中选择 `Search` 按钮。
- 当焦点不在可编辑字段内时，在浏览器中按 `/`。
- 在终端中运行 `notes search <query>`。

## Driving it with control-notes

Preconditions:

- Notes 在 `http://127.0.0.1:4173` 上处于健康状态。
- 这个用完即弃的数据目录中包含 `Quarterly plan`，其正文包含 `Draft budget`。
- `control-notes doctor` 报告了预期的 URL 和数据目录。

- **工具栏入口。** 选择 `Search` 按钮。运行 `control-notes browser click --role button --name "Search"`。出现名为 `Search notes` 的对话框，焦点位于其搜索框中。
- **键盘入口。** 关闭对话框，将焦点放到页面上，然后按 `/`。运行 `control-notes browser press --key "/"`。出现同一个对话框，且页面不会插入斜杠字符。
- **标题匹配。** 输入 `quarterly`。运行 `control-notes browser fill --role searchbox --name "Search notes" --value "quarterly"`。`Search results` 列表中包含 `Quarterly plan`，且不包含 `Grocery list`。
- **正文匹配。** 将查询替换为 `budget`。运行 `control-notes browser fill --role searchbox --name "Search notes" --value "budget"`。结果 `Quarterly plan` 依然可见，并带有正文匹配摘要。
- **打开结果。** 选择 `Quarterly plan`。运行 `control-notes browser click --role link --name "Quarterly plan"`。对话框关闭，编辑器标题显示为 `Quarterly plan`。
- **空状态。** 重新打开搜索并输入 `volcano`。运行 `control-notes browser fill --role searchbox --name "Search notes" --value "volcano"`。搜索完成后出现名为 `No matching notes` 的状态提示。
- **清空查询。** 选择 `Clear search`。运行 `control-notes browser click --role button --name "Clear search"`。搜索框变为空白，`Recent notes` 区域替换了结果列表。
- **CLI 匹配。** 从终端执行搜索。运行 `control-notes cli -- notes search "quarterly" --format json`。退出码为 `0`，stdout 包含一个标题为 `Quarterly plan` 的对象。
- **CLI 未命中。** 搜索一个不存在的值。运行 `control-notes cli -- notes search "volcano" --format json`。退出码为 `0`，stdout 为 `[]`。
- **证明。** 捕获填充有结果的状态。运行 `control-notes browser snapshot --aria --path artifacts/search/results.aria.txt` 和 `control-notes browser screenshot --path artifacts/search/results.png`。两份产物均明确显示了 Notes 应用、查询词以及 `Quarterly plan`。

## Gotchas

- 当编辑器或搜索框拥有焦点时按 `/` 会插入文本，而不是打开搜索。
- 搜索结果会在短暂防抖后更新。请等待结果列表或空状态出现，不要使用固定时长的休眠。
- 除非用户启用了 `Include archived`，否则已归档的笔记会被排除在外。
- CLI 默认输出人类可读格式。请使用 `--format json` 以获得稳定的断言。
- 打开一条结果会改变浏览器状态。在验证下一条查询之前，请重新打开搜索。
