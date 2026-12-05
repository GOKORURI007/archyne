# 渲染图表

使用 npm 包 `pele@1.9.0` 渲染你展示的每一个 `.mmd` 文件，并将 SVG 提供给用户。在仓库外部安装一次 Pele 即可。将每个 SVG 写入其对应 `.mmd` 文件的同级目录，保持文件名相同。API 位于 https://pele.run/api。将 `{ limit: 1_000_000, outputLimit: 8_000_000, maxEdges: 10_000 }` 作为 `render` 的选项传入。Pele 的默认值比 500 个状态的图表可能达到的规模要小。当 Pele 抛出 `PeleError` 时，向用户展示 Mermaid 文本和该错误信息。

## 颜色

Pele 会忽略 Mermaid 的 `theme` 和 `themeVariables`。请在 `.pele` 上设置其 `--pele-*` CSS 变量，完整列表见 https://pele.run/theming。该命令会为每个状态赋予其所属分组的颜色类，例如 `class sN teal`。它还会用 `class sN breaks` 或 `class sN mayBreak` 标记每个问题状态，用 `class sN bugPath` 标记通往 bug 的最短路径上的每个状态，并用 `class sN repeats` 标记 `PROPERTY` 反例中无限重复的每个状态。Pele 会把这些类加在状态节点上，请通过 CSS 为这些类着色。

`.mmd` 文件中为 `breaks` 和 `mayBreak` 写了 `classDef` 行，以便任何 Mermaid 查看器都能显示 bug 标记；其中没有为分组颜色、`bugPath` 或 `repeats` 写 `classDef`。Pele 会把每个 `classDef` 的颜色写为节点上的 `style` 属性，而 `style` 属性的优先级高于普通 CSS 规则。因此下面这些标记规则使用了 `!important`。如果不加 `!important`，深色主题下仍会保留浅色模式的标记颜色。bug 标记设置填充色和文字颜色，而 `bugPath` 和 `repeats` 设置边框样式。请把标记规则放在分组颜色规则之后，以便标记能覆盖在分组颜色之上显示。

下面这些颜色仅供参考，它们沿用了旧版 skill 中的配色。将它们放在每个 SVG 开头的 `<style>` 元素中。这样每个 SVG 就能自动跟随查看器的浅色或深色主题设置。

```css
.pele {
  --pele-bg: #ffffff;
  --pele-fg: #1c1c1c;
  --pele-muted: #656565;
  --pele-line: #808080;
  --pele-surface: #fcfcfc;
  --pele-surface-alt: #f1f1f1;
  --pele-border: #c9c9c9;
}
.pele .blue rect { fill: #c3e0ff; }
.pele .orange rect { fill: #f0d3bf; }
.pele .purple rect { fill: #e3d5ff; }
.pele .yellow rect { fill: #f0dcbf; }
.pele .teal rect { fill: #bfe3df; }
.pele .tan rect { fill: #e5d9ce; }
.pele .pink rect { fill: #ffcbe6; }
.pele .breaks rect {
  fill: #ffecee !important;
  stroke: #e72e3b !important;
  stroke-width: 2.5px !important;
}
.pele .breaks text {
  fill: #cd2834 !important;
}
.pele .mayBreak rect {
  fill: #fff3e6 !important;
  stroke: #e8730c !important;
  stroke-width: 2.5px !important;
}
.pele .mayBreak text {
  fill: #b85a06 !important;
}
.pele .bugPath rect {
  stroke: #1680f3 !important;
  stroke-width: 2.5px !important;
}
.pele .repeats rect {
  stroke: #9b35d6 !important;
  stroke-width: 2.5px !important;
  stroke-dasharray: 6 3;
}
@media (prefers-color-scheme: dark) {
  .pele {
    --pele-bg: #1f1f1f;
    --pele-fg: #f5f5f5;
    --pele-muted: #acacac;
    --pele-line: #939393;
    --pele-surface: #121212;
    --pele-surface-alt: #2c2c2c;
    --pele-border: #4e4e4e;
  }
  .pele .blue rect { fill: #1b3857; }
  .pele .orange rect { fill: #573117; }
  .pele .purple rect { fill: #3c2e57; }
  .pele .yellow rect { fill: #573d17; }
  .pele .teal rect { fill: #174641; }
  .pele .tan rect { fill: #3d3127; }
  .pele .pink rect { fill: #57233e; }
  .pele .breaks rect {
    fill: #2e2021 !important;
    stroke: #cf2b35 !important;
  }
  .pele .breaks text {
    fill: #ff6463 !important;
  }
  .pele .mayBreak rect {
    fill: #2e2619 !important;
    stroke: #d0700f !important;
  }
  .pele .mayBreak text {
    fill: #ffa257 !important;
  }
  .pele .bugPath rect {
    stroke: #116dd2 !important;
  }
  .pele .repeats rect {
    stroke: #9a3fcf !important;
  }
}
```
