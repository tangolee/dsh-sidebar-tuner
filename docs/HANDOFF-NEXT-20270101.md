# sidebar-tuner · 2027-01-01 换机交接

> 仓库归档副本：机器私有路径已用占位符表示；复审报告 v1.0 已归档到 `docs/audits/2026-12-31-0.5.15-alpha-audit-fixes-review.md`（附 DOCX）。

> 更新时间：2026-12-31 14:37（Asia/Shanghai）  
> 仓库：`<repo>`
> 当前分支：`feat/0.5.15-alpha-audit-fixes`  
> 当前 HEAD / `origin/feat/0.5.15-alpha-audit-fixes`：`a675dc1`（随后本文件提交会推进一个 docs commit）  
> `main` / `origin/main`：仍为 `1581312`（alpha 分支尚未合并）  
> 当前版本：`0.5.15-alpha.12`（package / lock / `src/plugin.js` 一致；R-1/R-2/R-3 已在 alpha.12 闭合，见 CHANGELOG）
> 本地未跟踪文件：`docs/HANDOFF-NEXT-20261230.md`（旧电脑草稿，**未推送**，新电脑不会有）

## 1. 当前进展（已完成）

### 1.1 0.5.15 alpha 整改提交

分支：`feat/0.5.15-alpha-audit-fixes`（从 `main` `1581312` 创建）。

| Alpha | 提交 | 内容 | 验证 |
|---|---|---|---|
| alpha.1 | `76481cd` | A-06 mutator 抛异常原子回滚 | 单测 55/55 |
| alpha.2 | `d876706` | A-13 清理 bridge 冗余三元 | 单测 55/55 |
| alpha.3 | `b07ae3d` | A-11 `icons` + `workspaceIcons` 危险键过滤、无原型对象 | 单测 56/56 |
| alpha.4 | `68c5771` | A-05 body 18 属性 + 10 变量统一登记，补 `depth` / `card-depth` 清理 | 静态 21/21、单测 57/57 |
| alpha.5 | `88f6171` | A-07 `dshstGetState()` 深层冻结只读快照 | 单测 58/58 |
| alpha.6 | `c50d71f` | A-12 移除 `CHANGELOG.md` 忽略、明确审计文档策略 | 静态 22/22 |
| alpha.7 | `4f67efe` | A-14 标注预留 i18n 辅助 | 单测 58/58 |
| alpha.8 | `55c162a` | A-02 + A-17 设置入口结构化定位（旧账号菜单第一项，删除 8 语言菜单文案正则）、轮询/Observer/超时统一清理 | 静态 23/23、浏览器新增断言通过 |
| alpha.9 | `718ac89` | A-15 旧宿主冲突提示改非阻塞 `role="alert"` 提示条，移除 `window.alert` | 静态 24/24、延迟冲突页 smoke 通过 |
| alpha.10 | `eee208c` | A-09 新增 `scripts/coverage.mjs`（V8 inspector 精确覆盖 VM 源码）+ 阈值 | `npm run coverage` 通过，合计 81.0% |
| alpha.11 | `adeefe4` | A-18 新增 DSH `0.4.0-rc.2` 真实宿主基线；修复 npm 12 `npm pack --json` 解析 | `test:host` 四图 identical |

### 1.2 GitHub Actions 修改（也在 alpha 分支上）

- `a771b3b` `ci: alpha 分支纳入 CI 并加入覆盖率门禁`
- `a675dc1` `ci: 升级 actions 至 Node 24 runtime 主版本`（本次交接文档提交在此之后）

改动内容：

- `.github/workflows/ci.yml`
  - `push.branches`：`main` + `feat/**`
  - 新增 `workflow_dispatch`
  - 单测后新增 `npm run coverage`
  - Action 升级：`actions/checkout@v7`、`actions/setup-node@v7`、`browser-actions/setup-chrome@v2`
