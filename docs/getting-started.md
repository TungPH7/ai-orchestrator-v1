# Bắt đầu với AO Kit

> Spec: [SPEC-project-scaffold.md](../SPEC-project-scaffold.md) mục 2.7. Mọi lệnh, đầu ra, thời gian và chi phí trong tài liệu này lấy từ lần chạy thật: `ao-green` (phần 3), `ao-brown` (phần 4), `shop` (phần 5), Epic `SMP-23` của `ao-sample` (phần 6), Epic `SHOP-7` của `shop` (phần 7), và `/ao-run` trên Epic `SHOP-81` của `shop` (phần 9). Repo `ao-green`, `ao-brown` và space `AOG` đã xóa ngày 2026-11-25, còn `ao-sample` được archive; lệnh và kết quả ở đây vẫn đúng như lúc chạy.

> **Muốn agent làm setup cùng bạn?** Đọc [quick-start.md](quick-start.md): mở Claude Code trong thư mục trống, gõ "Làm theo `<kit>/ao-kit-setup.md`". Từng bước và thư mục dự án có gì sau mỗi bước: [setup-steps.md](setup-steps.md). Tài liệu này vẫn là chỗ tra lệnh, đầu ra thật và lỗi đã gặp.

Tài liệu này dành cho dev chưa dùng kit. Bạn đọc từ trên xuống: chuẩn bị một lần, dựng dự án, rồi làm một tính năng từ ý tưởng tới Production. Mỗi lệnh có bốn ý: làm gì, gõ khi nào, kết quả mong đợi, lỗi thì làm gì.

Trong tài liệu, `<kit>` là thư mục bạn clone kit về, ví dụ `D:/work/ai-orchestrator`. Mọi lệnh gõ trong Git Bash.

## 1. AO Kit là gì, ai làm gì

AO Kit đưa một tính năng đi qua đủ các bước của một quy trình phát triển (SDLC): viết spec, lập plan, code theo TDD, review, QA, release. Phần lớn công việc do các agent AI làm. Bạn chỉ quyết ở các gate, và bấm vài nút trên Jira.

| Ai | Làm gì | Ở đâu |
|---|---|---|
| **Bạn** | Mô tả ý tưởng, trả lời câu hỏi, duyệt ở 5 gate, bấm các nút chuyển trạng thái trên Jira mà agent không được bấm | Chat với Claude, Jira, GitHub |
| **Claude ở phiên chính** | Nhận lệnh `/ao-*` của bạn, kiểm trạng thái, gọi đúng agent theo đúng thứ tự, tóm tắt kết quả và hỏi bạn khi cần | Claude Code trong thư mục dự án |
| **11 agent** | `ba` viết SPEC và tạo item, `ux` vẽ màn hình, `seo` viết phần SEO của SPEC, `sa` viết plan, `fe-dev` và `be-dev` code, `reviewer` và `security` review, `qa` kiểm, `devops` lo CI và release, `pm` tổng hợp | Phiên Claude Code riêng, do `ao-step` mở |
| **Script trên GitHub và VPS** | `CI` chạy test, `merge-gate` merge PR đủ điều kiện, `jira-sync` chuyển item theo sự kiện PR và deploy, deployer trên VPS deploy và chạy smoke test, `audit` chặn commit không qua cổng | GitHub Actions, VPS |

**Một vòng, từ ý tưởng tới Production:**

```mermaid
flowchart LR
  I[Ý tưởng] -->|/ao-intake| E[Epic trên Jira]
  E -->|bấm Start spec, /ao-spec| G1{{Gate 1: duyệt SPEC}}
  G1 -->|/ao-plan| G2{{Gate 2: duyệt plan}}
  G2 -->|/ao-plan lần hai, /ao-build| PR[PR nháp]
  PR -->|/ao-preview, /ao-fix, /ao-review| G3{{Gate 3: approve PR}}
  G3 -->|merge-gate merge, deploy Development| QA[/ao-qa rồi bấm Accept/]
  QA -->|/ao-release| G4{{Gate 4: cắt release}}
  G4 -->|/ao-ship| G5{{Gate 5: approve PR release}}
  G5 -->|deploy Production| P[Bấm Release, Complete Epic]
```

| Gate | Bạn làm gì |
|---|---|
| ① Duyệt SPEC | Đọc `spec.md` và `design.md` trong PR tài liệu, rồi bấm `Approve spec` trên Epic |
| ② Duyệt plan | Đọc `plan.md`, rồi bấm `Approve plan` trên Epic. Từ C1, mỗi dòng Task List của plan ghi mức của item (`light`, `standard`, `heavy`), effort khi item khó, `seo:` khi item chạm màn hình có SEO, và `review: skip` hay `review: on` khi bạn yêu cầu. Mục New Libraries kê thư viện mới, mà `/ao-plan` kiểm bằng `dep-check`. Bạn duyệt cả các mục này ([dev-workflow.md](dev-workflow.md), mục Mức quy trình) |
| ③ Approve PR | Đọc báo cáo review và diff, rồi approve PR. `merge-gate` merge; PR sửa đường dẫn được bảo vệ thì bạn tự merge. Item bỏ review (nhãn `ao-review-skip`, hay `review: { default: off }` của `project.yaml`) không có báo cáo, chỉ có dấu vết `Review skipped`: đọc kỹ diff của các file Nguy cấp mà chỗ dừng liệt kê ([quality-gates.md](quality-gates.md), mục Bật hay tắt review theo item) |
| ④ Cắt release | Đọc điểm cắt và danh sách item mà `/ao-release` in ra, rồi gõ `/ao-release <vX.Y.0> <sha>` |
| ⑤ Approve PR release | Thử trên Staging, đọc PR release, rồi approve |

Giữa các gate, phần 6 và phần 7 gõ từng lệnh. Từ C2, `/ao-run <EPIC>` gõ các lệnh đó thay bạn, nhiều lệnh cùng lúc, và dừng ở mọi việc của bạn: gate, PR nháp chờ xem trước, `Accept`, câu hỏi (phần 9, mục Chạy cả Epic bằng `/ao-run`).

## 2. Chuẩn bị một lần

Phần này làm **một lần cho mọi dự án**, trừ khi có ghi "mỗi dự án".

### 2.1 Công cụ trên máy

| Công cụ | Bản | Cài | Kiểm |
|---|---|---|---|
| Node.js | 24 | nodejs.org, bản LTS 24 | `node --version` in `v24.…` |
| Git for Windows | mới nhất | git-scm.com; có sẵn Git Bash | `git --version` |
| GitHub CLI | 2.102.0 trở lên | `winget install GitHub.cli`, rồi `gh auth login` | `gh --version` |
| Claude Code | mới nhất | trang tải của Claude Code; mở `claude` một lần để đăng nhập | `claude --version` |

### 2.2 Tài khoản

| Việc | Làm một lần | Hướng dẫn |
|---|---|---|
| Site Jira Cloud, hai service account (`orchestratoragent`, `orchestratorci`), group, workflow, field | Có | [docs/jira-setup.md](jira-setup.md) mục 1–8 |
| Hai GitHub App `ao-dev`, `ao-review`, key của chúng trên máy; App `ao-merge` của `merge-gate`, key của nó không nằm trên máy (phần 3, bước 6) | Có | [docs/github-apps-setup.md](github-apps-setup.md) mục 1, 2, 4, 8 |
| VPS và deployer, App `ao-deploy` mà deployer dùng để đọc repo | Có | [docs/vps-setup.md](vps-setup.md) mục 1–11, [docs/github-apps-setup.md](github-apps-setup.md) mục 7. Mỗi dự án lên VPS cài thêm App này vào repo (phần 5, bước 8) |

### 2.3 Biến môi trường

Token và key không bao giờ gõ vào chat hay vào dòng lệnh. Bạn đặt chúng làm biến môi trường của tài khoản Windows:

1. Bấm Start, gõ `environment`, chọn **Edit environment variables for your account**.
2. Trong khung **User variables**, bấm **New...**, gõ tên và giá trị, bấm **OK**.
3. Đặt xong hết thì bấm **OK** để đóng hộp thoại, rồi mở lại Git Bash và Claude Code để chúng thấy biến mới.

| Biến | Giá trị | Ai dùng |
|---|---|---|
| `ATLASSIAN_AGENT_TOKEN` | API token của service account agent | Agent gọi Jira qua Rovo MCP |
| `JIRA_CI_TOKEN` | API token của service account CI | `ao-kit setup github` đưa lên GitHub; `ao-step` gắn bằng chứng QA |
| `AO_DEV_APP_KEY_FILE`, `AO_REVIEW_APP_KEY_FILE` | Đường dẫn tới file private key của hai App | Agent mở PR, đăng review |
| `AO_ENV_AUTH` | `user:mật khẩu` basic auth của Development và Staging | `qa` |
| `JIRA_ADMIN_EMAIL` | Email Atlassian của bạn | `jira:check`, `ao-kit setup jira` |
| `JIRA_ADMIN_TOKEN` | API token có scope chỉ đọc của bạn ([README](../README.md), mục Lệnh) | `jira:check` |
| `JIRA_ADMIN_CLASSIC_TOKEN` | API token thường (không scope) của bạn: trang Atlassian account → Security → **Create API token** | `ao-kit setup jira` tạo space |

### 2.4 Clone kit

```
git clone https://github.com/TungPH7/ai-orchestrator-v1 <kit>
cd <kit> && npm ci
```

- **Ý nghĩa:** `ao-kit` chạy từ bản clone này. Khi kit có bản mới, `git pull` rồi `npm ci` ở đây, sau đó `ao-kit sync` cho từng dự án (phần 9).
- **Kết quả mong đợi:** `npm ci` kết thúc không lỗi.

## 3. Dự án mới, từ thư mục trống

Ví dụ: dự án `ao-green`, repo `TungPH7/ao-green`, space Jira `AOG`, dựng bằng profile `next-nest` (Next.js ở `apps/web`, NestJS ở `apps/api`). Mỗi bước dưới đây đã được làm thật trên `ao-green` (T16), và đầu ra ghi ở đây là đầu ra thật.

Thứ tự các bước là có lý do:
- Jira và các App đi trước Claude Code, vì mọi lệnh `/ao-*` cần cả Jira lẫn App.
- Commit đầu không cần item Jira nào.
- Phần GitHub (`setup github`) chạy sau lần push đầu, vì nó cần nhánh `develop` có trên GitHub.

### Bước 1. Tạo repo trống trên GitHub

```
gh repo create TungPH7/ao-green --private
```

- **Ý nghĩa:** tạo repo chưa có file nào. Đừng thêm README hay `.gitignore` ở đây, vì `ao-kit init` sẽ viết chúng.
- **Kết quả mong đợi:** dòng `https://github.com/TungPH7/ao-green`.

### Bước 2. Dựng khung và cài kit

```
mkdir ao-green
node <kit>/scripts/ao-kit.mjs init ao-green --name ao-green --title "AO Green" --space AOG --repo TungPH7/ao-green --approvers TungPH7 --dev-app tungph7-ao-dev --dev-app-id 5514949 --review-app tungph7-ao-review --review-app-id 5514961
```

- **Ý nghĩa:** `init` làm lần lượt:
  - tạo repo git với nhánh `develop`, rồi thêm remote `origin` trỏ tới `--repo`;
  - chép khung app của profile;
  - viết `.ai-orchestrator/project.yaml`, file cấu hình của dự án. Mọi item được review, trừ khi bạn thêm `review: { default: off }` vào file này, hay gắn nhãn `ao-review-skip` cho từng item ([quality-gates.md](quality-gates.md), mục Bật hay tắt review theo item);
  - chép kit, sinh `.claude/settings.json` và các agent;
  - chạy `npm ci` và tải Chromium cho Playwright.

  Ý nghĩa của từng cờ:
  - `--name`: tên dự án, viết chữ thường, cũng là tên dùng trên VPS.
  - `--title`: tên hiển thị, hiện ở tiêu đề trang.
  - `--space`: mã space Jira.
  - `--approvers`: login GitHub của người duyệt.
  - `--dev-app…`, `--review-app…`: slug và App ID của hai App, như nhau cho mọi dự án.
- **Kết quả mong đợi** (khoảng 2,5 phút): các dòng `Copied the next-nest skeleton: 162 files`, `Copied the kit`, `Added the remote origin: https://github.com/TungPH7/ao-green.git`, `Ran npm ci`, `Ran npx playwright install chromium`, và cuối cùng là dòng `Next:` liệt kê các bước dưới đây.
- **Nếu lỗi:**
  - Thiếu giá trị nào thì lệnh dừng và ghi `Fill in .ai-orchestrator/project.yaml: …`. Sửa file đó, rồi chạy `ao-kit render ao-green` và `npm ci` trong thư mục.
  - Chạy lại `init` trên thư mục đã có `project.yaml` thì lệnh không làm gì.

### Bước 3. Dựng space Jira

```
node <kit>/scripts/ao-kit.mjs setup jira ao-green
```

- **Ý nghĩa:** tạo space `AOG` với workflow và field của space mẫu `DEMO`, tạo board và bộ lọc của board, rồi chạy `jira:check`.
- **Kết quả mong đợi:** `Created the space AOG …`, `Created the kanban board …`. Sau đó mỗi chỗ còn lệch là một dòng `jira:check found …`, kèm dòng `By hand`. API của Jira không sửa được cột của board, nên lần đầu luôn còn lệch.
- **Bạn bấm, phần cột:**
  1. Mở board **AOG board**, bấm **More actions** (•••), chọn **Configure columns**. Nếu board không có mục này, vào **Board settings → Columns**.
  2. Sửa danh sách cột cho đúng tên và thứ tự: **Backlog, Ready, In Progress, In Review, QA, Done**. Đổi tên cột có sẵn, thêm cột bằng nút **+**, xóa cột thừa.
  3. Kéo status vào cột:
     - `New` vào ô **Backlog** (Kanban backlog);
     - `Ready`, `To Do` vào **Ready**;
     - `In Progress` vào **In Progress**;
     - `In Review` vào **In Review**;
     - `Ready for QA`, `In QA` vào **QA**;
     - `Done` vào **Done**;
     - `Cancelled` vào ô **Hidden statuses**.
  4. Bấm **Publish**.
- **Bạn bấm, phần giới hạn cột** (T16 sót bước này ở lần đầu):
  1. Ở chế độ **Configure columns**: rê chuột lên tên cột **In Review**, bấm ••• trên đầu cột, chọn **Set column limit**, gõ **2**, rồi bấm **Publish**.
  2. Ở trang kiểu cũ **Board settings → Columns**: mục **Column constraint** chọn **Issue Count**, gõ **2** vào ô **Max** của **In Review**, rồi bấm **Tab** để rời ô. Trang này chỉ lưu khi con trỏ rời ô.
- **Chạy lại lệnh** tới khi lệnh in `jira:check: Jira space AOG matches tracker/jira.yaml` và không còn dòng `By hand`.

### Bước 4. Cài các App vào repo

- **Bạn bấm:**
  1. Trên GitHub, bấm ảnh đại diện → **Settings** → **Applications** → tab **Installed GitHub Apps**.
  2. Bấm **Configure** cạnh `tungph7-ao-dev`.
  3. Ở **Repository access** (đang chọn **Only select repositories**), bấm **Select repositories**, gõ `ao-green`, chọn repo đó.
  4. Bấm **Save**. GitHub có thể hỏi lại mật khẩu hoặc mã 2FA.
  5. Làm lại bước 2–4 cho `tungph7-ao-review` và `tungph7-ao-merge`. Chưa có `tungph7-ao-merge` thì tạo theo mục 8 của [github-apps-setup.md](github-apps-setup.md), rồi ghi slug và id của nó vào `github.apps.merge`, `github.apps.merge_id` của `project.yaml`.
