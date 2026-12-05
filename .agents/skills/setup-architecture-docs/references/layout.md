# 架构视图最小成例

本例用“取件码只能成功一次”展示同一领域的四种视图。代码与测试路径仅演示链接的粒度，编写目标文档时要打开其真实实现和断言。

## README.md：按能力找到决策

````markdown
[取件运行时](runtime.md) · [需求映射](requirements.md)

```mermaid
flowchart TD
    domain["自助取件"] --> pickup["领取包裹"]
    pickup --> redeem["一次性核销"]
```

| 算法 | 读者的问题 |
|---|---|
| 一次性核销 | [重复提交为何不能再次开门？](redeem.md) |
````

## runtime.md：从输入追到输出

````markdown
```mermaid
flowchart TD
    ui["柜机"] -->|提交取件码| service["取件服务"]
    service -->|尝试核销并读取影响行数| store["取件记录"]
    service -->|返回开门或拒绝| ui
```

| 组件 | 状态归属与实现入口 | 展开阅读 |
|---|---|---|
| 取件服务与存储 | 取件记录持有码状态。[处理入口](../../src/pickup.py) | [重复提交如何裁决？](redeem.md) |
````

## redeem.md：一个决策的证据

````markdown
# 重复提交为何不能再次开门？

服务收到柜机提交的取件码，以一次条件更新核销。柜机按返回值决定是否开门。

```mermaid
flowchart TD
    input["收到取件码"] --> update["只更新仍可用的记录"]
    update --> ok{"更新了一行？"}
    ok -->|是| open["允许开门"]
    ok -->|否| reject["拒绝开门"]
```

首次提交可用码会更新一行；再次提交更新零行。两个请求同时到达时只有一个能成功。[条件更新](../../src/pickup.py) · [重复提交测试](../../tests/test_pickup.py)
````

## requirements.md：从产品承诺找到证据

````markdown
```mermaid
flowchart LR
    req["F01 核销取件码"] -->|同一码只允许开门一次| redeem["一次性核销"]
```

[原始条款](../requirements/PRD.md) · [核销决策及其实现、测试](redeem.md)
````