- `.github/workflows/release.yml`
  - release job 增加 `if: ${{ github.event_name == 'workflow_dispatch' || !contains(github.ref_name, '-') }}`，alpha/beta/rc tag 直接跳过而不是失败
  - 单测后新增 `npm run coverage`
  - 同样升级三个 Action 主版本
- 最新 CI（`a675dc1`）：run `52916159638`，**success**，0 annotations。

### 1.3 当前验证基线

- 静态门禁：`node scripts/check.mjs` **24/24**
- 单元测试：`npm test` **58/58**
- 覆盖率：`npm run coverage` 全部过阈值，合计 **2037/2516 = 81.0%**
  - `src/store.js` 95.7%（阈值 95）
  - `src/i18n.js` 97.6%（阈值 97）
  - `src/bridge.js` 77.8%（阈值 77）
  - `src/picker-controls.js` 100%（阈值 100）
  - `src/rail-geometry.js` 50.0%（阈值 50）
  - `src/rail.js` 26.3%（阈值 26）
  - 仅统计 Node 单测实际加载的 VM 源码；不等于全部 18 个源文件、React 组件或 CSS。
- 浏览器 smoke：`npm run test:e2e` 通过（timeline + sidebar）
- 构建：`client.js` 488,194 bytes（alpha.11）；`client.js.map` 已同步；CI 校验可复现
- 真实宿主：当前宿主 `0.4.0-rc.2`（build `327753d5…`）通过 `test:host`
  - 专用隔离 profile：`E:/AI/cache/dsh-sidebar-tuner-host-profile`（只作测试，不读写个人 desktop profile）
  - 新基线目录：`tests/host/baselines/win32-x64-dsh-0.4.0-rc.2-dsf-1/`
  - manifest：host `0.4.0-rc.2` / plugin `0.5.15-alpha.11` / 视口 1280×820 CSS @1x / zh-CN
  - 四张图：`01-native-light.png`、`02-settings-light.png`、`03-floating-light.png`、`04-floating-dark.png`
  - 旧基线（0.5.11/0.5.12，宿主最高 rc.1）保留为历史，不再作为当前版本通过证据

### 1.4 仍未做 / 后续路线

- **A-16**：npm 0.5.14 的 README 旧快照问题，等冷却结束后发 `0.5.15` 解决。
- **阶段 1**：ESLint/JSDoc/Prettier 最小工具链尚未开始。
- **阶段 2**：`src/host-contract.js` 契约层（当前实测口径：5 槽名、4 服务、20 本地类名、23 宿主 data-*、27 CSS 变量）尚未开始。
- **阶段 3**：ESM + bundler + 实时源码覆盖率阈值（当前覆盖率是 VM 测试口径）尚未开始。
- **阶段 4**：ADR / CONTRIBUTING / 治理流程尚未开始。
- **Lucide 升级**：当前 1.94.0，上游最新 1.97.0（16 个新图标；项目现有 326 枚中只有 `users` 几何变化）。**不要混入 0.5.15 发布补丁**，另开分支/PR。
- **市场页**：`https://awesome-dsh-plugin.com/p/tangolee/dsh-sidebar-tuner/` 之前仍显示 v0.5.3；已提 issue `#28258` 请求定向刷新。明天发布前/后检查是否已刷新；若仍未刷新，跟进/评论 `#28258`。`screenshots.json` 已为 8 张，符合 1–8 限制。

## 2. 明天换电脑后的操作顺序

### 2.1 克隆与复现验证

```powershell
git clone https://github.com/tangolee/dsh-sidebar-tuner.git
cd dsh-sidebar-tuner
git fetch origin
git switch -c feat/0.5.15-alpha-audit-fixes --track origin/feat/0.5.15-alpha-audit-fixes
node -v        # 推荐 Node 24.x（CI 使用 Node 24.22.3；旧机也在 26.15.1 验证过）
npm ci
node scripts/check.mjs
npm test
npm run coverage
npm run test:e2e
```