- **Ý nghĩa:** mọi lệnh `/ao-*`, kể cả `/ao-status` và `/ao-intake`, lấy token đọc của `ao-review` trên repo trước khi đọc Jira. Thiếu App thì lệnh dừng với `App <id> is not installed on TungPH7/ao-green`.

### Bước 5. Commit đầu và push

```
cd ao-green
npm run lint && npm run typecheck && npm run test:coverage && npm run build
git add -A
git commit -m "chore(scaffold): set up the project with ao-kit"
git push -u origin develop
git push origin develop:main
```

- **Ý nghĩa:**
  - Bốn lệnh kiểm là bốn việc CI làm. Chạy ở máy trước để lần push đầu không mang lỗi.
  - Commit đầu của repo không cần mã Jira: hook `commit-msg` cho qua commit gốc. Header vẫn phải đúng dạng `type(scope): subject`.
  - `develop` là nhánh làm việc, `main` là nhánh của Production. Hook `pre-push` cho tạo hai nhánh này trên remote trống. Đây là lần duy nhất bạn push thẳng lên hai nhánh đó; từ sau, mọi thay đổi đi qua PR.
- **Kết quả mong đợi:**
  - Bốn lệnh kiểm đều xanh, tổng cộng khoảng 2,5 phút.
  - Hai dòng `* [new branch]`, một cho `develop`, một cho `main`.
  - GitHub tự lấy `develop`, nhánh được push đầu tiên, làm nhánh mặc định.
  - Git có thể cảnh báo `CRLF will be replaced by LF` cho vài file. Bỏ qua cảnh báo này: repo vẫn lưu LF.

### Bước 6. Dựng phần GitHub

`merge-gate` merge bằng App `ao-merge`, mỗi repo một key. Key này chỉ nằm trong environment `merge-gate` trên GitHub, không nằm trên máy nào agent chạy (Pilot 3, spec 2.9). Bạn tạo key trước:
1. Trên GitHub: ảnh đại diện → **Settings** → **Developer settings** → **GitHub Apps** → bấm **Edit** cạnh `tungph7-ao-merge`.
2. Bấm **Credentials** → **Key pairs** → **New key**. Nếu không thấy **Credentials**, kéo xuống cuối trang **General** tới **Private keys**, bấm **Generate a private key**.
3. Trình duyệt tải về một file `.pem`. Không mở file.

```
node <kit>/scripts/ao-kit.mjs setup github ao-green --merge-app-key-file "C:/Users/<bạn>/Downloads/<file key vừa tải>.pem"
```

Xong thì xóa file key. `doctor` báo đỏ khi thấy key của `ao-merge` trong `ao-keys`.

