## Agent skills

### Issue tracker

在 `.scratch/` 下以 Markdown 跟踪规格和工单。详见 `docs/agents/issue-tracker.md`。

### Triage labels

工单的 `Status:` 字段使用五个默认状态。详见 `docs/agents/triage-labels.md`。

### Domain docs

采用单一上下文布局，术语表位于根目录，架构决策记录位于 `docs/adr/`。详见 `docs/agents/domain.md`。

## Project Docs

- 确定功能范围或验收条件时，阅读 [PRD](docs/requirements/PRD.md)。产品决定变化后使用 `$maintain-requirement-docs`。
- 修改运行时流程、算法分支或组件职责时，阅读[架构与算法索引](docs/algorithms/README.md)，使用 `$maintain-architecture-docs` 核对实现与证据。
- 一项变更同时影响产品行为与实现时，使用 `$maintain-project-docs` 同步需求编号、验收和实现映射。
