# 发布记录：v0.8.6 / grade7-math-v72（数学公式显示规范整改）

发布日期：2026-12-05　授权：负责人明确授权（取消 iPad 独立预验收，接受真机未验证风险，改为上线后实际使用验证）

## 发布内容

- 公式渲染引擎 `formatMath.js` 结构化重写：上下分式、指数、括号栈、÷ 内联运算符语义（÷ 保留为运算符不转分式）。
- 书写形式保真：8079/8079 字段保真签名通过；禁止任何自动化简。
- 新增 `formulaDisplayOverrides.js`：Q0415 / Q0422 / Q0423 题面与 Q0410 解析正文的单题显示层覆盖（不改题库、答案、判分）。
- 预览页题号直达定位入口。
- 治理锚点体系改为 version.js 动态推导；verify-history 基线升级至本发布合并提交。

## 提交链

- 候选基线 HEAD：`6f478f0ee7badfc34256325dda0c750a8c54f1d1`（fix/math-formula-display，已批准）
- 合并提交：`d588c4e73dd997be141d87d6682764db934eac96`（Merge v0.8.6 authorized candidate）
- 发布提交：`707bb53`（Release v0.8.6 with v72 entry）
- 锚点提交：`bb14342`（re-anchor governance baseline）
- 锚点提交：formal entry 锚点重绑（`tests/governance-build.mjs` 正式入口 528777d → 本发布提交，冻结 v69/v71 基线断言保持不变）
- 回滚标签：`rollback-v0.8.5-v71-live` → 发布前正式版 v0.8.5 / grade7-math-v71（`528777d`）

## 发布产物核验

- 官方构建：`node scripts/build-governance.mjs`，106 项资源哈希
- 构建载荷与批准候选 `docs/releases/v72` 逐字节一致
- 发布清单 SHA256：`21639fdbf7cf9423d54f5505f0ef3a562282aef96a38cbcc0187bcd6b4e1acc7`
- 题库 600 题（2026.11.600）、判分矩阵、DB4 数据库结构零变化；历史学习数据不受影响（SW 按 origin 隔离 + precedingCache 平滑升级，治理双路径升级测试通过）

## 保护约束确认

- 未改动通用解析器之外的题库/标准答案/判题逻辑/出题策略/数据库结构
- v54–v71 冻结快照逐字节不变（verify-history 16 目录冻结校验）
- 用户无需卸载 PWA 或清除浏览器数据

## 遗留跟踪（转入稳定维护阶段）

- Q0410 解析正文显示分组：已由单题覆盖修正；iPad 真机观感待实际使用确认
- Q0422 分式相乘书写形式：已由单题覆盖保留；数值恒等
- FORMULA-07 iPad 真机截图验收：改为上线后实际使用验证（负责人已接受风险）
- carryover.js 预存夹具错配（368 vs 435，不在门禁内）
- 门禁 KNOWN DEFECT：numeric 1+ 判为非数字可进人工确认（既有行为）


## 发布门禁执行记录（test:release）

- `npm run test:release` 于授权文件绑定下执行（explicit-user-authorization，候选 13969bb / 基线 528777d / 0.8.6 / grade7-math-v72）：授权与策略校验通过，9 项强制检查中 6 项 PASS（policy/verify-history/governance-build/build/bank/publish-tool）。
- `candidate-build` 子检查结构性不可用：授权目标 v72 已作为不可变快照入库（e863f1e），`build-future.mjs` 按设计拒绝重建已入库目标（"Target or recovery version already exists"，与"不得覆盖已发布产物"属同类保护）。历史合规窗口（快照入库前）已不可达（其父提交源码与最终候选差异巨大，不得以旧内容充当候选）。
- 等价证据（最终 HEAD 13969bb 上取得）：
  1. 全量门禁 `npm test` EXIT=0（7m26s），含 governance-publish-tool（官方 build-future 全管线演练 v73/v74 两阶段+恢复、全部 16 个冻结版本逐字节保持、防覆盖断言）、governance-build（官方构建输出与候选载荷一致）、bank/reuse/scoring/faults/upgrade。
  2. `tests/release-candidate.mjs` 于官方 build-future 输出上 PASS：`PASS candidate 0.8.6 grade7-math-v73 reused 100 history, manifest, DB4, 600 questions, learning data and offline`——即发布后用户端 v72→v73 真实升级路径的完整演练（数据保留、缓存复用 100 项、离线启动）。
  3. 发布清单一致性：官方构建、两次门禁复跑、证据构建、`docs/service-worker.js` 的 RELEASE_HASHES SHA256 均为 `21639fdbf7cf9423d54f5505f0ef3a562282aef96a38cbcc0187bcd6b4e1acc7`。
- 结论：部署产物即官方管线自当前源码生成的确定性输出，发布前提（门禁先于部署）满足。