- **Ý nghĩa:**
  - Đặt `develop` làm nhánh mặc định, bật tự xóa nhánh sau merge và bật Dependabot.
  - Tạo năm environment, trong đó `merge-gate` chỉ dành cho `develop`, và `jira-sync` chỉ dành cho `develop`, `main`, `release/*` và tag `v*`.
  - Đưa `JIRA_CI_TOKEN` lên làm secret của hai environment `jira-sync` và `merge-gate`, và key của `ao-merge` vào `merge-gate`, qua stdin, không qua dòng lệnh. Token không nằm ở secret của repo, vì mọi workflow của một PR từ nhánh trong repo đều đọc được secret của repo (review của `shop` PR #21).
  - Lệnh không xóa gì. Repo cài trước bản kit này còn secret `JIRA_CI_TOKEN` của repo, nên lệnh in dòng `Delete the repository secret JIRA_CI_TOKEN …` và báo chưa xong.
  - Chạy `gh:protect`. Repo private trên gói Free không có ruleset, nên lệnh báo `soft mode: merge-gate and audit enforce the gates`.
- **Kết quả mong đợi:** các dòng `Set …`, rồi `Delete <file> now`. Chạy lại lệnh thì nó không đổi gì, chỉ in `Already set: …`.
- **Bạn làm:**
  - Xóa file key: chọn file trong File Explorer, bấm **Shift+Delete**, chọn **Yes**. GitHub đã giữ key, không nên còn bản nào khác.
  - Nếu lệnh in `Delete the repository secret JIRA_CI_TOKEN`: mở repo trên GitHub → **Settings** → **Secrets and variables** → **Actions** → tab **Secrets** → ở mục **Repository secrets**, bấm biểu tượng thùng rác cạnh `JIRA_CI_TOKEN` → **Yes, remove this secret** **(đối chiếu giao diện)**. Hoặc gõ `gh secret delete JIRA_CI_TOKEN --repo <owner>/<repo>`. Chạy lại `ao-kit setup github`, nó không còn in dòng đó.
  - Nối GitHub for Atlassian với repo. Nếu app đã cài cho dự án khác: GitHub → **Settings** → **Applications** → **Installed GitHub Apps** → **Configure** cạnh app **Jira** → **Select repositories** → chọn repo → **Save**. Nếu chưa cài, làm theo [docs/jira-setup.md](jira-setup.md) mục 11.

### Bước 7. Bật Actions và chạy CI lần đầu

- **Bạn mở** tab **Actions** của repo trên GitHub.
  - Nếu trang ghi "Workflows aren't being run on this repository", bấm **Enable Actions on this repository**.
  - Nếu `develop` chưa có lượt `CI` nào, chạy:

    ```
    gh workflow run CI --repo TungPH7/ao-green --ref develop
    ```

- **Ý nghĩa:** lần push đầu chở workflow lên repo trống thì GitHub có thể không chạy workflow nào. Ở Pilot 1, workflow ở trạng thái active mà không chạy. Ở T16, Actions bị tắt hẳn, dù API vẫn báo bật, nên chỉ trang này cho thấy.
- **Kết quả mong đợi:** lượt `CI` trên `develop` xanh đủ bốn job `policy`, `build-test`, `secrets`, `sast`, khoảng 2 phút. Sau đó `jira-sync` và `merge-gate` chạy theo.

### Bước 8. Mở Claude Code trong thư mục

```
claude
```

- **Bạn bấm:**
  1. Claude hỏi có tin cậy thư mục không: chọn đồng ý.
  2. Claude báo "2 new MCP servers found in this project". Giữ nguyên hai ô `atlassian` và `chrome-devtools` đã đánh dấu, đưa con trỏ xuống **Enable selected**, rồi bấm **Enter**. Bấm Esc là từ chối cả hai.
  3. Gõ `/mcp`: cả hai server phải báo connected.
- **Ý nghĩa:**
  - Chưa tin cậy thư mục thì Claude Code bỏ qua luật `allow` của dự án.
  - Lựa chọn MCP được lưu ở `.claude/settings.local.json`. Thiếu file đó thì agent chạy bằng `claude -p` không có hai server.
- **Kiểm:** `claude mcp list` trong thư mục phải in `✔ Connected` cho cả hai. Nếu in `Pending approval`, mở lại `claude` và làm lại bước 2.

### Bước 9. Kiểm tới khi đủ

```
node <kit>/scripts/ao-kit.mjs doctor ao-green
```

- **Ý nghĩa:** chỉ đọc. Mỗi dòng `✘` kèm việc cần làm. Dòng `?` của VPS là câu hỏi.
- **Kết quả mong đợi:** `Every row passes.`
- **Đưa lên VPS:** làm như bước 8 của phần 5: cài App `ao-deploy` vào repo, thêm đoạn mà `doctor` in ra vào `/etc/ao/deployer.yaml` ([docs/vps-setup.md](vps-setup.md) mục 13), rồi yêu cầu deploy lần đầu bằng `/ao-rollback development <sha>`.
- **Ghi thử:** `doctor` xanh thì chạy `node <kit>/scripts/ao-kit.mjs verify ao-green` (bảng tra lệnh, phần 8). Mọi dòng phải đạt; lệnh ghi kết quả vào `.ai/setup/verify.md`.

### Bước 10. Lệnh đầu tiên

Trong Claude Code, gõ `/ao-status`. Lệnh in việc đang chờ bạn và lệnh kế tiếp của từng item. Space còn trống thì lệnh chỉ in ba môi trường. Dự án đã sẵn sàng: việc đầu tiên bắt đầu bằng `/ao-intake` (phần 6).

**Nếu lỗi khi gõ lệnh `/ao-*`:**
- `the origin remote is not a GitHub repository`: thư mục chưa có `origin`. Chạy `git remote add origin https://github.com/<owner>/<repo>.git`.
- `App <id> is not installed on <repo>`: làm bước 4.
- Sau một lỗi như trên, Node trên Windows có thể in thêm `Assertion failed: !(handle->flags & UV_HANDLE_CLOSING)`. Dòng này vô hại, bỏ qua.

## 4. Dự án đang phát triển

Ví dụ: repo `TungPH7/ao-brown` có sẵn app Next.js (`apps/web`) và NestJS (`apps/api`), chỉ có nhánh `main`, chưa có kit. Kit dùng chung space `AOG`. Mỗi bước dưới đây đã được làm thật trên `ao-brown` (T17), và đầu ra ghi ở đây là đầu ra thật.

Khác với dự án mới ở ba điểm:
- `init` không đụng file của app, chỉ liệt kê việc còn thiếu.
- Repo đã có commit, nên commit chép kit cần một Task trên Jira. Vì vậy Claude Code và các App đi trước commit.
- CI lần đầu có thể gặp lỗi có sẵn trong code cũ. Lỗi đó được sửa như mọi Bug.

### Bước 1. Cài kit

```
git -C ao-brown switch main && git -C ao-brown status
node <kit>/scripts/ao-kit.mjs init ao-brown --name ao-brown --space AOG --repo TungPH7/ao-brown --approvers TungPH7 --dev-app tungph7-ao-dev --dev-app-id 5514949 --review-app tungph7-ao-review --review-app-id 5514961
```

- **Ý nghĩa:**
  - Thư mục có code, nên `init` không dựng khung và không sửa file nào của app.
  - Lệnh viết `project.yaml` từ các workspace của `package.json`. Cổng và `health` của từng app chỉ là phỏng đoán.
  - Lệnh chép kit, thêm bốn dòng vào `.gitignore` và script `prepare` vào `package.json`, rồi sinh `settings.json` và agent.
  - Nếu thư mục chưa có remote `origin`, lệnh thêm nó từ `--repo`. Nếu `origin` trỏ tới repo khác, lệnh báo.
  - Lệnh in danh sách `Missing:`, những gì repo còn thiếu để qua cổng của kit.
- **Kết quả mong đợi** (khoảng 12 giây):
  - `The repo has code, so ao-kit init copies the kit only…`;
  - `Ran npm ci --prefix .ai-orchestrator`, `Ran node .ai-orchestrator/scripts/render-agents.mjs --project .`;
  - các dòng `Missing:`, ở T17 là `no .ai-orchestrator/deploy.yaml` và `no develop branch`;
  - dòng `Next:`.
- **Khác dự án mới:** `init` không thêm skill theo stack, như `vercel-react-best-practices` hay `nestjs-best-practices`. Muốn có thì làm theo mục "Skill" của [docs/agents.md](agents.md).

### Bước 2. Làm từng việc còn thiếu

| Thiếu | Cách làm |
|---|---|
| Script `lint`, `typecheck`, `test:coverage`, `build` | Thêm vào `package.json` gốc. `test:coverage` phải ghi `coverage/lcov.info`. CI chỉ tính coverage của dòng mới đổi, nên code cũ chưa có test không chặn PR |
| Playwright | Cài `@playwright/test`, viết `playwright.config.ts` và ít nhất một smoke test |
| `.ai-orchestrator/deploy.yaml`, `Dockerfile` | Theo [docs/release-workflow.md](release-workflow.md), mục yêu cầu với dự án |
| Nhánh `develop` | `git switch -c develop`, từ `main` |
| Phỏng đoán của `project.yaml` | Mở file, sửa `port`, `health` và `public` của từng app cho khớp app thật và `deploy.yaml`. `health` phải là trang trả 200, không phải trang chuyển hướng |
| Hook git | `npm ci` trong thư mục. Script `prepare` cài hook. Với repo có code, `init` không cài package của app, nên hook chưa có cho tới bước này (khoảng 2 phút) |
| Quy ước commit | Từ commit kế tiếp, dòng đầu là `type(scope): subject (<KEY>)`. Lịch sử cũ giữ nguyên |

Rồi kiểm:

```
node <kit>/scripts/ao-kit.mjs check ao-brown
```

- **Kết quả mong đợi:** `project.yaml OK: 2 apps (api, web), space AOG, repo TungPH7/ao-brown`.
- **Ở T17:** lần đầu lệnh bắt hai chỗ lệch với `deploy.yaml`: `C1 apps.web.health` (`/` và `/notes`) và `C1 apps.web.public`. Sửa `project.yaml` xong thì lệnh báo OK.

### Bước 3. Jira, App và Claude Code

1. `node <kit>/scripts/ao-kit.mjs setup jira ao-brown`. Space `AOG` đã có, nên lệnh chỉ kiểm. Kết quả mong đợi: `jira:check: Jira space AOG matches tracker/jira.yaml`.
2. Cài ba App `ao-dev`, `ao-review` và `ao-merge` vào repo, như bước 4 của phần 3.
3. Nối GitHub for Atlassian với repo, như bước 6 của phần 3.
4. Mở `claude` trong thư mục, tin cậy thư mục, chọn **Enable selected** cho hai server MCP, như bước 8 của phần 3.

### Bước 4. Task cho việc chép kit

Trong Claude Code, gõ nguyên đoạn sau, đổi tên repo:

```
/ao-intake Task chép kit vào ao-brown: tôi tự commit bản kit mà ao-kit init vừa chép, cùng deploy.yaml và project.yaml đã sửa, lên nhánh develop mới, rồi push develop; sau đó chạy ao-kit setup github, lệnh này đổi nhánh mặc định sang develop. main giữ nguyên tới lần release đầu. Không agent nào code. Trước khi push tôi chạy lint, typecheck, test:coverage, build ở máy. Xong khi CI trên develop xanh và ao-kit doctor đạt mọi dòng. CI đỏ, hay doctor báo thiếu một file trong repo, thì mở Bug riêng sửa qua PR; thiếu ngoài repo (App, secret, Jira) thì sửa tay trong Task này. Task này sẽ được Cancel khi xong, vì nó không đi qua PR.
```

- Claude có thể hỏi thêm. Trả lời theo đoạn trên.
- Khi Claude đưa bản nháp, trả lời **"ok"**. Lúc đó Task mới được tạo; ở T17 là `AOG-2`.

### Bước 5. Commit chép kit và push `develop`

```
cd ao-brown
npm run lint && npm run typecheck && npm run test:coverage && npm run build
git add -A
git commit -m "chore(kit): add the ai-orchestrator kit (AOG-2)"
git push -u origin develop
```

- **Ý nghĩa:**
  - `develop` tạo từ `main` ở bước 2. Hook `pre-push` cho tạo nhánh này vì nó chưa có trên GitHub.
  - `main` giữ nguyên tới lần release đầu.
- **Kết quả mong đợi:** bốn lệnh kiểm xanh, tổng cộng khoảng 2,5 phút, và dòng `* [new branch] develop -> develop`.

### Bước 6. Phần GitHub

Tạo key của `ao-merge` cho repo này, chạy `setup github --merge-app-key-file …`, rồi xóa file key, như bước 6 của phần 3. Chạy lệnh **ngay sau khi push**:
- Lệnh đổi nhánh mặc định sang `develop`. `jira-sync` và `merge-gate` chỉ chạy theo bản workflow của nhánh mặc định.
- Nếu có PR đang mở trên `main` từ trước, merge hoặc đóng chúng trước khi chạy lệnh.

### Bước 7. CI lần đầu

- Workflow lên repo ở lần push này, khi repo đã có commit. Vì vậy GitHub chạy `CI` ngay, không cần bấm **Enable Actions** như ở dự án mới. Nếu tab Actions vẫn báo tắt, làm như bước 7 của phần 3.
- Lượt đầu chỉ quét commit chép kit, không quét code cũ. Ở T17, trước khi có luật này, Semgrep quét toàn bộ repo và chặn một lỗi có sẵn trong `scripts/dev.mjs`. Muốn xem các lỗi cũ của repo, chạy tay `gh workflow run CI --repo TungPH7/ao-brown --ref develop`.
- **Nếu CI đỏ:**
  1. Gõ `/ao-intake` để mở một Bug.
  2. Sửa trên nhánh `bugfix/<KEY>-<slug>` tách từ `develop`, rồi mở PR.
  3. Chờ CI của PR xanh rồi mới merge. Repo private trên gói Free không có ruleset, nên nút merge vẫn bấm được khi CI đỏ. Đừng merge khi CI còn đỏ.

### Bước 8. Kiểm và đóng Task

```
node <kit>/scripts/ao-kit.mjs doctor ao-brown
```

- **Kết quả mong đợi:** `Every row passes.`
- **Đóng Task:** Task chép kit, và Bug nếu có, do bạn làm, không đi qua agent. Hợp đồng không có đường tới Done cho chúng. Vì vậy bấm **Cancel**, kèm comment trỏ tới commit hay PR đã làm.
- Gõ `/ao-status` trong Claude Code: dự án đã sẵn sàng cho việc đầu tiên (phần 6).

## 5. Dự án nhiều app, dựng từ template của bạn

Ví dụ: sản phẩm e-commerce `shop`, repo public `TungPH7/shop`, space Jira `SHOP`, với hai app công khai:
- `user` (Next.js), cho khách mua hàng, lấy từ template Next.js của bạn;
- `admin` (React và Vite), cho người quản trị, lấy từ template React của bạn.

Bước 1–8 đã được làm thật trên `shop` ngày 13/11/2026 (T22–T24 của project-scaffold phần 2), và đầu ra ghi ở đó là đầu ra thật. Bước 9 thêm `apps/api` bằng Spring Boot, cùng database PostgreSQL (project-scaffold phần 3). Tới lúc có `api`, trang nào gọi API cũng báo lỗi.

Khác với phần 3 ở bốn điểm:
- pnpm thay cho npm, đúng bản mà `packageManager` của `package.json` ghi.
- `init` chỉ dựng phần gốc của dự án; mỗi app được thêm bằng `ao-kit add`.
- `add` lấy code từ template của bạn, bỏ những gì kit thay thế, và báo chỗ code app còn phải sửa.
- Có hai app công khai, mỗi app một host.

**Thời gian đo được ở `shop`:**

| Bước | Việc | Thời gian |
|---|---|---|
| 2 | `init --package-manager pnpm` | 25 giây |
| 3 | `add user`, `add admin` | 35 và 31 giây |
| 5 | Commit đầu, 799 file, qua hook | 143 giây |
| 8 | Deployer build hai image trên VPS rồi deploy | 8 phút 50 giây |

### Bước 1. Bố cục thư mục

```
my-workspace/
  e-commerce/              thư mục của bạn, không phải repo
    shop/                  repo git TungPH7/shop; mở Claude Code ở đây
      .ai-orchestrator/    kit, ở gốc repo
      apps/user/           Next.js
      apps/admin/          React
      docs/                SPEC, thiết kế, plan, ADR, design system
    misc/                  ghi chú riêng của bạn, ngoài git
```

- **Vì sao kit nằm trong repo:** CI, hook git và `ao-step` đều chạy theo repo. Mỗi item Jira là một nhánh và một PR, nên một Story có cả màn hình và API chỉ cần một PR.
- **Nếu lỗi:** đặt kit ở `e-commerce/` (ngoài repo) thì không lệnh nào chạy, vì thư mục đó không có git.

### Bước 2. Repo và phần gốc của dự án

```
gh repo create TungPH7/shop --public
mkdir -p e-commerce/shop
node <kit>/scripts/ao-kit.mjs init e-commerce/shop --package-manager pnpm --name shop --title "Shop" --space SHOP --repo TungPH7/shop --approvers TungPH7 --dev-app tungph7-ao-dev --dev-app-id 5514949 --review-app tungph7-ao-review --review-app-id 5514961
```

- **Ý nghĩa:** `init --package-manager pnpm` dựng phần gốc của một dự án pnpm (profile `base-pnpm`), chưa có app. Phần gốc gồm:
  - `package.json` với bốn script chạy cho mọi app (`pnpm -r run lint`…);
  - `pnpm-workspace.yaml`;
  - `playwright.config.ts`, đọc app từ `project.yaml`;
  - kit, và `project.yaml` có `package_manager: pnpm`.

  Sau đó lệnh chạy `pnpm install` và tải Chromium.
- **Kết quả mong đợi** (25 giây): `Copied the base-pnpm skeleton: 7 files`, `Copied the kit`, `Added the remote origin: https://github.com/TungPH7/shop.git`, các dòng `Ran …` của `pnpm install` và Chromium, rồi dòng `Next:`.
- **Repo public:** mọi commit đều công khai. Job `secrets` của CI chặn secret lọt vào commit, và `setup github` (bước 6) đặt giới hạn tương tác cho repo.
- **Nếu lỗi:** `doctor` báo `pnpm 11.8.0` chưa đạt khi pnpm trên máy khác bản đó. Cách sửa: `npm install -g pnpm@11.8.0`, hoặc `corepack enable` để corepack tự lấy đúng bản.

### Bước 3. Thêm hai app từ template

```
node <kit>/scripts/ao-kit.mjs add e-commerce/shop user --stack nextjs --from <thư mục template Next.js> --ref write-cv --exclude study-guide-impl/ --exclude frontend-technical/ --exclude docs/readme/ --public --seo
node <kit>/scripts/ao-kit.mjs add e-commerce/shop admin --stack react --from <thư mục template React> --ref write-cv --exclude study-guide-impl/ --exclude docs/readme/ --public --no-seo
```

- **Template** phải là repo git. `add` chép những gì đã commit ở `--ref` (một nhánh hay tag của template), không có `--ref` thì ở `HEAD`. Thay đổi chưa commit không được chép, và lệnh in số thay đổi đó. Ở `shop`, cả hai template lấy nhánh `write-cv`.
- **Ý nghĩa:** `add` làm lần lượt:
  - chép code của template vào `apps/<app>`. Template không bị sửa gì. `--exclude` bỏ những thư mục không thuộc sản phẩm;
  - bỏ những gì kit thay thế, và nói lý do từng thứ:
    - husky và commitlint: hook git của kit làm thay;
    - `.github/`: CI của kit chạy ở gốc repo;
    - `.claude/`: agent của kit có cài đặt riêng;
    - lockfile, `pnpm-workspace.yaml`, `.nvmrc`, `playwright.config`: mỗi thứ chỉ có một bản, ở gốc repo;
  - đọc `env` mà `playwright.config` của template đặt cho server E2E của nó, vì file này bị bỏ:
    - cờ bật mock (tên có `MOCK`) hay biến `E2E_…` có giá trị chữ thì vào `e2e_env` của app trong `project.yaml`, như `E2E_API_MOCKING: '1'` của template Next.js (private-car-v1-1, PCV11-3);
    - biến khác nằm ở mục "By hand" của `.ai/setup/add-report.md` để bạn quyết; cổng và `NEXT_TELEMETRY_DISABLED` thì bỏ qua;
    - chỉ server mà Playwright tự bật cho E2E nhận `e2e_env`. `/ao-preview`, app mà agent tự bật trong lane và deployer chỉ đọc `env`, nên app bạn mở không nạp mock;
  - gộp cài đặt pnpm của template, như `allowBuilds`, vào `pnpm-workspace.yaml` ở gốc, giữ cả comment. Hai template đặt khác nhau cùng một khóa thì lệnh dừng, chưa ghi gì;
  - đưa lint-staged lên script `precommit` ở gốc, mà hook `pre-commit` của kit gọi;
  - biến `CLAUDE.md` của template thành skill `<app>-conventions`, gán cho `fe-dev`. Luật của kit vẫn thắng skill;
  - giữ một bản Playwright cho cả repo, và ghim `playwright-core` theo bản đó trong `pnpm-workspace.yaml`;
  - ghi app vào `project.yaml`, `deploy.yaml` (kèm smoke test) và `roster.local.yaml`; chép Dockerfile của stack khi template chưa có; chạy `pnpm install` và render.
- **Kết quả mong đợi:** từng dòng `Left out …` kèm lý do, rồi danh sách `The code of <app> still has to change, through a Task and a PR`. Ở `shop`:
  - **`user`** (35 giây, 237 file):
    - Playwright ở gốc đổi từ 1.64.1 sang 1.61.1, bản của template;
    - lệnh chép Dockerfile của stack, vì template chưa có;
    - ba chỗ phải sửa: Vitest chưa ghi lcov; `next.config.ts` thiếu `output: 'standalone'`; `.env.example` có `NEXT_PUBLIC_API_URL` và `NEXT_PUBLIC_SITE_URL`, hai biến được nhúng lúc build.
  - **`admin`** (31 giây, 170 file):
    - Playwright của app đổi từ 1.61.0 sang 1.61.1, bản của repo;
    - lệnh chép Dockerfile và Caddyfile của stack;
    - bốn chỗ phải sửa: chưa ghi lcov; `vite.config.ts` chưa lấy cổng từ `PORT` và chưa chuyển `/api` sang API; `VITE_API_URL` được nhúng lúc build.
  - `pnpm-workspace.yaml` ở gốc gộp đủ `allowBuilds` của hai template, không xung đột. `CLAUDE.md` thành hai skill `user-conventions` và `admin-conventions`.

  Các chỗ phải sửa đi qua một Task và một PR ở bước 7.
- **Nếu lỗi:** `add` dừng khi app đã có, khi tên app sai dạng (chữ thường, số, gạch nối, tối đa 20 ký tự), hoặc khi dự án không dùng pnpm.

### Bước 4. Host và `health` của hai app

Hai app công khai thì mỗi app khai host của ba môi trường trong `.ai-orchestrator/project.yaml`:

```yaml
  user:
    health: /en
    public: true
    seo: true
    hosts:
      development: shop-dev.ao.t2g.io.vn
      staging: shop-staging.ao.t2g.io.vn
      production: shop.ao.t2g.io.vn
  admin:
    health: /
    public: true
    seo: false
    hosts:
      development: shop-admin-dev.ao.t2g.io.vn
      staging: shop-admin-staging.ao.t2g.io.vn
      production: shop-admin.ao.t2g.io.vn
```

```
node <kit>/scripts/ao-kit.mjs check e-commerce/shop
```

- **Ý nghĩa:**
  - `qa` dùng các host này để kiểm từng app (`E2E_USER_URL`, `E2E_ADMIN_URL`);
  - `doctor` in đoạn cần chép vào `/etc/ao/deployer.yaml` trên VPS;
  - bản ghi DNS wildcard `*.ao.t2g.io.vn` đã trỏ mọi host này về VPS, nên không phải thêm bản ghi DNS.
- **`health` phải là trang trả 200.** Template Next.js của bạn dùng next-intl với `localePrefix: 'always'`, nên `/` trả 307 sang `/en`, mà smoke test không theo chuyển hướng. Từ project-scaffold phần 3, `add` đọc `defineRouting` của app và ghi `/en` vào cả ba chỗ:
  - `health` của app trong `project.yaml`;
  - `health` của app trong `deploy.yaml`;
  - `path` của smoke test của app đó, cũng trong `deploy.yaml`.

  `add` in dòng `next-intl in apps/user/src/i18n/routing.ts sends / to /en`. Khi không đọc được `defaultLocale`, `add` báo trong danh sách chỗ phải sửa, và bạn tự ghi ba chỗ trên. Ở B2, `add` chưa đọc next-intl, nên `shop` được sửa tay.
- **Kết quả mong đợi:** `project.yaml OK: 2 apps (user, admin), space SHOP, repo TungPH7/shop`.
- **Nếu lỗi:** lệnh báo C5 khi một app công khai chưa có `hosts`, P9 khi một host bị dùng hai lần, và C1 khi `project.yaml` lệch `deploy.yaml`.

### Bước 5. Jira, App và commit đầu

1. Dựng space `SHOP`, như bước 3 của phần 3:

   ```
   node <kit>/scripts/ao-kit.mjs setup jira e-commerce/shop
   ```

   Lệnh tạo space, board và bộ lọc. Cột của board bạn bấm tay, rồi chạy lại lệnh tới khi nó in `jira:check: Jira space SHOP matches tracker/jira.yaml`. Ở `shop`, lần chạy đầu dừng vì `ENOTFOUND`, lỗi DNS chập chờn trên máy. Chạy lại là qua.
2. Cài ba App `ao-dev`, `ao-review` và `ao-merge` vào repo, như bước 4 của phần 3. Ở `shop`, `ao-merge` có từ Pilot 3 (Phiên 31).
3. Commit đầu và push:

   ```
   cd e-commerce/shop
   git add -A
   git commit -m "chore(scaffold): set up shop with ai-orchestrator, and user and admin from templates"
   git push -u origin develop
   git push origin develop:main
   ```

- **Ý nghĩa:**
  - Commit đầu là bản chép nguyên của hai template, cùng phần gốc và kit. Commit gốc của repo không cần mã Jira.
  - Chưa chạy bốn lệnh kiểm như ở phần 3. Code của template còn những chỗ mà `add` đã báo, nên `build` và `policy` sẽ đỏ. Các chỗ đó được sửa ở bước 7, qua Task và PR.
- **Kết quả mong đợi:** hook `pre-commit` quét secret bằng secretlint, rồi chạy lint-staged của từng app. Ở `shop`, commit `e4a708a` có 799 file và qua hook sau 143 giây. Sau đó có hai dòng `* [new branch]`.
- **Nếu lỗi:** job `secrets` của CI quét bằng gitleaks, và có thể báo nhầm một chuỗi giống secret. Ở `shop`, lần quét gitleaks trước commit đầu báo dòng `STORAGE_KEY = 'tungph7.i18n.lang'` của template React, tức tên một khóa localStorage. Khi chắc đó không phải secret, ghi `gitleaks:allow` kèm `reason:` trên cùng dòng:

  ```ts
  export const STORAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
  ```

### Bước 6. Phần GitHub, CI lần đầu, Claude Code

1. Tạo key của `ao-merge`, chạy `setup github --merge-app-key-file …`, xóa file key, rồi nối GitHub for Atlassian với repo, như bước 6 của phần 3.
2. Bật Actions và chạy CI lần đầu, như bước 7 của phần 3. Ở `shop`, GitHub chưa nhận workflow nào sau lần push đầu, dù API báo Actions đang bật. Phải bấm bật trên tab **Actions**, rồi chạy `gh workflow run CI --repo TungPH7/shop --ref develop`.
3. Mở `claude` trong `e-commerce/shop`, tin cậy thư mục, chọn **Enable selected** cho hai server MCP, như bước 8 của phần 3.

- **`setup github` trên repo public** in 12 dòng `Set …`, và làm thêm ba việc so với repo private:
  - tạo năm ruleset: PR và approve của code owner cho `develop`, `release/*` và `main`, chỉ bạn tạo nhánh `release/*` và tag `v*`, cấm xóa và force push ([docs/quality-gates.md](quality-gates.md#ruleset)). Gói Free có ruleset cho repo public, nên lệnh không báo `soft mode`. `.github/CODEOWNERS` do `ao-kit init` và `sync` viết từ `github.approvers`;
  - đặt giới hạn tương tác sáu tháng: chỉ người cộng tác được mở issue, PR và comment. Ở `shop`, hạn là 2027-05-13. Chạy lại lệnh trước khi hết hạn để gia hạn; `doctor` báo khi còn dưới 30 ngày;
  - bắt workflow của PR từ fork chờ bạn duyệt rồi mới chạy.
- **Dependabot** mở PR ngay khi lệnh bật cập nhật bảo mật. Ở `shop` có bốn PR: `vite`, `zod`, `dompurify`, `next`. Không cần merge từng PR: bước 7 nâng các gói này, rồi Dependabot tự đóng PR của nó.
- **CI lần đầu trên `develop`** đỏ, đúng như bước 5 đã nói:
  - `secrets` và `sast` xanh;
  - `build-test` cài pnpm đúng bản, lint xanh, rồi dừng ở typecheck. Lỗi là hai bản `playwright-core`, vì `@axe-core/playwright` kéo bản mới hơn. Kit giờ ghim `playwright-core` (bước 3), nên dự án mới không gặp lỗi này;
  - `policy`: `pnpm audit` thấy 6 critical và 22 high trong 8 gói, đến từ cả hai template. Riêng `next` 16.2.9 có 5 critical.
- **`doctor`:** ở `shop`, lần chạy trước khi mở Claude Code báo bốn dòng chưa đạt:
  - CI chưa xanh trên `develop`: đạt sau bước 7;
  - Claude Code chưa tin cậy thư mục, và hai server MCP chưa bật: đạt sau mục 3;
  - một file kit lệch bản kit, vì kit được sửa sau `init` trong lúc thử. Dự án của bạn không gặp dòng này.

### Bước 7. Sửa code app theo báo cáo của `add`

1. Trong Claude Code, `/ao-intake` tạo một Task cho các chỗ `add` đã báo. Ở `shop`, Task `SHOP-1` (nhãn `ao-fe-dev`) được tạo thẳng bằng token CI theo template Task, vì nội dung đã rõ.
2. Code sửa trên nhánh của Task, rồi mở PR. Thường thì `/ao-build <KEY>` để dev agent làm, rồi `/ao-review`. Ở `shop`, phiên chính sửa, rồi mở PR #5 qua App `ao-dev`.
3. `/ao-preview <KEY>` chạy hai app của PR trên máy bạn bằng pnpm. Bạn xem cả hai.
4. CI xanh thì merge, rồi Cancel Task, kèm comment trỏ tới PR.

**Những gì PR #5 của `shop` sửa:**
- **Gói:** nâng `next` và `eslint-config-next` lên 16.4.6, cùng `zod`, `react-router`, `axios`, `vite`, `dompurify`. Sau đó `pnpm audit` còn 0 high, 0 critical, 4 moderate.
- **`user`:**
  - `output: 'standalone'`;
  - `build` không cần secret. Server kiểm `API_URL` và `AUTH_SECRET` lúc chạy, không phải lúc build;
  - bỏ `NEXT_PUBLIC_API_URL`, vì server gọi API qua `API_URL`;
  - `NEXT_PUBLIC_SITE_URL` mặc định là origin của Production, cho cả ba môi trường;
  - route gọi API lúc prerender (`/api/products/count`) gọi `connection()`, để `build` không gọi API thật.
- **`admin`:**
  - `VITE_API_URL` không bắt buộc, mặc định là `/api`;
  - dev server lấy cổng từ `PORT`, và chuyển `/api` sang `API_URL`, mặc định `http://localhost:3001`.
- **Cả hai:** coverage ghi `lcov.info`.
- **`deploy.yaml`:** `user` nhận `API_URL` và `AUTH_SECRET` từ file secret của môi trường trên VPS.

**Vì sao phải sửa biến nhúng lúc build:** deployer build **một image cho mỗi commit**, rồi chạy image đó ở cả ba môi trường. Biến `NEXT_PUBLIC_*` hay `VITE_*` được viết vào code lúc build, nên mang cùng một giá trị ở mọi môi trường. Giá trị riêng của từng môi trường phải đọc lúc chạy:
- server đọc từ file secret của môi trường trên VPS, như `API_URL`;
- trình duyệt gọi API qua `/api` trên chính host của app.

**Chép kit trong một PR riêng.** PR sửa app không được sửa `.ai-orchestrator/`, `.claude/` hay workflow. Ở `shop`, PR #5 mang theo một sửa của kit, nên `/ao-preview` dừng với `PR #5 changes …, which steer the kit and the agents`, và hai app phải chạy tay. Nếu kit có bản mới sau `init`, chép nó bằng `ao-kit sync` trong một Task và PR riêng (phần 9), trước PR sửa app.

- **Kết quả mong đợi:**
  - PR #5 xanh đủ năm job;
  - `merge-gate` báo "Needs you", vì PR sửa đường dẫn được bảo vệ. Bạn approve rồi tự merge (Squash). Ở `shop`, commit merge là `91b699c`;
  - CI trên `develop` xanh đủ bốn job, và `doctor` in `Every row passes.` Dòng VPS vẫn là câu hỏi, cho bước 8.
- **Nếu lỗi:**
  - `next dev` hỏng với `Cannot find module './src/config/env/server'`: `next.config.ts` không được nạp file `.ts` bằng `import()` bên trong hàm theo `phase`. Next chỉ đọc được file `.ts` trong lúc chạy thân file config.
  - Sau `pnpm add` và đổi nhánh, `node_modules` trên máy có thể mất link của một gói, như `zod`. `pnpm install` báo "Already up to date". Cách sửa: xóa `node_modules` rồi cài lại.

### Bước 8. Lên Development, mỗi app một host

1. **Bạn bấm: cài App `ao-deploy` vào repo.** Deployer trên VPS đọc repo bằng App này. Thiếu nó thì bước 3 dưới đây dừng với `App 5624698 is not installed on TungPH7/shop`.
   1. Trên GitHub, bấm ảnh đại diện → **Settings** → **Applications** → tab **Installed GitHub Apps**.
   2. Bấm **Configure** cạnh `tungph7-ao-deploy`.
   3. Ở **Repository access**, bấm **Select repositories**, gõ `shop`, rồi chọn `TungPH7/shop`.
   4. Bấm **Save**.
2. **Bạn mở VPS** theo mục 9 của [docs/vps-setup.md](vps-setup.md): nạp key, mở đăng nhập root.
3. **Claude thêm dự án vào deployer**, theo mục 13 của [docs/vps-setup.md](vps-setup.md):
   - file secret của Development: `/etc/ao/secrets/shop/development.env` có `API_URL=http://api:3001`, và `AUTH_SECRET` dài 64 ký tự, sinh ngay trên VPS. Staging và Production chưa cần file này cho tới bản release đầu;
   - đoạn `doctor` in ra, với host theo từng app, vào `/etc/ao/deployer.yaml`;
   - `baseline shop` in `develop` `91b699c` và `main` `e4a708a`, khớp với GitHub. Sau đó `--confirm`;
   - `tick --dry-run` chỉ báo `caddy: would write … and reload Caddy`;
   - bật lại timer. Lượt đầu thêm 36 dòng vào Caddyfile, cho sáu site của `shop`. Mỗi site trả 503 tới lần deploy đầu. Không dòng nào của `ao-sample` hay `ao-pilot` bị đổi.
4. **Deploy lần đầu.** Sau `baseline`, deployer coi head hiện tại của `develop` là đã kiểm, nên không tự deploy nó. Bạn yêu cầu deploy trong Claude Code, ở thư mục `shop`:

   ```
   /ao-rollback development 91b699c
   ```

   - Bước kiểm in GO, rồi lệnh tạo yêu cầu deploy bằng login `gh` của bạn. Ở `shop` là yêu cầu `#7769885492`.
   - Deployer nhận yêu cầu sau khoảng 15 giây, ghi `you approved the history of develop up to 91b699c`, build hai image trên VPS, rồi ghi `deployed 91b699c` sau 8 phút 50 giây. GitHub ghi deployment là `success`.
   - Từ lần merge kế tiếp vào `develop`, deployer tự deploy.
5. **Kiểm.** Mở hai trang, đăng nhập basic auth bằng user `ao` và mật khẩu trong `AO_ENV_AUTH`:
   - `https://shop-dev.ao.t2g.io.vn/en`: trang chủ của `user`, tiêu đề "Server-first enterprise foundation". `/` chuyển sang `/en`, và `/en/products` trả 200;
   - `https://shop-admin-dev.ao.t2g.io.vn`: trang của `admin`. `/login` cũng trả 200, vì Caddy trong container trả `index.html` cho mọi đường dẫn lạ. `/api/health` trả 502 cho tới khi có API (B3).

   Không có basic auth thì cả hai host trả 401. Staging và Production của `shop` trả 503, vì chưa có bản nào chạy.
6. **Đóng VPS:** Claude tắt đăng nhập root và gỡ key VPS khỏi ssh-agent (mục 9 của [docs/vps-setup.md](vps-setup.md)).

- **Tài nguyên trên VPS 4 GB:** RAM còn sẵn 2.794 MB, trước khi thêm `shop` là 2.910 MB. Container `user` dùng 55 MiB, `admin` 11 MiB. Image trên VPS: `user` 400 MB, `admin` 144 MB.
- **Nếu lỗi:** ngay sau khi Caddy reload, lần gọi đầu tiên có thể không kết nối được. Gọi lại là bình thường.

### Bước 9. API Spring Boot và database

`apps/api` (Spring Boot 4, Java 21, Maven, PostgreSQL 17, Flyway) lấy từ template Java của bạn, nhánh `codebase`. App này không công khai: chỉ Caddy trong container `admin` (`/api/*`) và server của `user` (`API_URL`) gọi nó, trên mạng Docker của môi trường. Mọi mục dưới đây đã làm thật trên `shop` ngày 14/11/2026 (project-scaffold phần 3, T20–T22); đầu ra ghi ở đây là đầu ra thật.

**Máy bạn cần thêm hai thứ:**
- **JDK đúng bản `<java.version>` của `pom.xml`**, ở đây là 21. `JAVA_HOME` không cần đổi: `mvnw.mjs` tự tìm JDK 21, lần lượt ở `JAVA_HOME` nếu đúng bản, ở `JAVA_HOME_21`, ở JDK nằm cạnh `JAVA_HOME`, rồi ở các thư mục cài thường gặp. Máy bạn có sẵn `C:\opt\jdk-21`, nằm cạnh JDK 17 của `JAVA_HOME`.
- **Docker đang chạy** khi chạy test (Testcontainers) và khi `/ao-preview` bật Postgres. `ao-step` dừng trước lượt `be-dev` và lượt `qa` khi Docker chưa chạy: E2E mà `qa` chạy có test `@local` bật `api` cùng Postgres. `doctor` có dòng `JDK 21 for api` và dòng `Docker is running` khi dự án có app Java.

**Bốn PR, theo thứ tự.** Hai PR đầu sửa đường dẫn được bảo vệ, nên bạn approve và merge tay. PR sửa code không được đụng `.ai-orchestrator/`, để `/ao-preview` chạy được nó.

1. **Chép kit, trong một Task và PR riêng.** Ở `shop`: Task `SHOP-2`, PR #7.

   ```
   node <kit>/scripts/ao-kit.mjs sync e-commerce/shop --key SHOP-2
   ```

   - Lệnh chạy 30 giây, tạo nhánh `feature/SHOP-2-kit-copy` với một commit 34 file. CI xanh đủ năm job, vì các bước Java chỉ chạy khi repo có `apps/*/pom.xml`.
   - Trong lúc thêm `api`, kit được sửa thêm (kit PR #274), nên nhánh này được chép lại bằng cách chạy `sync` lần nữa trên nhánh mới từ `develop`.
2. **Thêm `api`**, trên nhánh của một Task khác. Ở `shop`: Task `SHOP-3`, PR #8.

   ```
   node <kit>/scripts/ao-kit.mjs add e-commerce/shop api --stack spring-boot --from <thư mục template Java> --ref codebase --exclude study-guide-impl/ --exclude prompt.md
   ```

   - **Ý nghĩa:** `add` làm như bước 3, cộng phần riêng của Java:
     - bỏ `.githooks/`, `.github/` và `.claude/` của template; giữ Maven wrapper, `docker-compose.yml`, `docker/`, `Dockerfile`, `.env.example`;
     - viết `apps/api/package.json` không có dependency, với năm script gọi `mvnw.mjs`. Nhờ vậy `pnpm -r run lint`, CI và `/ao-preview` chạy `api` như một app JS;
     - `docs/coding-conventions/` của template thành skill `api-conventions` của `be-dev`, cùng skill `java-springboot`;
     - ghi `api` vào `project.yaml` (cổng 3001, `health: /actuator/health`, không công khai), `deploy.yaml` (`context: apps/api`, `memory: 768m`, `start_timeout: 180`, smoke test chờ `"status":"UP"`) và `roster.local.yaml`.
   - **Kết quả mong đợi** (13 giây): `Copied 93 files of tungph7-learnPostgresql-api-java codebase at 0a0ccaca into apps/api`; `Left out .claude/ (1977 files)`, `.githooks/`, `.github/ (4 files)`; rồi năm chỗ code phải sửa:
     - cổng lấy từ `SERVER_PORT`, không từ `PORT`;
     - `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` không có giá trị mặc định;
     - Dockerfile mở cổng 8080 và kiểm health ở 8080;
     - `SPRING_PROFILES_ACTIVE` đặt cứng trong Dockerfile;
     - dòng 61 của `.dockerignore` có comment cuối dòng.
   - **Thêm tay trong cùng PR**, vì các file này nằm trong `.ai-orchestrator/`:
     - `deploy.yaml`: khóa `database`, như mục 14 của [docs/vps-setup.md](vps-setup.md), và `env` của `api`:

       ```yaml
         api:
           # ...
           env: [ SPRING_PROFILES_ACTIVE, DB_HOST, DB_PORT, POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD ]
       database:
         image: postgres:17-alpine@sha256:d3244e8ce3f165ee3c93d9c4a4b1d0fe48b3a89e2287b717fdcbbde92d405065
         init: apps/api/docker/postgres/init
         memory: 256m
       ```

     - `project.yaml`: `coverage_exclude` của `api`, chép từ `<excludes>` của JaCoCo trong `pom.xml`, đổi sang đường dẫn nguồn, ví dụ `src/main/java/com/tungph7/learnpostgres/common/config/**`. Thiếu nó thì `build-test` đỏ, vì các file JaCoCo loại ra không có trong báo cáo coverage.
   - **Nâng Spring Boot trong cùng PR** (4.0.6 → 4.0.9, bản vá mới nhất của nhánh 4.0). Với 4.0.6, `osv-scanner` thấy 16 gói có lỗ hổng, và `policy` đỏ. Với 4.0.9 thì không còn gói nào. PR phải xanh mới merge được, nên việc nâng không đợi tới PR sửa code.
   - **CI của PR:** `build-test` cài JDK 21, chạy 59 test với Testcontainers và đọc coverage từ JaCoCo, trong khoảng 3 phút. Coverage của dòng đổi là 87,6%. `policy` chạy `osv-scanner`.
   - **Nếu lỗi:** `ao-pr.mjs` từ chối mở PR chồng lên nhánh của PR chép kit (`a feature/ branch is cut from develop`). Chờ PR chép kit merge, rebase lên `develop`, rồi mới mở PR.
3. **`.env` trên máy.** Chép `apps/api/.env.example` thành `apps/api/.env`, rồi thay hai mật khẩu giữ chỗ (`POSTGRES_PASSWORD`, `POSTGRES_ROOT_PASSWORD`) bằng chuỗi ngẫu nhiên. Git bỏ qua file này. `dev` của `api` đọc nó, bật Postgres của `docker-compose.yml`, rồi chạy Spring Boot ở cổng `PORT`.
4. **Sửa code `api` theo báo cáo**, qua một Task và một PR không đụng `.ai-orchestrator/`, như bước 7. Ở `shop`: Task `SHOP-4`, PR #9, sửa 5 file:
   - `application.yml`: `server.port: "${PORT:3001}"`;
   - Dockerfile: `EXPOSE 3001`, `HEALTHCHECK` gọi `${PORT:-3001}`, bỏ `ENV SPRING_PROFILES_ACTIVE=prod`. Mỗi môi trường đặt profile trong file secret của nó;
   - `.dockerignore`: comment của `!README.md` lên dòng riêng;
   - `.env.example` và service `app` của `docker-compose.yml` dùng `PORT` thay `SERVER_PORT`;
   - ba biến database không cần sửa code: chúng đã có tên trong `env` của `deploy.yaml`.

   Rồi `/ao-preview SHOP-4`:
   - **Kết quả mong đợi:** bước kiểm in GO với ba URL. `--go` chạy `pnpm install` rồi bật ba app, trong 2 phút 39 giây. `user` `/en`, `admin` `/`, `api` `/actuator/health` đều trả 200. `/api/v1/health` gọi qua `admin` cũng trả 200. `/api/products` trả `[]`, tức Flyway đã tạo bảng. Docker chỉ chạy `learn-postgres`; service `app` của template không được dựng.
   - Lệnh kết thúc bằng trạng thái sau khi bật: `The preview of SHOP-4 runs on <nhánh>: …`, kèm `Next: /ao-preview SHOP-4 --stop`. Bản kit trước Pilot 3 in dòng này dưới dạng `STOP: the preview of SHOP-4 runs already`; đó cũng không phải lỗi.
   - **Nếu lỗi:**
     - `lint` đỏ vì Spotless định dạng lại `application.yml` và không giữ comment. Chạy `pnpm --filter ./apps/api run lint` trên máy trước khi push; bước này không cần Docker.
     - `user` gọi API qua `API_URL` của `apps/user/.env.development`. File đó ở máy bạn trỏ tới API NestJS cũ, và `user` được viết theo endpoint của API đó, nên `/api/products/count` của `user` trả 500. Ghép `user` với API Java là việc của Epic đầu.
5. **Lên Development.** VPS đang mở; Claude làm theo mục 14 và 15 của [docs/vps-setup.md](vps-setup.md):
   - **Biến:** hai mật khẩu sinh ngay trên VPS. `development.db.env` có 6 biến cho container database. `development.env` thêm 6 biến cho app: `SPRING_PROFILES_ACTIVE=staging`, `DB_HOST=db`, `DB_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`. Profile `dev` của template dành cho máy cá nhân (ghi tham số SQL ở mức TRACE), còn `prod` để dành cho Production.
   - **Gỡ chặn:** ba PR trên merge mà không có báo cáo review, nên deployer từ chối từ commit chép kit (`c405b19 did not pass audit`), và `jira-sync` gắn cờ Needs you lên ba Task. Bạn đã duyệt cả ba PR, nên gõ `/ao-rollback development 05b1a63`. Ở `shop`, đó là yêu cầu deploy `#7782564110`.
   - **Kết quả mong đợi** (18,5 phút): deployer ghi `you approved the history of develop up to 05b1a63`, build `user` (khoảng 6 phút), dùng cache cho `admin`, build `api` (khoảng 6,5 phút, Maven trong Docker). Rồi nó tạo `ao-shop-development-db`, chạy script init một lần, bật ba app mới, chạy smoke test, và ghi `deployed 05b1a63`.
     - Flyway chạy đủ 3 migration khi `api` khởi động. `api` mất 66 giây để khởi động trên VPS, dưới `start_timeout` 180.
     - Qua basic auth: `https://shop-admin-dev.ao.t2g.io.vn/api/v1/health` trả 200 (`Application is running`), `/api/products` trả `[]`, `user` `/en` và `admin` `/` trả 200. `/actuator/*` không lộ ra ngoài, vì Caddy của `admin` chỉ chuyển `/api/*`.
   - **Backup:** cài timer `ao-backup`, chạy một lần (2 giây, bản dump 15.243 byte, chỉ root đọc được), rồi `restore-check shop development` (17 giây): `restored: 3 tables, 6 rows; shop now: 3 tables, 6 rows`.
   - **Nếu lỗi:**
     - Mọi host Development và Staging trả 401 với `AO_ENV_AUTH` đúng: terminal hay phiên Claude Code mở trước lần đổi mật khẩu vẫn giữ giá trị cũ. Mở lại chúng.
     - Docker đánh dấu container `api` là `unhealthy`: `HEALTHCHECK` của template gọi `/actuator/health/liveness`, mà Spring Security trả 401 cho đường này. Deployer kiểm bằng smoke test trên `/actuator/health`, nên deploy vẫn đạt. Sửa `HEALTHCHECK` hoặc luật bảo mật trong một Task.
6. **RAM trên VPS 4 GB**, đo 5 giây một lần:
   - trước khi có `api`: còn trống 2.790 MB;
   - đỉnh, lúc build `user`: dùng 2.441 MB, còn trống 1.474 MB, swap 214 MB. Lúc đổi bản: dùng 1.479 MB;
   - sau, lúc rảnh: còn trống 2.508 MB. `api` dùng 286 MiB, Postgres 45 MiB;
   - ước cho ba môi trường: Staging và Production thêm khoảng 820 MB, còn trống khoảng 1,7 GB lúc rảnh. Image chỉ build một lần cho mỗi commit, nên đỉnh lúc build không nhân lên. VPS 4 GB vẫn đủ; đo lại khi Staging và Production lên.

Dự án đã sẵn sàng cho việc đầu tiên: `/ao-intake` (phần 6). Nếu bạn có ảnh chụp màn hình, hay thiết kế làm trong Claude, thay cho Figma, xem bước 2 của phần 6.

## 6. Một tính năng lớn, từ ý tưởng tới Production

Ví dụ thật: Epic `SMP-23` "Ghim ghi chú lên đầu danh sách" của `ao-sample`. Người dùng ghim tối đa 3 ghi chú lên đầu danh sách, rồi bỏ ghim khi không cần nữa. Đoạn từ ý tưởng tới QA chạy ngày 11–12/11/2026 với kit `c6fdfa8`. Đoạn release chạy ngày 13/11 (giờ Việt Nam) với kit hiện tại. Mọi lệnh, đầu ra, thời gian và chi phí dưới đây là của lần chạy đó.

**Chi phí** quy ra USD theo giá API. Gói Pro hay Max không trả theo cách này, nhưng tỉ lệ giữa các lượt vẫn đúng. **Thời gian** là thời gian agent chạy, chưa kể lúc chờ bạn đọc và duyệt. Câu sau tên lệnh ở bước 1, 5, 7 là bản rút gọn của câu đã gõ; kết quả và số liệu là của lần chạy thật.

| Bước | Lệnh | Dừng ở | Bạn làm | Lượt agent | Thời gian | USD |
|---|---|---|---|---|---|---|
| 1 | `/ao-intake` | Bản nháp Epic | Trả lời 3 câu, "ok", bấm `Start spec` | Phiên chính | vài phút | 0,14 |
| 2 | `/ao-spec SMP-23` | Gate ① | Trả lời câu hỏi, yêu cầu sửa, bấm `Approve spec` | 9 | 24 phút | 6,10 |
| 3 | `/ao-plan SMP-23` | Gate ② | Yêu cầu sửa, bấm `Approve plan` | 5 | 29 phút | 8,80 |
| 4 | `/ao-build SMP-24` | PR nháp | | 3 | 45 phút | 13,45 |
| 5 | `/ao-preview`, `/ao-fix`, `/ao-request` | PR nháp đã sửa | Xem app, yêu cầu sửa | 6 | 22 phút | 7,26 |
| 6 | `/ao-review 23` | Gate ③ | Đọc báo cáo, approve PR | 2 | 23 phút | 5,88 |
| 7 | `/ao-qa`, `QA fail`, làm lại, QA lại | Báo cáo QA | Báo lỗi, approve PR lần hai, bấm `Accept` | 8 | 58 phút | 12,46 |
| 8 | `/ao-release` | Gate ④ | Tạo Fix Version, duyệt điểm cắt | 0 | 48 giây | 0 |
| 9 | `/ao-ship v0.2.0` | Gate ⑤ | UAT trên Staging, approve PR release | 2 | 6,6 phút | 1,05 |
| 10 | Production | | Bấm `Release`, `Complete` | 0 | 28 giây | 0 |
| | **Tổng** | | | **35** | **khoảng 3,5 giờ** | **khoảng 55,1** |

Ba lượt chạm giới hạn usage 5 giờ của tài khoản. Lần nào cũng vậy: chạy lại đúng lệnh khi hạn mức mở lại, và agent chạy tiếp đúng phiên của nó (phần 9).

Lần chạy này có trước `/ao-run` (C2), nên bạn gõ từng lệnh. Cách để `/ao-run` gõ thay nằm ở phần 9.

### Bước 1. Ý tưởng thành Epic: `/ao-intake`

```
/ao-intake ghim ghi chú lên đầu danh sách
```

- **Chuyện xảy ra:** Claude ở phiên chính hỏi bạn từng câu một. Với `SMP-23` có ba câu: ghim tối đa bao nhiêu ghi chú (3), trạng thái ghim lưu ở đâu (ở API, nên giống nhau ở mọi trình duyệt), và phạm vi. Claude viết bản nháp theo template Epic vào `.ai/intake/`.
- **Dừng ở:** bản nháp. Bạn trả lời "ok" thì Epic `SMP-23` mới được tạo trên Jira, ở trạng thái New.
- **Bạn bấm:** `Start spec` trên Epic. Epic sang Specifying.
- **Chi phí:** 0,14 USD.

### Bước 2. SPEC và thiết kế: `/ao-spec SMP-23` tới gate ①

```
/ao-spec SMP-23
```

- **Chuyện xảy ra:**
  - `ba` viết `docs/specs/SMP-23/spec.md` với AC1–AC11, rồi hỏi 4 câu. Claude đưa câu hỏi ra chat bằng tiếng Việt. Bạn trả lời "ok cả 4", Claude chép nguyên văn câu trả lời rồi chạy tiếp.
  - `ux` vẽ màn hình S1 trong `design.md` và hỏi 8 câu. Bạn trả lời "Ok cả 8".
  - `ux` comment `Cần ba:` để thêm hai câu cho trình đọc màn hình, và lệnh tự gọi `ba` làm việc đó ngay.
  - `sa` không chạy, vì SPEC đã có mục NFR.
  - `ba` mở PR tài liệu #22.
- **Sửa trước gate:** gõ yêu cầu ngay sau mã Epic, ví dụ:

  ```
  /ao-spec SMP-23 gộp ba Story thành một
  ```

  `ba` gộp Story và giữ nguyên AC1–AC11, rồi comment `Cần ux:`. Lệnh tự gọi `ux` sửa cột User story của `design.md`.
- **Có ảnh chụp màn hình thay cho Figma** (project-scaffold phần 2, mục 2.5; chạy thật ở Epic `SHOP-7`, phần 7, bước 1–4):
  - Trước khi gõ `/ao-spec`, chép ảnh vào `.ai/design-inbox/<EPIC>/`. Mỗi ảnh tối đa 1 MB, cạnh dài tối đa 2.000 px; [docs/agents.md](agents.md) chỉ cách thu nhỏ bằng Paint.
  - `ux` biến các ảnh này thành màn hình kiểu Ảnh, ghi `screenshot:`, và rút màu, font, khoảng cách và component vào mục Design System của `design.md`.
  - Ở `/ao-plan`, nếu app chưa có `docs/design-system/<app>.md`, hoặc có mục "mới", thì `sa` đặt Task "Design system của <app>" lên đầu plan. `fe-dev` làm Task đó trước mọi Story có giao diện.
- **Có thiết kế làm trong Claude** (Design hay Design System, mỗi cái là một artifact `https://claude.ai/artifact/<id>`; kit PR #353, #355; đã thử `add` và `render` trên một artifact thật, chưa chạy trong Epic nào):
  - Trong Claude, mỗi màn hình là một khung, tên file theo mã màn hình của dự án, như `USR-CART01.dc.html`. Dán link artifact vào mô tả Epic; `/ao-intake` hỏi điều này.
  - Sau `Start spec`, trước `/ao-spec`, gõ `/ao-design <EPIC>`. Không agent nào chạy: phiên chính đọc artifact, chép file nguồn vào `.ai/design-inbox/<EPIC>/`, chụp từng khung, rồi in bảng màn hình và lỗi.
  - `/ao-spec` dừng và chỉ bạn tới `/ao-design` khi mô tả Epic còn link chưa lấy. `ux` viết màn hình kiểu Claude Design, ghi `claude-design:` và `prototype:` (trang `<mã>.html` không script), và thêm mã mới vào sổ `docs/design-system/screens.md`. Bạn duyệt cả ảnh, trang mẫu và sổ mã ở gate ①.
  - Cách đặt tên khung, mã màn hình và các giới hạn: [docs/agents.md](agents.md), mục Mã màn hình và mục Đưa thiết kế Claude Design vào repo.
- **Gate ①:** đọc `spec.md` và `design.md` trong PR #22, rồi bấm `Approve spec` trên Epic.
- **Thời gian, chi phí:** 9 lượt (`ba` 6, `ux` 3), 24 phút, 6,10 USD. Lượt đắt nhất là `ba` viết SPEC (7,9 phút, 1,73 USD).

### Bước 3. Plan: `/ao-plan SMP-23` tới gate ②

```
/ao-plan SMP-23
```

- **Chuyện xảy ra:**
  - `sa` viết `plan.md` cùng ADR-0003 và ADR-0004 (15,6 phút, 3,74 USD).
  - `ba` tạo Story `SMP-24` "Ghim và bỏ ghim", với Sub-task BE `SMP-25` và FE `SMP-26`. Lượt này chạm giới hạn 5 giờ giữa chừng, và chạy tiếp đúng phiên khi gõ lại lệnh.
- **Sửa trước gate:**

  ```
  /ao-plan SMP-23 chuyển E2E của AC11 và pin-helpers.ts sang Sub-task FE
  ```

  `sa` sửa plan trên PR #22 rồi comment `Cần ba:`. Lệnh tự gọi `ba` sửa Sub-task trên Jira.
- **Gate ②:** đọc `plan.md`, rồi bấm `Approve plan`. `merge-gate` merge PR #22 (`d9030d9`), và `SMP-24` sang Ready.
- **Thời gian, chi phí:** 5 lượt, 29 phút, 8,80 USD.

### Bước 4. Code: `/ao-build SMP-24`

```
/ao-build SMP-24
```

- **Chuyện xảy ra:**
  - `be-dev` làm Sub-task BE theo TDD: 13,1 phút, 3,68 USD.
  - `fe-dev` làm Sub-task FE trên cùng nhánh Story. Lượt đầu chạm giới hạn ở 2,70 USD, lượt chạy tiếp thêm 22,9 phút và 7,07 USD.
  - `fe-dev` mở PR nháp #23. Item vẫn ở In Progress: PR nháp chưa sang In Review.
- **Dừng ở:** PR nháp chờ bạn xem trước. Ảnh màn hình S1 (desktop, mobile) và mẫu API nằm trong `.ai/runs/SMP-24/preview/`.
- **Đo được:** unit test api 246, web 256; integration của API 74; E2E 49.
- **Thời gian, chi phí:** 3 lượt, 45 phút, 13,45 USD.

### Bước 5. Xem trước và sửa: `/ao-preview`, `/ao-fix`

```
/ao-preview SMP-24
```

- **Chuyện xảy ra:** thư mục dự án chuyển sang nhánh của PR, rồi bật `api` ở `:3001` và `web` ở `:3000`. Bạn dùng thử app trên trình duyệt.

```
/ao-fix 23 đảo thứ tự trong nhóm đã ghim: ghim sau cùng đứng trên cùng
be: trả danh sách theo thứ tự mới
fe: hiển thị theo thứ tự mới, sửa E2E
```

- **Chuyện xảy ra:**
  - Claude hỏi yêu cầu này đổi gì. Bạn chọn "đổi AC", nên lệnh chạy với `--change ac`.
  - Bước kiểm tự tắt bản xem trước.
  - `ba` sửa AC1, AC2 trên Jira và trong SPEC trên nhánh của PR, rồi comment `Cần sa:` và `Cần ux:` trên Epic.
  - `be-dev` và `fe-dev` sửa phần của mình, theo dòng `be:` và `fe:`. PR vẫn là nháp, chưa review.
- **Thời gian, chi phí:** 4 lượt, 19 phút, 6,27 USD.
- **Yêu cầu còn mở:** `/ao-request SMP-23` chạy `sa` và `ux` cho hai comment trên. Hai lượt hết 3,4 phút, 0,99 USD.

### Bước 6. Review: `/ao-review 23` tới gate ③

```
/ao-review 23
```

- **Chuyện xảy ra:**
  - PR thôi là nháp. `jira-sync` đưa item sang In Review.
  - `reviewer` (effort `xhigh`) báo 1 Medium (plan và design còn tả thứ tự cũ) và 2 Low: 8,7 phút, 2,39 USD.
  - `security` (effort `max`) không có finding: 14,1 phút, 3,49 USD.
- **Gate ③:** đọc hai báo cáo và diff, rồi approve PR. `merge-gate` merge (`a39067b`), và deployer đưa bản lên Development.
- **Thời gian, chi phí:** 2 lượt, 23 phút, 5,88 USD.

### Bước 7. QA, có cả `QA fail`: `/ao-qa SMP-24`

Bạn tự thử trên Development và thấy lỗi: `id` có mã `%` hỏng, như `%FF`, nhận 400 thay vì 404.

```
/ao-qa SMP-24 fail: id có mã % hỏng (%FF, %C3%28) nhận 400 INVALID_BODY; mong đợi 404 như id không tồn tại
```

- **Chuyện xảy ra:**
  - Lỗi này chưa có trong AC, nên lệnh chạy với `--change ac`. `ba` thêm AC12 trên Jira.
  - `qa` tái hiện lỗi bằng `curl` và trên trang, viết báo cáo FAIL, rồi bấm `QA fail`. Item về In Progress.
- **Làm lại:**

  ```
  /ao-build SMP-24
  ```

  - Story có hai Sub-task, nên lệnh dừng hỏi cách chia việc. Bạn duyệt: `be:` sửa API, `fe:` thêm E2E cho AC12.
  - Nhánh mới `feature/SMP-24-pin-notes-r2` tách từ `develop`.
  - `ba` đưa AC12 vào `spec.md`. `be-dev` viết test trước, thấy test fail với 400, rồi sửa. `fe-dev` thêm 5 E2E và mở PR nháp #24.
  - `/ao-review 24`: PR không đổi giao diện, nên không cần xem trước. `reviewer` báo 4 Low, `security` không có finding. Bạn approve; `merge-gate` merge (`61f4cec`).
- **QA lại:**

  ```
  /ao-qa SMP-24
  ```

  `qa` báo PASS cho AC1–AC12, 54/54 E2E trên Development. Item sang In QA. Bạn bấm `Accept`, và `SMP-24` sang Done.
- **Thời gian, chi phí:** 8 lượt, 58 phút, 12,46 USD. Riêng vòng `QA fail` và làm lại hết 11,27 USD.

### Bước 8. Cắt release: `/ao-release` tới gate ④

```
/ao-release
```

- **Chuyện xảy ra** (13 giây, không agent): lệnh in điểm cắt và các item sẽ vào bản:

  ```
  develop: 5 commits since v0.1.0; cut point 61f4cec "fix(notes): answer 404 for pin ids that do not decode to UTF-8 (SMP-24)"
  In v0.2.0: SMP-22, SMP-24 (Done)
  Fix Versions on Jira: v0.2.0 (unreleased), v0.3.0 (missing)
  STOP: gate ④ waits for the Fix Version v0.3.0 on Jira
  ```

- **Bạn tạo Fix Version:** kit cần cả bản sẽ cắt và bản kế tiếp. Vào space trên Jira → **Releases** → **Create version** → gõ `v0.3.0` → **Save**.
- **Gate ④:** duyệt điểm cắt và danh sách, rồi gõ:

  ```
  /ao-release v0.2.0 61f4cec
  ```

  Lệnh chạy 35 giây, không agent: gắn Fix Version `v0.2.0` cho các item, rồi tạo nhánh `release/v0.2.0` dưới tên bot `ao-dev`. Deployer đưa bản lên Staging sau 28 giây.

### Bước 9. Phát hành: `/ao-ship v0.2.0` tới gate ⑤

```
/ao-ship v0.2.0
```

- **Chuyện xảy ra** (396 giây):
  - `qa` chạy regression trên Staging: 54/54 E2E qua, không có Bug mở. 2 phút, 0,42 USD.
  - `devops` viết release note: phần cho `CHANGELOG.md`, mô tả PR, mô tả Fix Version. 1,6 phút, 0,63 USD.
  - Script commit `docs/releases/v0.2.0.md` và `CHANGELOG.md` lên nhánh release, rồi mở PR #28 vào `main`.
- **Gate ⑤:**
  1. Làm UAT trên Staging: ghim, ghim tới giới hạn 3, bỏ ghim, tải lại trang.
  2. Đọc PR #28.
  3. Approve PR, nhưng **không merge**.

  Chưa tới một phút sau, `merge-gate` merge bằng merge commit (`ab62bfb`), gắn tag `v0.2.0`, rồi mở và merge PR #29 đưa `main` về `develop`.

### Bước 10. Production, `Release`, `Complete`

- Deployer đưa `v0.2.0` lên Production sau 28 giây. `/ao-status` in `Production v0.2.0 (ab62bfbf)`.
- **Bạn bấm trên Jira:**
  - **Release** Fix Version `v0.2.0`. Dán vào mô tả nội dung file `.ai/runs/v0.2.0/fix-version.md` mà `devops` đã viết.
  - **Complete** Epic `SMP-23`.

  Ở lần chạy này, hai việc trên do Claude làm qua API theo lời bạn nhờ. Kit chưa có lệnh riêng cho chúng.

## 7. Epic Spring Boot trọn vòng: `SHOP-7` của `shop`

Ví dụ thật: Epic `SHOP-7` "Danh mục sản phẩm" của `shop`, dự án dựng ở phần 5. Dự án có `user` (Next.js), `admin` (React và Vite), `api` (Spring Boot 4, Java 21, PostgreSQL 17, Flyway).
- Người quản trị xem, tìm, thêm, sửa, ẩn và xóa sản phẩm trong `admin`.
- Khách xem danh sách, tìm không dấu, sắp xếp theo giá và xem chi tiết sản phẩm trong `user`.
- Trang sản phẩm có thẻ meta, JSON-LD và sitemap.

Epic đi từ `/ao-intake` ngày 14/11/2026 tới Production đêm 17/11, trong bản `v0.3.0`. Database Production lúc đó đã có dữ liệu. Mọi lệnh, đầu ra, thời gian và chi phí dưới đây là của lần chạy đó (Pilot 3).

Thứ tự lệnh và các gate giống hệt phần 6. Phần này chỉ ghi những gì khác khi dự án có nhiều app, có Java và có database.

**Kết quả:**
- **50 item Done vào Fix Version `v0.3.0`:**
  - 9 Story, trong đó 5 Story có Sub-task cho cả `be-dev` lẫn `fe-dev`;
  - 10 Task của plan;
  - 28 Task và Bug thêm trong lúc làm, phần lớn để sửa finding của review;
  - 3 item ngoài Epic.

  Một Task của plan bị Cancel (bước 9).
- **Code:** 371 file của ba app, +32.085 và −4.847 dòng.
- **Kiểm:** regression trên Staging chạy 138 E2E: 132 đạt, 0 lỗi, 6 bỏ qua.
- **Database:** migration V4 nâng database Production đang có 5 sản phẩm mà không mất giá nào.

**Chi phí** quy ra USD theo giá API, như phần 6. **Thời gian** là tổng thời gian các lượt agent chạy. Từ lúc bắt đầu SPEC (sáng 15/11) tới Production mất khoảng 2,5 ngày, tính cả đêm, lúc chờ bạn, và các lượt chạy song song (bước 8).

| Bước | Lệnh | Dừng ở | Bạn làm | Lượt agent | Thời gian | USD |
|---|---|---|---|---|---|---|
| 1 | `/ao-intake` | Bản nháp Epic | Trả lời 2 câu, "OK", bấm `Start spec` | Phiên chính | | 0 |
| 2 | `/ao-spec SHOP-7` | Gate ① | Trả lời 28 câu bằng một câu "Đồng ý tất cả", bấm `Approve spec` | 6 | 48 phút | 12,31 |
| 3 | `/ao-plan SHOP-7` | Gate ② | Bấm `Approve plan` | 3 | 47 phút | 13,97 |
| 4–6 | `/ao-build` cho 47 item | PR nháp | | 65 | 17,6 giờ | 266,30 |
| 4–7 | `/ao-fix`, `/ao-request` | PR đã sửa | Chọn finding nào phải sửa | 25 | 3,5 giờ | 35,55 |
| 7 | `/ao-review` | Gate ③ | Approve PR | 118 | 11,3 giờ | 204,99 |
| 8 | `/ao-qa` | Báo cáo QA | Bấm `Accept` | 64 | 6,5 giờ | 68,58 |
| 9 | `/ao-release` | Gate ④ | Tạo Fix Version kế tiếp, duyệt điểm cắt | 0 | | 0 |
| 9 | `/ao-ship v0.3.0` | Gate ⑤ | Approve PR release | 2 | 11 phút | 2,16 |
| 10 | Production | | Bấm `Release`, `Complete` | 0 | | 0 |
| | **Tổng** | | | **283** | **khoảng 41 giờ** | **khoảng 604** |

Cùng bản `v0.3.0` còn 3 item ngoài Epic, tổng 54,67 USD: Task chép kit có chạy song song (`SHOP-38`, 45,18 USD vì 5 vòng review), một Bug và một Task cấu hình. Tính cả việc trước Epic (phần 5, chép kit, `v0.1.0`, `v0.2.0`), cả Pilot 3 tốn khoảng 720 USD theo giá API. Bạn dùng gói Max 5x nên không trả thêm tiền, nhưng cuối Pilot 3 hạn mức 7 ngày của tài khoản đã dùng tới 89%.

**Chi phí theo loại item** (build, sửa, review, QA của chính item đó):

| Loại item | Số item | USD trung bình | Đắt nhất |
|---|---|---|---|
| Story | 9 | 19,85 | `SHOP-28` tìm và sắp xếp: 30,65 (QA fail một lần vì test E2E sai, build lại) |
| Task của plan | 10 | 18,05 | `SHOP-10` design system của `user`: 34,99 (ba vòng sửa sau review) |
| Task, Bug thêm trong lúc làm | 28 | 7,72 | `SHOP-46` sửa 1 Medium và 6 Low của API thêm sản phẩm: 16,97 |

Tiền đi vào đâu: build 44%, review 34%, QA 11%, sửa 6%. Riêng 28 item thêm trong lúc làm đã tốn 216 USD, tức 36% của Epic. Cách bớt khoản này ở cuối phần.

### Bước 1. Ảnh thay cho Figma, rồi `/ao-intake`

- **Ảnh:** chưa có Figma, nên bạn chép 5 ảnh chụp một trang mẫu vào `.ai/design-inbox/SHOP-7/`, kèm `tokens.md` ghi màu và font đo trên trang đó. Cách chép ảnh ở bước 2 của phần 6.
- **Câu hỏi đầu tiên là điều ba app đang hiểu khác nhau.** Ở `shop`, ba app hiểu giá theo ba cách:
  - `api` lưu `NUMERIC(12,2)`, chú thích là USD;
  - `admin` dùng `priceCents`;
  - `user` dùng `priceVnd`.

  Bạn chọn: đồng Việt Nam, số nguyên, hiển thị `1.250.000 ₫` ở cả hai ngôn ngữ. Câu thứ hai là ảnh sản phẩm: chưa có, nên dùng ảnh giữ chỗ theo design system.
- Bạn giao Claude chọn các trường, cách tìm và cách sắp xếp theo chuẩn ngành (Baymard, Shopify, Google Merchant Center). Bản nháp dài 17.772 ký tự; bạn "OK" thì Epic được tạo.

### Bước 2. `/ao-spec SHOP-7` tới gate ①

- **Chuyện xảy ra:**
  - `ba` viết 6 story (US1–US4 cho `admin`, US5–US6 cho khách) với AC1–AC28, rồi hỏi 12 câu.
  - `ux` vẽ S1–S6 trong `design.md`, gồm màn hình kiểu Ảnh và mục Design System, rồi hỏi 16 câu.
  - Câu nào cũng có đề xuất. Bạn trả lời một lần: "Đồng ý tất cả… cứ làm theo đề xuất không cần hỏi tôi". Claude chép nguyên văn câu này vào `.ai/runs/SHOP-7/answers.md`, và dùng lại cho mọi câu hỏi có đề xuất về sau.
- **`sa` viết NFR1–NFR27, và vài quyết định này đáng biết khi dùng Spring Boot:**
  - Tìm không dấu không cần extension `unaccent`: một hàm có sẵn của PostgreSQL 17 điền cột tên không dấu.
  - Giá là `BIGINT`.
  - Font Urbanist của trang mẫu thiếu chữ tiếng Việt, nên dùng Be Vietnam Pro.
  - NFR27: deployer không backup trước migration, nên ở gate ⑤ bạn phải xác nhận bản backup Production mới nhất chưa quá 24 giờ.
- **PR tài liệu #17:** 6 file, +1.037 dòng, chỉ trong `docs/specs/SHOP-7/`.
- **Nếu lỗi:** `ao-step` chỉ in dòng đầu của mỗi câu hỏi. Đề xuất mà agent viết ở ý con thì không hiện trong chat; đọc đủ trong `spec.md`.

### Bước 3. `/ao-plan SHOP-7` tới gate ②

- **`sa`** (29,7 phút, 7,94 USD) viết `plan.md` và 3 ADR:
  - nâng bảng sản phẩm theo kiểu expand/contract, có trigger giữ cột giá cũ khớp với cột mới;
  - tìm không dấu bằng cột sinh;
  - tách API quản trị khỏi API của khách.

  Plan gồm 11 Task và 9 Story. Ba Task nặng (schema V4, domain, dữ liệu thử) có nhãn `ao-effort-xhigh`.
- **Thứ tự trong plan:** Task design system của mỗi app (2 Task cho mỗi app) đứng đầu; rồi Task nền của `api`; rồi tới Story.
- **`ba`** (16 phút, 5,11 USD) tạo 30 item (11 Task, 9 Story, 10 Sub-task) và 25 liên kết Blocks.
- **Story chạm cả API lẫn giao diện** có hai Sub-task, một của `be-dev` và một của `fe-dev`. `/ao-build` chạy `be-dev` trước, rồi `fe-dev`, trên cùng một nhánh và một PR.

### Bước 4. Design system trước mọi Story

- **Bốn Task `SHOP-8`…`SHOP-11`** (`fe-dev`) làm cho mỗi app:
  - token sáng và tối;
  - font Be Vietnam Pro tự host;
  - khung trang và component dùng chung;
  - `docs/design-system/admin.md`, `user.md`.

  QA của `SHOP-8` đo bằng axe: 0 vi phạm ở cả giao diện sáng lẫn tối. Các Story sau dùng hai file design system này.
- **Chi phí:** 106 USD cho 4 Task. Đắt vì bạn chọn sửa cả Low trước khi approve: PR #18 và PR #19 mỗi PR đi 2–3 vòng sửa và review. Mỗi vòng review lại tìm thêm vài Low nhỏ về chữ nghĩa. Từ giữa Epic, Low chuyển sang Task theo dõi (bước 7).
- **Nếu lỗi:** CI đỏ ở "Coverage of changed lines" dù dòng mới phủ 100%. Nguyên nhân là file đã sửa không nằm trong báo cáo coverage của app. `/ao-fix` thêm file vào coverage và viết test cho nó. Từ kit PR #293, `fe-dev` và `be-dev` chạy `coverage-diff.mjs` trước khi push.

### Bước 5. Code Java: `be-dev`

- **Docker phải chạy** khi `be-dev` làm việc, vì test Java dùng Testcontainers. Docker chưa chạy thì `ao-step` dừng trước lượt `be-dev`, và cả trước lượt `qa` (test `@local` của E2E cần Postgres). `qa` không tự bật Docker Desktop. Bật Docker Desktop ngay trước lượt đó, và tắt ngay sau.
- **Ví dụ `SHOP-13` "Schema V4 của `app.products` (expand)",** nhãn `xhigh`:
  - `be-dev`: 99 lượt, 25 phút, 7,56 USD. Lượt này viết migration Flyway V4: thêm cột mới, trigger giữ cột cũ khớp, và test chạy trên Postgres thật bằng Testcontainers.
  - `reviewer` 2,26 USD; `security` ở `max` 2,69 USD, vì item có nhãn effort và PR chạm `migrations/`; `qa` 1,55 USD.
  - Tổng 14,06 USD. Bốn Task `api` của plan tốn 10,69–15,82 USD mỗi Task.
- **CI của PR Java:**
  - Testcontainers chạy test trên Postgres thật;
  - JaCoCo đo coverage, và dòng đổi phải phủ ít nhất 80%;
  - `osv-scanner` kiểm lỗ hổng của các gói Maven.
- **Migration chạy thật:** V4, V5, V6 chạy trên Staging, rồi trên Production đang có 5 sản phẩm. Giá vẫn là số đồng, không bị đổi sang USD. Sản phẩm có giá 0 chuyển sang Ẩn, đúng luật của V4.

### Bước 6. Một Story có Sub-task: `SHOP-21` "Khách xem chi tiết sản phẩm"

PR #40, tổng 20,49 USD:

| Lượt | Agent | Effort | Thời gian | USD |
|---|---|---|---|---|
| 1 | `be-dev`: Sub-task API của khách | `high` | 18,8 phút | 5,48 |
| 2 | `fe-dev`: Sub-task trang S5 | `high` | 25,8 phút | 7,93 |
| 3–4 | `reviewer` (lượt 3 dừng vì giới hạn usage, lượt 4 chạy tiếp) | `xhigh` | 7,7 phút | 3,12 |
| 5 | `security` | `max` | 10,5 phút | 3,23 |
| 6–7 | `qa` (lượt 6 bị thay, bước 8) | `high` | 5,0 phút | 0,72 |

- **Review:** không có Critical hay High. 1 Medium và 1 Low phía `api` thành Task `SHOP-53`.
- **`/ao-preview`:** không chạy trong Epic này. Lúc đầu `fe-dev` tự chụp ảnh trang ở 1440 và 1024 px, sáng và tối, vào `.ai/runs/<KEY>/preview/`. Từ khi bật làn chạy song song (bước 8), `/ao-preview` dừng ngay ở bước kiểm. Bật app trong làn lúc đó là việc kit còn phải làm. C2 đã làm việc này (kit PR #332): `/ao-preview` bật app từ làn của item, thư mục dự án đứng yên ở `develop`, và đã chạy thật ở `SHOP-83`, `SHOP-84` ([tasks/c2/verification.md](../tasks/c2/verification.md)). `/ao-preview` đã chạy đủ ba app và Postgres ở `SHOP-4` (phần 5, bước 9), trước Epic.

### Bước 7. Review, gate ③, và finding Medium, Low

- **`reviewer` ở `xhigh` review mọi PR,** trung bình 1,61 USD một lượt.
- **`security` có hai mức:**
  - `max` khi PR chạm đường dẫn nhạy cảm, như `pom.xml`, `*Controller.java`, `dto/`, `migrations/`, `package.json` (danh sách ở `security_review` của `gates.yaml`): trung bình 2,65 USD một lượt, 34 lượt;
  - `high` với PR khác: trung bình 0,47 USD.
- **Luật dùng từ giữa Epic:**
  - PR không còn Critical hay High thì approve ngay;
  - Medium và Low thành một Task theo dõi, không chạy thêm vòng sửa và review trên PR;
  - Low nhỏ gom vào một Task chung cho mỗi vai trò: `SHOP-39` cho `fe-dev`, `SHOP-68` cho `be-dev`.

  Luật này ra đời vì mỗi vòng sửa cộng review lại tốn 4–9 USD, và vòng sau thường chỉ tìm thêm Low.
- **Gate ③ ở `shop`:** từ giữa Epic, bạn giao Claude approve PR không còn Critical hay High, và Accept item sau khi QA đạt. Gate ④ và ⑤, Release và Complete trên Jira vẫn là của bạn.
- **Từ C1 (kit PR #313–#324, sau Epic này), kit làm sẵn các luật trên:**
  - chỉ Critical và High chặn merge; Medium và Low không mở vòng sửa, và `/ao-qa` đưa chúng vào Task finding của Epic (nhãn `ao-findings`);
  - review theo tầng đường dẫn của PR: `reviewer` ở `high`, lên `xhigh` ở tầng Nguy cấp; `security` ở `max` ở tầng Nguy cấp, `high` ở tầng Nhạy cảm, và không chạy ở tầng Thường và Tài liệu;
  - item mức Nặng (`ao-level-heavy`) được review như PR Nguy cấp. Nhãn effort chỉ còn dùng cho dev agent.

  Chi tiết: [quality-gates.md](quality-gates.md), mục Review theo tầng đường dẫn, và [dev-workflow.md](dev-workflow.md), mục Mức quy trình.

### Bước 8. QA trên Development, và chạy song song

- **`qa` chạy E2E trên host thật** qua `E2E_USER_URL` và `E2E_ADMIN_URL`, với basic auth lấy từ `AO_ENV_AUTH`.
  - Ảnh chụp được đính vào item trên Jira.
  - File khác (log E2E, script kiểm) nằm trong `.ai/qa/<KEY>/`.
- **QA tìm ra lỗi mà unit test không thấy:**
  - `SHOP-56`: mọi POST từ `admin` trên Development trả 403 "Invalid CORS request". Caddy trong container `admin` không tin Caddy của VPS nên ghi đè `X-Forwarded-Proto` thành `http`, và Spring so origin `https` với `http`. Sửa bằng cách giữ header đó; `SHOP-57` thêm job `caddy-proxy` vào CI.
  - `SHOP-51`: log WARN của Hibernate ghi cả câu INSERT, kèm tên và mô tả sản phẩm. Sửa bằng cách tắt log câu lệnh lỗi ở mọi profile.

  Cùng bản còn Bug `SHOP-44`: hàm `app.gen_uuid_v7` chỉ chạy đúng với một `search_path`. Migration V5 sửa bằng cách ghi rõ schema của `pgcrypto`.
- **Chạy song song:** từ giữa Epic, Task `SHOP-38` chép kit có làn chạy song song vào `shop`. `project.yaml` có thêm khối:

  ```yaml
  runs:
    worktrees: true
    lanes_max: 3
    min_free_ram_gb: 1.5
    copy:
      - apps/api/.env
      - apps/user/.env.development
  ```

  - Mỗi item được một worktree `e-commerce/shop-wt/<KEY>`, với cổng riêng và Postgres riêng trên Docker. Nhờ vậy ba item build cùng lúc mà không tranh cổng.
  - Mỗi môi trường chỉ có một lượt QA tại một thời điểm.
- **(Trước C2) Không approve PR khi có QA đang chạy hay đang chờ.** Từ C2, `merge-gate` chờ lượt QA đó xong rồi mới merge ([release-workflow.md](release-workflow.md)). PR merge thì Development deploy bản mới, và lượt QA đang chạy bị thay (`superseded`) rồi phải chạy lại. Chuyện này xảy ra 3 lần trong Pilot 3. Hãy approve các PR cùng lúc, rồi chỉ QA sau lần merge cuối.

### Bước 9. Release `v0.3.0`: gate ④ và ⑤

- **Dữ liệu thử trên Production trước gate ④:** 5 sản phẩm, thêm qua API quản trị trên Staging và Production.
  - Kit chưa đưa basic auth của Production vào phiên `devops`, nên Claude chạy việc này bằng script.
  - Task `SHOP-12` của việc đó không có PR, nên không chuyển sang Done được. Nó bị Cancel với resolution "Won't do", kèm comment ghi đã làm bằng script.
  - Từ kit PR #311, việc như vậy trên Development và Staging là Task vận hành (nhãn `ao-ops`): `devops` làm trên môi trường và ghi bằng chứng, `qa` kiểm, rồi bạn Accept, không cần PR ([dev-workflow.md](dev-workflow.md), mục Task vận hành). Production vẫn chưa có đường này: agent không có basic auth của Production.
- **`/ao-release`** (không tham số):
  - lệnh in 53 commit từ `v0.2.0`, điểm cắt `187898c` và 50 item;
  - rồi dừng cho tới khi Jira có Fix Version kế tiếp (`v0.4.0`). Bạn tạo version đó, duyệt gate ④, rồi gõ:

  ```
  /ao-release v0.3.0 187898c
  ```

  Nhánh `release/v0.3.0` được cắt, và deployer đưa nó lên Staging, kể cả migration.
- **`/ao-ship v0.3.0`:**
  - `qa` chạy regression trên Staging: 6,7 phút, 0,89 USD;
  - `devops` viết release note: 1,27 USD;
  - `merge-gate` merge PR #71 (release note và `CHANGELOG.md` vào `release/v0.3.0`);
  - lệnh mở PR #72 (`release/v0.3.0` vào `main`).
- **Trước gate ⑤:**
  - Đọc lại mô tả PR release và `.ai/runs/v0.3.0/fix-version.md`. Ở lần chạy này, `devops` viết sai một câu về `SHOP-12`, và Claude sửa trước khi bạn duyệt.
  - Chạy backup tay trên VPS (`systemctl start ao-backup.service`), theo NFR27.
- **Gate ⑤:** bạn approve PR #72. `merge-gate` merge (`900aac9`) và gắn tag `v0.3.0`. Deployer đưa bản lên Production và báo success.
- **Nếu lỗi:** PR merge `main` về `develop` (#73) nằm ở "Waiting … CI green", dù CI đã xanh. Gõ:

  ```
  gh workflow run merge-gate.yml
  ```

  `merge-gate` chạy lại và merge.

### Bước 10. Jira: `Release` và `Complete`

- **Release `v0.3.0`:** dán nội dung `fix-version.md` vào mô tả.
- **Complete Epic:** mọi item con phải Done hoặc Cancelled. Item Cancelled phải có resolution: "Won't do", "Duplicate", "Not a bug" hoặc "Cannot reproduce". Item Done phải nằm trong một Fix Version đã Release.

### Bớt chi phí: bài học từ `SHOP-7`

1. **Không chạy thêm vòng sửa và review khi PR không còn Critical hay High.** Medium và Low thành Task theo dõi; Low nhỏ gom vào một Task chung cho mỗi vai trò. Nếu áp luật này từ đầu, phần lớn trong 216 USD của các item thêm trong lúc làm đã không tốn. Từ C1, kit làm luật này (bước 7).
2. **Gom các bản sửa kit vào một lần chép.** Ba lần chép kit trong Pilot 3 tốn 95 USD. Hai lần đầu đi 4 và 5 vòng review (40,19 và 45,18 USD); lần thứ ba đi 1 vòng (9,61 USD).
3. **Approve các PR cùng lúc, rồi QA sau lần merge cuối,** để không lượt QA nào bị thay giữa chừng (bước 8). Từ C2, `merge-gate` chờ lượt QA đang chạy xong rồi mới merge, nên bạn approve lúc nào cũng được.
4. **Chạy agent khi hạn mức còn nhiều.** Cả Pilot 3 có 21 lượt dừng vì giới hạn usage. Chạy lại đúng lệnh thì agent chạy tiếp đúng phiên của nó; hai lỗi khi chạy tiếp đã được sửa ở kit PR #301 và #302.

### Khi gặp lỗi

- **Agent kết thúc lượt trong lúc E2E còn chạy nền:** dừng các tiến trình nó để lại, rồi chạy lại lệnh với ghi chú "chờ E2E chạy xong ở tiền cảnh".
- **Dev server mồ côi sau khi QA bị dừng:** tìm tiến trình cha, rồi `taskkill /T /F` nó. Lúc đó mới xóa được worktree QA.
- **QA trong worktree thiếu `.env`:** thêm file đó vào `runs.copy` của `project.yaml`.
- **`pnpm` dưới Git Bash báo lỗi đường dẫn:** agent dùng `pnpm.cmd`.
- **`policy` đỏ ở mọi PR vì một lỗ hổng chưa có bản vá** (ở `shop`: GHSA-fc5q-39xc-vjpf của `picomatch`): thêm ngoại lệ có `reason` và `expires` vào `dependencies.exceptions` của `.ai-orchestrator/quality/gates.yaml`, sau khi bạn đồng ý. Gỡ ngoại lệ khi gói có bản vá. Lần chép kit ở `SHOP-74` đã xóa ngoại lệ đó. Từ C1 (kit PR #319), ngoại lệ của dự án nằm ở `dependencies.exceptions` của `.ai-orchestrator/project.yaml`, gồm `advisory`, `reason` và `expires`, và lần chép kit không đụng tới nó ([quality-gates.md](quality-gates.md), mục `policy`).
- **`gh-guard` từ chối lệnh `curl` có basic auth, kể cả khi mật khẩu đi qua stdin:** `qa` dùng script Playwright đọc mật khẩu từ biến môi trường.

## 8. Bảng tra lệnh

**Lệnh `/ao-*`**, gõ trong Claude Code ở thư mục dự án:

| Lệnh | Làm gì | Gõ khi nào | Thường dừng ở | Kế tiếp |
|---|---|---|---|---|
| `/ao-status [KEY]` | Việc đang chờ bạn, lệnh kế tiếp, chi phí, bản đang chạy ở ba môi trường | Bất cứ lúc nào | Không chạy agent | Lệnh nó gợi ý |
| `/ao-intake <ý tưởng>` | Phỏng vấn bạn, rồi tạo Epic, Task hay Bug | Có ý tưởng mới, hay thấy lỗi | Chờ bạn "ok" bản nháp | Bấm `Start spec` (Epic), rồi `/ao-design` khi Epic có thiết kế làm trong Claude; hoặc `/ao-build` (Task, Bug đã Ready) |
| `/ao-design <KEY>` | Phiên chính lấy thiết kế làm trong Claude mà mô tả item link tới vào `.ai/design-inbox/<KEY>/`, chụp từng khung; không agent | Epic ở Specifying có link artifact của Claude, trước `/ao-spec`; hay Task đưa Design System vào repo | Bảng màn hình và lỗi của hộp thiết kế | `/ao-spec <EPIC>`, hoặc `/ao-build <TASK>` |
| `/ao-spec <EPIC> [sửa \| seo \| no-seo [lý do]]` | `ba`, `ux`, `sa` viết SPEC và design, mở PR tài liệu, rồi `seo` viết mục SEO cho màn hình của app `seo: true`; từ `seo` hay `no-seo` bật hay tắt `seo` cho Epic | Epic ở Specifying | Gate ①, hoặc câu hỏi cho bạn | Bấm `Approve spec`, rồi `/ao-plan` |
| `/ao-plan <EPIC> [sửa]` | `sa` viết plan, `ba` tạo item | Epic ở Planning | Gate ② | Bấm `Approve plan`, rồi `/ao-plan` lần nữa |
| `/ao-request <KEY>` | Chạy các yêu cầu `Cần ba:`, `Cần ux:`, `Cần sa:`, `Cần security:`, `Cần seo:` còn mở | `/ao-status` báo có yêu cầu mở | Hết yêu cầu | Lệnh trước đó |
| `/ao-build <KEY> [be: … fe: …] [seo-ok <dấu>]` | Dev agent code, mở PR nháp. Item `ao-seo` ngoài Epic dừng trước, chờ bạn đọc comment của `seo` rồi gõ `seo-ok` | Item Ready, hoặc sau `QA fail` | PR nháp chờ bạn xem trước | `/ao-preview` hoặc `/ao-review` |
| `/ao-preview <KEY> [--stop]` | Bật app của PR trên máy bạn, từ làn của item khi bật `runs.worktrees` | PR nháp mở, CI xanh | App chạy, in URL | `/ao-fix` hoặc `/ao-review` |
| `/ao-fix <PR> [sửa]` | Dev agent sửa; `be:`/`fe:` chia việc; hỏi bạn yêu cầu có đổi AC không | Bạn muốn sửa, CI đỏ, review có lỗi | Đẩy xong phần sửa | `/ao-preview` lần nữa, hoặc `/ao-review` |
| `/ao-review <PR> [full]` | Chuyển PR nháp sang sẵn sàng; `reviewer`, `security` review theo tầng đường dẫn. Item bỏ review: không agent, chỉ đăng dấu vết | Bạn đã xem trước xong | Gate ③ | Approve PR |
| `/ao-review <KEY>` | Review sau merge các PR của Epic hay item đã bỏ review; Critical và High vào một Task sửa | `/ao-run`, `/ao-release` hay `/ao-ship` báo PR chờ review sau merge | Báo cáo trên Jira, dấu trên từng PR | Task sửa, nếu có: `/ao-status` in bước kế tiếp của nó |
| `/ao-qa <KEY> [fail: … \| retest]` | `qa` kiểm trên môi trường QA; với `fail:`, tái hiện lỗi bạn thấy; `retest` kiểm lại sau báo cáo NOT TESTED. Item mức Nhẹ không có lượt `qa`: phiên chính kiểm | Item Ready for QA | Báo cáo QA | Bấm `Accept`, hoặc `/ao-build` sau `QA fail` |
| `/ao-run <EPIC> \| <KEY>… [--budget <USD>]`, `/ao-run --stop` | Bộ điều phối gõ các lệnh trên thay bạn, nhiều lệnh cùng lúc trong `runs.lanes_max` (phần 9) | Muốn chạy cả Epic, hay vài item, mà không gõ từng lệnh | Mọi việc chờ bạn; kết thúc khi xong, hết ngân sách hay gõ `--stop` | Việc nó báo là chờ bạn |
| `/ao-release [<vX.Y.0> <sha>]` | In điểm cắt; có tham số thì cắt nhánh release. Nêu PR của bản còn chờ review sau merge | Có item Done chưa phát hành | Gate ④ | `/ao-ship` |
| `/ao-ship <vX.Y.Z>` | Regression, release note, PR release; dừng trước gate ⑤ khi còn PR chờ review sau merge | Nhánh release đã lên Staging | Gate ⑤ | Bấm `Release` Fix Version, `Complete` Epic |
| `/ao-rollback <môi trường> [<sha>]` | Chạy lại bản trước, hoặc một commit bạn chỉ | Bản mới lỗi | Deploy xong | `/ao-status` |

**Lệnh `ao-kit`**, gõ trong Git Bash: `node <kit>/scripts/ao-kit.mjs <lệnh> <thư mục dự án>`.

| Lệnh | Làm gì | Gõ khi nào |
|---|---|---|
| `init` | Dựng khung (thư mục trống) hoặc chỉ cài kit (repo có code); thêm `origin` nếu thiếu. Có `--package-manager pnpm` thì chỉ dựng phần gốc của dự án pnpm | Lần đầu của mỗi dự án |
| `add <app> --stack nextjs\|react\|spring-boot [--from <template> [--ref <nhánh hay tag>]] [--exclude <đường dẫn>] [--public --seo\|--no-seo]` | Thêm một app vào dự án pnpm, từ khung của stack hoặc từ template của bạn (`spring-boot` chỉ từ template); báo chỗ code app còn phải sửa | Sau `init --package-manager pnpm`, mỗi app một lần |
| `setup jira` | Space, board, bộ lọc, rồi `jira:check`; in từng chỗ còn lệch | Sau `init` |
| `setup github` | Nhánh mặc định, Dependabot, environment, secret, ruleset | Ngay sau khi `develop` lên GitHub |
| `doctor` | Kiểm máy, repo, GitHub, Jira, Claude Code; mỗi dòng kèm việc cần làm | Sau mỗi bước, và khi có gì lạ |
| `verify` | Ghi thử lên Jira, GitHub và VPS rồi dọn lại: token CI tạo, đọc, comment một Task, token thường của bạn Cancel nó; `ao-dev` tạo rồi xóa một nhánh; `ao-review` lấy token đăng review; Development của từng app public trả 200 khi có basic auth, 401 khi không. Ghi `.ai/setup/verify.md` | Khi `doctor` đã xanh |
| `check` | Kiểm `project.yaml`, đối chiếu với `deploy.yaml` và `package.json` | Sau khi sửa `project.yaml` |
| `render` | Sinh lại `settings.json` và agent | Sau khi sửa `project.yaml` |
| `sync --key <KEY>` | Chép bản kit mới vào dự án, trên nhánh riêng, một commit, không push | Khi kit có bản mới |

## 9. Việc thường ngày và khi gặp sự cố

### Chạy cả Epic bằng `/ao-run`

Từ C2, `/ao-run` gõ các lệnh `/ao-*` thay bạn. Ví dụ, sau gate ② của Epic:

```
/ao-run SHOP-81
```

- **Ý nghĩa:** bộ điều phối là code thường, không dùng model. Cứ 2 phút, nó đọc board, lấy lệnh kế tiếp của từng item trong Epic, rồi mở lệnh đó như bạn gõ: `/ao-spec`, `/ao-plan`, `/ao-request`, `/ao-build`, `/ao-review`, `/ao-fix`, `/ao-qa`. Nhiều lệnh chạy cùng lúc, tối đa `runs.lanes_max`. `/ao-fix` chỉ tự chạy khi báo cáo review có Critical hay High. Thay cho `<EPIC>`, bạn nêu được tới bốn item.
- **Bug của Epic:** Bug mà `qa` hay `ba` mở trong lúc làm Epic không phải item con của Epic, nhưng dòng `Related` của nó (template `bug.md`) ghi Epic hay một item của Epic. Bộ điều phối nhận Bug như vậy, hay Bug có link Relates tới Epic, khi Bug đã ra khỏi New, tức sau khi bạn triage nó. Bug còn ở New không giữ lượt chạy.
- **Kết quả mong đợi:** bước kiểm in vòng đầu: lệnh sẽ mở, việc chờ bạn, và ngân sách. Rồi bộ điều phối chạy nền hàng giờ. Claude báo bạn mỗi khi có việc của bạn: một gate, PR nháp chờ xem trước (`/ao-preview` hay `/ao-review`), `Accept`, câu hỏi, cờ Needs you. Bạn bấm xong thì nó thấy ở vòng sau và tự chạy tiếp.
- **Nó không bao giờ tự chạy** `/ao-preview`, `/ao-design`, `/ao-intake`, `/ao-release`, `/ao-ship`, `/ao-rollback`. Khi mọi item của Epic đã Done mà còn PR bỏ review, nó báo `/ao-review <EPIC>` là việc chờ bạn: lượt review sau merge tốn tiền, nên chỉ chạy khi bạn gõ.
- **Kết thúc** khi mọi item xong; khi không còn gì chạy được sau `runs.idle_hours` (mặc định 8 giờ); khi các lượt nó mở tốn tới `runs.budget_usd` (mặc định 30 USD), hay `--budget <USD>`; khi chạm giới hạn usage; hoặc khi bạn gõ `/ao-run --stop`. Lệnh đang chạy được chạy xong trước. Đừng tắt tiến trình của nó: trên Windows, các lệnh nó mở sẽ chạy tiếp mà không ai theo dõi.
- **Ở `shop`** (Epic `SHOP-81`, C2): `/ao-run SHOP-81` chạy ba lần sau gate ②. Lần đầu dừng ở PR nháp của `SHOP-82` chờ bạn, rồi tự kết thúc sau 8 giờ không có gì chạy được. Lần thứ hai, với ngân sách 120 USD, build `SHOP-83`, build lại `SHOP-82` cùng lúc với `SHOP-83`, build `SHOP-84` và chạy các lượt QA; nó tốn 60,51 USD ([tasks/c2/verification.md](../tasks/c2/verification.md)).
- Chi tiết, kể cả `runs.agents_per_role` cho hai agent cùng role: [docs/dev-workflow.md](dev-workflow.md), mục Các lệnh và mục Nhiều làn chạy cùng lúc.

### Theo dõi lệnh chạy nền: `ao-step watch`

Lệnh của kit chạy nền, nên bạn không thấy log của agent. Mọi skill chạy agent nền, kể cả `/ao-run`, tự bật watcher `ao-step watch`:
- Watcher là script, không gọi model, nên không tốn token khi mọi việc ổn.
- Nó chỉ báo khi có chuyện mới: một việc chờ bạn, lệnh kết thúc bằng STOP, agent không ghi log 20 phút, tiến trình chết mà khóa còn, item bị gắn cờ Needs you, hay `/ao-run` kết thúc. Claude báo bạn bằng tiếng Việt, rồi bật lại nó.
- Không còn lệnh nào của kit chạy trong 10 phút thì nó tự dừng.
- Muốn xem ngay những gì đang chạy, gõ trong Claude Code:

  ```
  ! node .ai-orchestrator/scripts/ao-step.mjs watch --once
  ```

### Cập nhật kit trong dự án

1. Trong thư mục kit: `git pull`, rồi `npm ci`.
2. Tạo một Task cho việc chép kit: `/ao-intake Task chép kit <bản mới> vào <dự án>`.
3. Chạy:

   ```
   node <kit>/scripts/ao-kit.mjs sync <thư mục dự án> --key <KEY của Task>
   ```

   Lệnh tạo nhánh `feature/<KEY>-kit-copy` từ `develop`, chép kit, sinh lại `settings.json` và agent, rồi commit một lần. Lệnh không push. Dự án có từ trước `project-scaffold` thì được viết thêm `project.yaml` từ các file cũ.
4. Push nhánh, mở PR, rồi `/ao-review <PR>`. PR chép kit sửa đường dẫn được bảo vệ (`.ai-orchestrator/`, `.claude/`, workflow), nên `merge-gate` không merge. Bạn đọc báo cáo, approve, rồi tự merge. Ở `ao-sample`, PR chép kit `c6fdfa8` (`SMP-22`) cần hai vòng review, hết 22,99 USD cả QA. Ở `shop`, ba lần chép kit trong Pilot 3 tốn 40,19 USD (4 vòng review), 45,18 USD (5 vòng) và 9,61 USD (1 vòng). Gom nhiều bản sửa kit vào một lần chép, để mỗi đợt chỉ trả một lượt review.

### Hết usage giữa chừng

- Lượt agent dừng với lý do giới hạn usage. `/ao-status` báo item đang dở.
- Chờ tới giờ hạn mức mở lại, rồi gõ **đúng lệnh cũ**. `ao-step` chạy tiếp đúng phiên của agent đó. Phần code dev agent chưa commit được cất vào stash có nhãn, rồi được áp lại trước khi chạy tiếp.
- Với `/ao-run`: nó không mở lệnh mới, chờ các lệnh đang chạy xong, rồi kết thúc với dòng `an agent hit the usage limit: run /ao-run again after it resets`. Khi hạn mức mở lại, gõ lại `/ao-run <EPIC>`.
- Ở `SMP-23`, chuyện này xảy ra ba lần. Không lần nào phải làm lại từ đầu.
- Ở Pilot 3 (`shop`), 21 lượt dừng vì giới hạn usage, và lượt nào cũng chạy tiếp được. Hai lỗi khi chạy tiếp đã được sửa trong kit:
  - lượt `build` bị cắt giữa chừng giờ chạy tiếp trong phiên cũ trước bước kiểm ledger (kit PR #301);
  - agent không còn bị dừng khoảng một phút sau `--resume` (kit PR #302).

### CI đỏ

- Mở log của job đỏ. [docs/quality-gates.md](quality-gates.md) giải thích từng job, lỗi thường gặp và cách sửa.
- PR của agent: gõ `/ao-fix <PR>`, dev agent sửa theo log CI.
- PR do bạn mở: sửa rồi push thêm commit.
- **Không merge PR khi CI còn đỏ.** Repo private trên gói Free không có ruleset, nên nút merge vẫn bấm được.

### Lỗi trên Production

- **Lỗi nặng (critical, high):** `/ao-intake` mở Bug. Bug đi trên nhánh `hotfix/<KEY>-<slug>` tách từ `main`, rồi QA trên Staging và Production. Bảng nhánh theo nơi thấy lỗi và mức độ nằm trong [docs/sdlc.md](sdlc.md).
- **Cần lùi ngay:**

  ```
  /ao-rollback production
  ```

  Deployer chạy lại bản trước, không build lại. Ở Pilot 2, `/ao-rollback development` chạy lại bản cũ và báo `success`. Lệnh sau đó, với một commit cụ thể, đưa bản mới trở lại. Chi tiết ở [docs/release-workflow.md](release-workflow.md).

### Khi một lệnh dừng

- Đọc dòng `STOP:` và dòng `Next:`: lệnh luôn nói lý do và việc kế tiếp. Báo cáo đầy đủ nằm ở `.ai/runs/<KEY>/last.md`.
- Agent cần bạn quyết thì gắn cờ "Needs you" lên item và dừng. `/ao-status` liệt kê những item đó.
- Hook từ chối một lệnh của agent thì agent trích nguyên văn lý do rồi dừng, không tìm đường khác.
- Lệnh báo `AO_DEV_APP_ID is not set` hay thiếu một biến `AO_*` khác: Claude Code không mở ở thư mục dự án. Các biến này nằm trong `env` của `.claude/settings.json`, và Claude Code chỉ nạp chúng khi mở đúng thư mục đó. Mở `claude` trong thư mục dự án, rồi gõ lại lệnh. Ở `shop`, bước kiểm của `/ao-rollback` chạy từ một phiên mở ở thư mục khác cần nạp các biến này. Từ project-scaffold phần 3, `ao-pr.mjs` tự đọc bốn biến của App từ `.claude/settings.json` của repo nó chạy, khi môi trường thiếu chúng.

### Đọc sâu hơn

| Tài liệu | Nội dung |
|---|---|
| [docs/dev-workflow.md](dev-workflow.md) | Vòng một item: các lệnh `/ao-*`, nhánh, PR, xem trước, sửa; mức quy trình; `/ao-run`, làn chạy song song, watcher |
| [docs/release-workflow.md](release-workflow.md) | Cắt release, phát hành, hotfix, rollback, deployer |
| [docs/quality-gates.md](quality-gates.md) | Hook git, bốn job CI, review theo tầng và theo item, review sau merge, `merge-gate`, `audit` |
| [docs/agents.md](agents.md) | Mười một agent, effort, skill, chi phí đo được; `design.md`, Claude Design, mã màn hình |
| [docs/vps-setup.md](vps-setup.md) | Dựng VPS, deployer, thêm dự án |
| [docs/jira-setup.md](jira-setup.md) | Site, service account, workflow, board |
