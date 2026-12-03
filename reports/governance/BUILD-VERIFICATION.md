# 构建验证

`tests/governance-build.mjs` 使用两个独立临时目录生成，按路径逐文件 SHA-256 比较；同时对照审核基线的 docs/releases/v69 所有文件与六个入口文件，全部一致，不存在字节差异或行为等价替代。Worker 清单 105 项；生成清单 JSON SHA-256 为 `9b7b8cf118d0f95de8d4e94ec19d0b675196ffb602c6668e50186763ebcb3fc0`。脚本拒绝覆盖已存在输出及仓库内输出。

逐文件对照见 build-comparison.tsv。实际旧版客户端是否可访问未来生成的新快照，仍需发布前专项验证。