- 未安装 Chrome 时先安装，或设置 `CHROME_PATH`。
- GitHub CLI：`gh auth login` / `gh auth status`。

### 2.2 npm 冷却结束后配置 Trusted Publisher

**以操作者最终规则为准：2027-01-01 20:00（Asia/Shanghai）以前禁止任何 npm 操作**，即使 npm 页面显示冷却更早结束也等到 20:00。此前不要做 npm login/trust/view/publish，也不要使用旧 bypass key。

```powershell
npm login --registry=https://registry.npmjs.org/
npm whoami
npm trust github dsh-sidebar-tuner --file release.yml --repo tangolee/dsh-sidebar-tuner --allow-publish --yes
npm trust list dsh-sidebar-tuner
```

网页方式：npmjs.com → `dsh-sidebar-tuner` → Settings → Trusted Publisher → GitHub Actions：

- Organization/user：`tangolee`
- Repository：`dsh-sidebar-tuner`
- Workflow filename：`release.yml`
- Environment：留空
- Allow：`npm publish`

旧 key 文件 `<旧机 npmkey 目录>/npm临时30天发布key.txt（已作废，不再使用）` 不要再用；恢复码 `<旧机 npmkey 目录>/npm_recovery_codes.txt（敏感，绝不提交）` 不要公开/提交。

发布工作流默认不执行 npm 发布。Trusted Publisher 生效后才打开门禁，并保留 GitHub-only 能力：

```powershell
gh variable set NPM_TRUSTED_PUBLISH_ENABLED --body true
gh variable list
```

未设置或值为 `false` 时，`release.yml` 仍运行构建/校验/打包并创建或更新 GitHub Release，但跳过 npm publish 步骤。

### 2.3 收口 `0.5.15` 正式版（在 alpha 分支上）

1. **改版本号**（当前是 `0.5.15-alpha.11`）：

   ```powershell
   npm version 0.5.15 --no-git-tag-version --ignore-scripts
   ```

   再把 `src/plugin.js` 的 `const DSHST_VERSION = '0.5.15-alpha.11';` 改成 `'0.5.15'`。浏览器 smoke 的版本断言已改为读取 `package.json`，无需手改。

2. **更新 README 正式版引用**：`README.md` / `README.en.md` 中当前版本、GitHub Release 链接/附件名、npm 安装命令、数字版本说明从 `0.5.14` 更新到 `0.5.15`。  
   截图 URL 可继续用 `assets/screenshots/0.5.14/...`（当前已全是绝对 raw URL；不要再出现旧顶层路径或相对 `assets/screenshots/custom-colors.png`）。

3. **CHANGELOG 增加正式版段**：在 `CHANGELOG.md` 顶部 alpha 段之前加：

   ```markdown
   ## 0.5.15 — 2027-01-01
   ```

   然后把 0A/0B 改动汇总进去。`release.yml` 用 `awk` 提取 `^## 0.5.15([[:space:]]|$)`，alpha 段 `## 0.5.15-alpha.11` 不会误匹配。保留 alpha 历史段或另整理均可。

4. **重建并验证**：

   ```powershell
   node build.mjs
   node scripts/check.mjs
   npm test
   npm run coverage
   npm run test:e2e
   ```

