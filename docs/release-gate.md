# 前端发布门禁（Zer0Drv/blog#58）

## 正常发布

CD 依赖顺序是 `gate → ci → attest → deploy`。`ci` 调用同一提交中的完整 `.github/workflows/ci.yml`，保留 Node 24 / pnpm 12、锁文件严格安装、全量测试、生产构建和产物上传。新增集成/E2E job 放入该 CI 后，也必须完成，调用方才会得到成功结果。不要给必需 job/测试步骤添加条件跳过或 `continue-on-error`。

CI checkout 固定 `github.sha`，测试和构建成功后再次核对 HEAD，生成 `release.json`，记录完整提交 SHA、工作流链接、全部文件的大小与 SHA-256。只有这些步骤完成且上传成功后，才能正常部署。CD 消费同一次调用的 `frontend-dist-<完整 SHA>` artifact，提交不一致、CI 仍在运行/失败/取消/跳过、缺少产物均不放行。独立 push/PR CI 继续保留；因此 main 正常发布仍会有独立 CI 与发布专用 CI 两次运行，与原来 CI/CD 各做 test/build 的成本接近。

准备发布的 main 提交通过完整 CI 后，GitHub 托管的 `attest` job 会核对同次构建的 SHA、运行链接和文件清单，再通过 GitHub Artifact Attestations 签署 `dist/release.json`。只有该 job 需要 `id-token: write` 和 `attestations: write`。PR、跳过部署及历史回滚均不签署。

部署沿用 `production` 审批。自托管 runner 按 run ID 和 attempt 隔离工作目录，下载同次产物和签名证明，验证清单、SHA、工作流来源与签名。任一校验失败都不会写入存储。部署机须安装支持 `gh attestation verify --bundle --repo --signer-workflow --source-ref --source-digest --deny-self-hosted-runners` 的 GitHub CLI，能访问 GitHub API 及 Sigstore 信任根服务，并配置 Git Bash、Node 24 与 MinIO Client。

归档桶 `blog-frontend-releases/sha-<8位>/` 同时保存 `dist/` 和独立的 `release.sigstore.json`。GitHub artifact 仍保留 90 天，签名归档的验证不依赖该临时副本。锁内先检查目标前缀，已有归档只允许同一次运行在清单完全相同、内容和签名复核成功时复用。短 SHA 冲突、其他运行或不完整归档会阻断部署。归档写入中断需由维护者检查该前缀并保留现场，禁止直接覆盖或置空归档。建议存储侧同时启用版本保护，脚本无法阻止其他凭据改写对象。

## 发布与回滚的切换顺序

两条路径共用 `activate-frontend.sh`。先同步静态资源，保留旧文件。资源同步成功再更新 `index.html`，最后写入 `release.json`。分步写入无法提供跨对象事务，若入口已更新但清单写入失败，按失败发布处理，排查后重跑同一运行的失败 job。

共享部署锁旁的 `.deployment.lock.frontend-assets.json` 记录已核验过的 Vite 哈希文件。切换前先保护新版本引用的资源，回滚重新引用时取消旧清理计时。网关冒烟通过后，脚本从线上桶复核清单摘要，再将本次不再引用的资源标记为退役。至少 7 天后，在下一次成功冒烟后逐个清理符合命名规则的退役文件。不会清空桶或清理历史归档、未登记的存量文件以及普通静态文件。保留该部署机上的状态文件，新部署机缺少历史记录时将从新发布重新登记。

## 手动运行与回滚

手动发布与回滚只允许选择 main。push 消息中的 `[skip cd]`（大小写不敏感）继续跳过 CD，独立 CI 照跑；显式手动运行不继承跳过标记。`rollback_tag` 只接受 `sha-` 加 8 位小写十六进制标识，避免把任意分支或路径当作归档。

回滚跳过当前 CI、构建和签名，仍需 production 审批、[历史归档认证与兼容性检查](rollback-certification.md)和恢复后的网关冒烟。任何证明、历史运行或现场兼容信息不完整时停止。

## 验证边界

`pnpm test --maxWorkers=1 tests/` 使用本地临时文件和外部服务替身检查发布脚本、证明验证请求、旧版回退限制、共享锁、切换顺序与延迟清理。Windows 上若部署配置路径的 Git Bash 不存在，可设 `WORKFLOW_TEST_BASH`；该环境缺少 Bash 时只跳过脚本子进程用例。CI 的 Ubuntu runner 会执行全部用例。

运行 `pnpm test`、`pnpm build`；工作流语法另用 actionlint 验证。合并后首次 main 发布需确认完整 reusable CI 调用、artifact 下载、校验与 MinIO 同步。测试和本地验证不运行生产同步，也未把真实浏览器或网关业务冒烟计为通过。

正常发布在同步后执行[网关首页/文章/API 冒烟](gateway-smoke.md)，记录精确前端 SHA 与检查结果，失败令 CD 失败且不自动回滚。实际部署证据以合并后 CD artifact 为准。[隔离浏览器 E2E](browser-e2e.md) 是完整可复用 CI 中的必需 job，两仓独立发布都等待其成功。其他前后端过渡组合、历史回滚后验证和备份恢复演练仍待完成。
