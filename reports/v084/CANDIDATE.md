# v0.8.4 学习记录候选检查

基线：正式 main `11fd64abe666751322caa2a47b356cea137fec56`。仅供评审，未发布；发布授权仍阻断。

## 范围和口径

家长端历史任务页增加按实际提交日及打卡日分组的学习记录，月份和日均倒序；当前月无记录时默认展开最近有记录的月份，各月份独立展开。已保留原图表、时间范围筛选和任务详情。打卡天数按实际打卡日期去重；累计题数为已提交任务实际题量（包括明确未答和历史未知），并非假定所有题目均有可判定答案。首次正确率使用首次正确 /（首次正确 + 首次错误），历史未知另列。日期缺失的记录仍只进入现有总览，不猜测日期。

## 验证

- `node tests/v084-history-groups.mjs`：同月倒序、跨年、实际补做提交日、当前月无记录、空记录、历史 10 题与当前 12 题、未知排除分母、输入与统计不变，PASS。
- `node tests/v084-history-browser.mjs <local-preview>`：隔离 Edge 合成数据、独立展开、原筛选、明细、DB 读取前后不变、手机/iPad/桌面浅深色横向溢出、v0.8.4/v70，PASS。截图 `reports/v084/ipad-history.png` 为模拟数据，非 iPad 实机。
- `npm run test:historical`：历史 368 题快照链 PASS。
- 历史发布树 `scripts/verify-history.mjs` PASS；构建产物 `tests/governance-bank.mjs`：600 题、71 项资源 SHA-256 PASS；`tests/governance-current.mjs` PASS。
- `npm test` FAIL：现有 `tests/governance-build.mjs` 要求开发源码构建与已发布 v69 的 CSS/JS 和入口完全一致，本次展示变更使该断言失败。不能将其他未运行门禁检查标记为通过。
- `npm run test:release` 同样在上述构建检查提前失败，尚未到达其预设的最终发布阻断。门禁未修改或降低，发布阻断未解除。

## 版本和构建限制

权威开发源码的版本标记仍是 v0.8.3/v69；`tests/v084-build-preview.mjs` 仅在仓库外的全新隔离目录派生 v0.8.4/v70 供本地测试，重算资源哈希。该预览不是正式发布包，不可部署。现有 `scripts/build-future.mjs` 将当前开发资源放入输出的 v69 目录，现有逐字节检查不能验证此候选；需另行治理版本化构建和门禁，经独立审核及授权后才能发布。