5. **处理新电脑的真实宿主基线**：
   - 先确认新机 DSH Desktop 是否已安装；本机记录是 `0.4.0-rc.2`，若新机版本不同需先看兼容范围/契约（`engines.dsh` 目前 `>=0.3.0-rc.1 <0.4.0 || >=0.4.0-alpha.1 <0.5.0-0`）。
   - 版本升到 `0.5.15` 后设置页截图里的版本字串会变，而且新机器渲染像素可能不同，**必须重新生成 baseline**，不能沿用旧电脑的 `pluginVersion: 0.5.15-alpha.11`：

   ```powershell
   $env:DSH_HOST_EXE = 'D:\Program Files\DSH\DeepSeek Harness.exe'   # 按新机实际路径改
   # 如果 E:\AI\cache 不存在，脚本会使用用户目录 .cache 下的专用 profile；也可显式：
   # $env:DSH_HOST_PROFILE_DIR = 'E:\AI\cache\dsh-sidebar-tuner-host-profile'
   npm run test:host:update
   npm run test:host
   ```

   只使用脚本自己的专用 profile，不要指向个人 `DSH_HOME`。若新机宿主版本不同，会生成新的 `win32-x64-dsh-<hostVersion>-dsf-<n>/` 目录，将新目录与 manifest 一并提交；旧基线与旧宿主基线作为历史保留。

6. **提交正式版变更**（包括更新后的 `tests/host/baselines/...`）：

   ```powershell
   git add package.json package-lock.json src/plugin.js client.js client.js.map CHANGELOG.md README.md README.en.md tests/host/baselines
   git commit -m "release: 0.5.15 正式版（审计整改 0A/0B、A-09 覆盖率与 A-18 rc.2 基线）"
   git push
   ```

### 2.4 合并 main 并发布

0.5.15 支持先发 GitHub、后发 npm：

- GitHub-only 先行：合并 `main` 后推送稳定 tag `v0.5.15`；在 `NPM_TRUSTED_PUBLISH_ENABLED` 未设置或为 `false` 时，工作流只验证、打包、发布 GitHub Release，npm 步骤跳过。
- 次日 npm 补发：冷却结束并配置好 Trusted Publisher 后，先确认运行中的工作流没有旧任务，再设置 `NPM_TRUSTED_PUBLISH_ENABLED=true`，对已存在的 tag 手动运行：

```powershell
gh workflow run release.yml -f tag=v0.5.15
gh run list --limit 5
gh run watch <run-id> --exit-status
```

- `v0.5.15` 是稳定三段 semver；标签必须已存在并与 package.json 一致。
- `release.yml` 会依次跑 build → 产物一致性 → check → test → coverage → e2e → 提取 CHANGELOG → `npm pack`；npm 门禁开启时执行 OIDC `npm publish --provenance`，GitHub Release 已存在时用 canonical `npm pack` 资产 `--clobber` 替换。若 npm 已发布但后续失败，可幂等重跑同一 workflow_dispatch。
- 发布后核对：

```powershell
npm view dsh-sidebar-tuner@0.5.15 version dist-tags --json
npm view dsh-sidebar-tuner@0.5.15 readme | Select-String 'assets/screenshots'
gh release view v0.5.15
```

  - `latest` 应指向 `0.5.15`
  - README 应为新快照：绝对 raw URL、无旧顶层截图路径、无相对 `](assets/screenshots/...)`
  - GitHub Release 附件应为 `dsh-sidebar-tuner-0.5.15.tgz`

## 3. 关键文件与路径

- 仓库：`<repo>`（换机后以新 clone 路径为准）
- 分支工作流：
  - `.github/workflows/ci.yml`
  - `.github/workflows/release.yml`
- 覆盖率：`scripts/coverage.mjs`、`npm run coverage`
- 真实宿主 smoke：`tests/host/real-host-smoke.mjs`、`npm run test:host`、`npm run test:host:update`
- 当前 rc.2 基线：`tests/host/baselines/win32-x64-dsh-0.4.0-rc.2-dsf-1/`
- 源码：`src/`；构建：`build.mjs`；产物：`client.js`、`client.js.map`
- 审计文档（**不在 Git 仓库内**，旧电脑本地路径，换机需手动拷贝）：
  - `<旧机审计输出目录>\dsh-sidebar-tuner-整改清单与规约-v1.1.md`
  - `<旧机审计输出目录>\stage3\dsh-sidebar-tuner代码审计与优化技术方案-v1.1.docx`
  - 同名 `.pdf` 预览在 `stage3/`
