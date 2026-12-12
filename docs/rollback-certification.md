# 历史前端回滚认证（#58、#147）

从 main 的 CD 手动运行，填写 `sha-<8位>` 并完成 production 审批。工作流先从 MinIO 下载整个归档前缀至该 run 和 attempt 独占的临时目录，再按顺序检查以下条件。

1. 核对完整提交 SHA、文件清单及 SHA-256。清单指向的原始运行必须来自本仓 main 上成功的 CD，且 GitHub 返回的完整任务列表包含成功的 build 和 browser-e2e。
2. 从原始任务列表判断签名要求。存在 `attest` 时该任务必须成功，使用归档的 `release.sigstore.json` 对 `dist/release.json` 执行 `gh attestation verify`，限定仓库、main、完整提交、CD 工作流和 GitHub 托管 runner。签名缺失、验签失败或签名任务跳过都会中止，没有降级路径。
3. 仅无签名任务的历史运行仍需下载该次运行的原始 Actions artifact，对比清单和文件。原始产物超过 90 天保留期后若不可获取，拒绝该旧版回滚。所有版本仍需能从 GitHub 获取历史 CD 运行和任务记录。
4. 对照当前网关、后端 revision、Flyway schema 与 checksum，精确匹配 `.github/release-compatibility.json` 中的组合。仓库变量 `FRONTEND_ROLLBACK_COMPATIBILITY` 可提供同格式完整矩阵，添加版本前须保存兼容测试证据，无法绕过来源或签名检查。

全部通过后才用已核验的本地副本按[发布顺序](release-gate.md)切换。随后执行实际网关冒烟，确认后端身份未改变。发布及回滚失败时均保留证据并停止后续清理，不自动再次回滚。

## 共享操作锁

两仓部署与备份共用 `E:\dev\zer0drv\.deployment.lock`。前端持有者格式为 `blog-ui-<run_id>-<run_attempt>`，加锁脚本结束后部署仍会继续，进程 PID 不能证明锁已失效。只在锁的最后修改时间超过 6 小时、GitHub API 确认本仓 main CD 对应的精确 run 和 attempt 已结束且持有者未变化时，前端才会原子替换旧锁。其他仓库、备份、未知格式、查询失败或未结束的锁均保留。若恢复中断留下同目录 `.deployment.lock.recover`，由维护者核对两仓 Actions 及部署机正在运行的操作后再人工处置。

## 已有兼容证据

本轮旧前端 `42185de65f161a484188818cca2e1079e0d72a73` 与后端
`028652b908c6dc29a9dc51b06759ff1905267c2a` 在干净 checkout、独立真实依赖上通过
Chromium 6/6（含 TOTP），run ID `94922602556c41e7be46a60b78c9f779`。
完整现场记录见后端 `docs/compatibility-2026-10-20.md`；尚未执行生产回滚。