- 旧交接草稿（本地未跟踪，未推送）：`docs/HANDOFF-NEXT-20261230.md`

## 4. 已知注意事项 / 风险

1. **不要推 alpha tag**：之前 alpha 都只推特性分支提交，没有 `v0.5.15-alpha.*` tag。Release workflow 已加 job `if`，带 `-` 的 tag 会跳过，但仍不要把 alpha tag 当作发布。
2. **主分支尚未更新**：`main` 还是 `1581312`，只有 alpha 分支含 11 个整改提交和 workflow 改动。合并用 `--ff-only` 即可（分支基于 main 创建）。
3. **基线版本绑定**：新 baseline manifest 的 `pluginVersion` 是 `0.5.15-alpha.11`；升到 `0.5.15` 后必须 refresh。以后若继续发 alpha.12，要么同步刷新 baseline，要么在真宿主 smoke 对版本号文本做归一化比较。
4. **真宿主首次 warm**：首次全新专用 profile 的 warm 轮曾偶发一次折叠态拖拽 preview 未移动，随后 measure 与独立 `test:host` 均通过；`real-host-smoke.mjs` 保留了 DEBUG 探针（命中元素/几何/状态），若复现先看 `DSH_HOST_DEBUG=1` 的输出。
5. **npm 12 pack JSON 兼容**已修在 `packPlugin()`：数组与按包名对象两种形状都支持。
6. **覆盖率口径**：当前 `npm run coverage` 只统计 VM 单测加载的 6 个源码文件；不要把它写成全仓覆盖率。React/CSS/UI 由浏览器 smoke + 真宿主基线覆盖。
7. **A-09 阈值**是防回退下限而非满分目标；尤其 `rail-geometry.js` 仅 50%，后续可以补测但不要降低阈值。
8. **`docs/AUDIT-*.md`** 仍作为本地草稿忽略；正式审计/ADR 按约定放未被忽略的 `docs/audits/` 后再入库（A-12 只改了 CHANGELOG 忽略和注释）。
9. **旧 npm 包 README**：`0.5.14` 快照旧路径问题只能靠发 `0.5.15` 更新；市场详情页走 GitHub raw，不等同 npm README。
10. **市场 issue #28258**：检查是否已刷新；GitHub README/截图已在 main，但市场夜间 build 读取缓存，必要时重新提/评论。
11. **Lucide**：本分支未升级；1.94.0 → 1.97.0 作为独立后续任务。

## 5. 最短 Happy Path（TL;DR）

```powershell
# 新电脑
git clone https://github.com/tangolee/dsh-sidebar-tuner.git
cd dsh-sidebar-tuner
git switch -c feat/0.5.15-alpha-audit-fixes --track origin/feat/0.5.15-alpha-audit-fixes
npm ci
node scripts/check.mjs; npm test; npm run coverage; npm run test:e2e

# 冷却后
npm login --registry=https://registry.npmjs.org/
npm trust github dsh-sidebar-tuner --file release.yml --repo tangolee/dsh-sidebar-tuner --allow-publish --yes

# 正式版收口（版本/README/CHANGELOG 后）
node build.mjs
node scripts/check.mjs; npm test; npm run coverage; npm run test:e2e
$env:DSH_HOST_EXE = 'D:\Program Files\DSH\DeepSeek Harness.exe'
npm run test:host:update; npm run test:host
git add ...; git commit -m "release: 0.5.15 正式版（...）"; git push

# 合并与发布
git switch main; git pull --ff-only
git merge --ff-only feat/0.5.15-alpha-audit-fixes; git push origin main
git tag -a v0.5.15 -m "v0.5.15"; git push origin v0.5.15
gh run list --limit 5
```

发布后截图：`npm view dsh-sidebar-tuner@0.5.15 readme` 应含绝对图片地址且不含旧 `assets/screenshots/hero-1280x640.png` 等顶层旧路径。
