# Hộp thư finding của kit

> Ghi chép thô về lỗi hay chỗ cần cải tiến của kit, thấy khi làm ở repo dự án. Main session của dự án ghi vào đây và **không commit**: khi file đổi, `git status` của repo kit hiện nó như một lời nhắc.
>
> Phiên làm việc ở repo kit commit file này qua một PR docs khi bắt đầu xử lý inbox và khi xong mỗi đợt sửa, để GitHub giữ một bản. Repo kit là public: không ghi secret, token, mật khẩu hay địa chỉ IP vào đây.
>
> Khi quay về kit: sửa thẳng từng mục, hoặc gom vài mục thành một đợt trong `todo.md`. Sửa xong thì chép kit sang dự án và verify ở đó.
>
> Trạng thái của một mục: `mở` → `đã sửa ở kit <commit>, chờ chép vào <dự án>` → xóa mục sau khi verify ở dự án. Với lỗi khó tái hiện, verify là test của kit pass và chạy một đợt không gặp lại. File trống thì xóa file.
>
> Mỗi mục ghi: ngày, dự án và item hay PR, bản kit dự án đang chạy, triệu chứng, bằng chứng, hướng sửa nếu đã thấy, trạng thái.

## 1. Task đổi giao diện hay API công khai chỉ bị bắt ở reviewer, và kit tự mâu thuẫn ở Task design system

- **Ngày, dự án:** 2026-12-09, `private-car-v1`, review sau merge của Epic PCAR-8 (báo cáo `.ai/reviews/PCAR-8-reviewer-eff88ed.md` của dự án).
- **Bản kit:** `b56f105`.
- **Triệu chứng:** 7 Task đổi giao diện hay API công khai (PCAR-9, 10, 12, 13, 14, 28, 29) đi hết tới Done. Luật chỉ lộ ra ở review sau merge của cả Epic, khi không còn đổi loại được nữa. Dự án đặt `review.default: off`, nên reviewer không chạy trên từng PR. Lần này không mất gì vì các Task đó có AC và E2E, nhưng Epic khác có thể không.
- **Bằng chứng:**
  - Chỉ reviewer kiểm luật này, ở PR: `agents/prompts/reviewer.md:19` (High "Story in disguise", không có ngoại lệ).
  - Người viết Task List không được dặn: `agents/prompts/sa.md` và `templates/plan.md` không nhắc câu phân loại ở `docs/sdlc.md:66`.
  - Kit tự mâu thuẫn: `agents/prompts/sa.md:26` và `templates/plan.md:31` bắt buộc có Task fe-dev "Design system của <app>", là Task đổi giao diện (font, token). Ngoại lệ "phần nền dùng chung" ở `docs/sdlc.md:73` không có trong prompt của reviewer, nên reviewer làm đúng từng chữ sẽ báo High cho Task mà chính kit bắt tạo.
- **Hướng sửa:**
  - Prompt của sa và template plan: phân loại từng item theo câu hỏi ở `docs/sdlc.md:66`. Task nào đụng giao diện hay API công khai thì thành Story, hoặc ghi lý do ngay trên dòng của Task, ví dụ `· task: nền dùng chung cho USR-*`.
  - Prompt của reviewer: thêm ngoại lệ, Task có lý do ghi trong plan đã duyệt thì không là finding.
  - Chỉ sửa 2 prompt và 1 template, không cần script mới.
- **Tạm thời ở dự án:** main session đọc Task List và nêu các Task như vậy trước khi người dùng duyệt plan ở cổng ②.
- **Trạng thái:** đã sửa ở kit `8ad6eb3` (PR #375: prompt sa và template plan xếp mỗi item thành Story hay Task theo câu hỏi của `docs/sdlc.md`; Task đổi giao diện hay API công khai ghi `· task: <lý do>` trên dòng; reviewer không báo Task có lý do đó), chờ chép vào private-car-v1.

## 2. `ao-step preview <KEY> --stop` bị chính khóa của preview từ chối

- **Ngày, dự án:** thấy trước 2026-12-06 (ghi trong handoff ngày đó), `private-car-v1`, Epic PCAR-8.
- **Bản kit:** `b56f105`.
- **Triệu chứng:** lệnh dừng preview bị từ chối vì khóa do chính lệnh preview đang giữ.
- **Bằng chứng:** chỉ có ghi chú trong handoff của main session, chưa giữ log. Cần tái hiện: bật preview của một item, rồi `preview <KEY> --stop` khi lệnh preview còn chạy.
- **Hướng sửa:** chưa rõ. `--stop` có thể cần bỏ qua khóa của chính preview đó.
- **Trạng thái:** mở.

## 3. Preview và làn dùng chung hay dùng lại database giữa các nhánh, làm Flyway xung đột

- **Ngày, dự án:** thấy trước 2026-12-06 (ghi trong handoff ngày đó), `private-car-v1`, Epic PCAR-8.
- **Bản kit:** `b56f105`.
- **Triệu chứng:** một làn hay preview nhận database mà nhánh khác đã chạy migration, nên Flyway báo xung đột. Máy có 3 container Postgres theo slot (`private-car-v1-postgres`, `-s1`, `-s2`) được dùng lại qua nhiều nhánh.
- **Bằng chứng:** chỉ có ghi chú trong handoff của main session, chưa giữ log.
- **Hướng sửa:** database riêng theo làn, hoặc dọn database khi một slot nhận nhánh khác.
- **Trạng thái:** mở.

## 4. jira-sync chạy hai lần cùng lúc và giẫm lên nhau

- **Ngày, dự án:** thấy trước 2026-12-06 (ghi trong handoff ngày đó), `private-car-v1`, Epic PCAR-8.
- **Bản kit:** `b56f105`.
- **Triệu chứng:** hai lượt jira-sync cùng xử lý một item một lúc.
- **Bằng chứng:** ghi chú trong handoff của main session. `kit/.github/workflows/jira-sync.yml` không có khóa `concurrency`.
- **Hướng sửa:** thêm `concurrency` cho jira-sync, theo item hay theo PR, hoặc một khóa trong script.
- **Trạng thái:** mở.

## 5. Main session không gửi được yêu cầu "Cần <role>:" thay người dùng

- **Ngày, dự án:** thấy trước 2026-12-06 (ghi trong handoff ngày đó), `private-car-v1`, Epic PCAR-8.
- **Bản kit:** `b56f105`.
- **Triệu chứng:** MCP Jira của main session là tài khoản của các agent, nên comment "Cần <role>:" do main session viết không được tính là yêu cầu của người dùng. Người dùng phải tự gõ comment trên Jira.
- **Hướng sửa:** một đường `--note <file>` cho `/ao-request` (hay `ao-step request`), để người dùng nêu yêu cầu trong chat và main session gửi đi mà không cần người dùng mở Jira.
- **Trạng thái:** mở.

## 6. Dispatcher chạy `/ao-review` trên PR nháp ngay sau build khi review tắt, làm dừng preview của làn

- **Ngày, dự án:** 2026-12-06, `private-car-v1`, Epic PCAR-8.
- **Bản kit:** `b56f105`.
- **Triệu chứng:** với `review.default: off`, ngay sau build dispatcher vẫn chạy `/ao-review` trên PR nháp, và lệnh đó dừng preview đang chạy từ làn. Phải bật lại bằng `ao-step preview <KEY> --go`.
- **Hướng sửa:** khi item bỏ review, dispatcher không chạy review trên PR nháp; hoặc bước review không dừng preview của làn.
- **Trạng thái:** mở.

## 7. merge-gate chỉ kiểm QA lúc merge, nên QA của item khác có thể chạy đúng lúc Development đang deploy

- **Ngày, dự án:** 2026-12-07, `private-car-v1`, PCAR-21 và PCAR-22.
- **Bản kit:** `b56f105`.
- **Triệu chứng:** PR #34 (PCAR-22) merge lúc 01:20. QA PCAR-21 bắt đầu lúc 01:23 trên Development. Deploy của commit `2d17f27` bắt đầu lúc 01:25, khi CI xong, giữa lúc QA đang chạy.
- **Hướng sửa:** QA không bắt đầu khi `develop` có commit chưa deploy hay đang deploy; hoặc merge-gate chờ khi một QA trên Development đang chạy.
- **Trạng thái:** đã sửa ở kit `b55127f` (PR #371: QA trên Development chờ khi head của `develop` chưa deploy hay đang deploy, `waits: 'deploy'`), chờ chép vào private-car-v1.

## 8. Agent QA in mật khẩu basic auth của Development ra log

- **Ngày, dự án:** 2026-12-06, `private-car-v1`, PCAR-16.
- **Bản kit:** `b56f105`.
- **Triệu chứng:** agent QA gọi `curl` với basic auth của Development và in thông tin đăng nhập ra output. Main session đã che trong `.ai/runs/PCAR-16/4-qa.jsonl` và log session của agent; người dùng được khuyên đổi mật khẩu.
- **Lặp lại 2026-12-13, kit `c528d70`, QA lại PCAR-56 (run 8):** qa dùng `curl -L -w %{url_effective}` với URL có kèm user và mật khẩu, nên curl in lại cả URL đó. qa tự báo lỗi này trong câu trả lời. Main session đã che 2 chỗ trong `.ai/runs/PCAR-56/8-qa.jsonl` và 2 chỗ trong log session `270324a7-….jsonl` của agent. Hook gh-guard chặn mật khẩu trên dòng lệnh, nhưng không chặn kiểu in lại này trong output.
- **Hướng sửa:** prompt của qa cấm in thông tin đăng nhập; hook hoặc script ghi log của `ao-step` che dạng `https://user:pass@host` trước khi ghi.
- **Trạng thái:** đã sửa ở kit `45a252e` (PR #370: ao-step che secret trong log của run, prompt qa cấm `-w %{url_effective}`/`%{redirect_url}`), chờ chép vào private-car-v1.

## 9. Gỡ worktree của lượt QA hay làn nhưng để lại container và volume Docker của lượt đó

- **Ngày, dự án:** 2026-12-11, thấy khi dọn đĩa máy. Gặp ở `private-car-v1` (QA PCAR-30, PCAR-42, PCAR-43), `private-car-v1-1` (QA PCV11-3) và `shop` (QA SHOP-96, SHOP-100).
- **Bản kit:** `b56f105`. Ở cả 3 dự án, các file liên quan (`scripts/ao-step.mjs`, `scripts/mvnw.mjs`, `lib/workflow/ports.mjs`, `lib/workflow/steps.mjs`, `lib/workflow/runner.mjs`, `lib/quality/maven.mjs`) giống hệt bản ở kit `b56f105` (so bằng `git hash-object`).
- **Triệu chứng:** lượt QA xong thì `%TEMP%\ao-reviews\<dự án>-<KEY>-qa` bị gỡ. Các container Docker Compose mà lượt đó dựng (tên theo slot, đuôi `-s<k>`) vẫn còn, kèm volume `<tên>-s<k>-data`.
  - `docker ps -a` ngày 2026-12-11 có 6 container như vậy, ở trạng thái Exited. Label `com.docker.compose.project.working_dir` của chúng trỏ tới worktree không còn tồn tại:
    - `learn-postgres-s1` → `shop-SHOP-100-qa`
    - `learn-postgres-s2` → `shop-SHOP-96-qa`
    - `private-car-v1-1-postgres-s1` → `private-car-v1-1-PCV11-3-qa`
    - `private-car-v1-postgres-s1` → `private-car-v1-PCAR-43-qa`
    - `private-car-v1-postgres-s2` → `private-car-v1-PCAR-42-qa`
    - `private-car-v1-postgres-s4` → `private-car-v1-PCAR-30-qa`
  - Mỗi volume nặng 49–68 MB. Container còn giữ volume nên `docker volume prune` và mục reclaimable của `docker system df` đều không tính chúng.
  - Dung lượng nằm trong `ext4.vhdx` của Docker. File này không tự co lại, và ổ C: của máy đã đầy 94%.
  - Chưa rõ container có chạy tiếp sau khi QA xong cho tới lúc tắt Docker hay không.
  - **Thêm 2026-12-12, kit `c528d70`:** có, container vẫn chạy. QA của PCAR-51 (`private-car-v1`) xong, và worktree `private-car-v1-PCAR-51-qa` đã bị gỡ. Nhưng `private-car-v1-postgres-s1` vẫn ở trạng thái `Up (healthy)`, với volume `private-car-v1-postgres-s1-data`. Main session đã gỡ cả hai bằng tay.
- **Bằng chứng:**
  - Script `dev` chạy `docker compose up --detach --wait <service>` với env của làn: `scripts/mvnw.mjs:33-48`, lời gọi ở `:44`, đối số lấy từ `lib/quality/maven.mjs:129-141`.
  - `laneEnv` thêm `-s<k+1>` vào mỗi tên trong `runs.lane_env.names`: `lib/workflow/ports.mjs:23-34`, dòng `:32`. Nhờ vậy mỗi slot có container và volume riêng, ví dụ `POSTGRES_CONTAINER_NAME` ở `apps/api/docker-compose.yml:6` và `:115` của `private-car-v1`.
  - `removeWorktree` dừng tiến trình chạy từ worktree, chạy `git worktree remove --force` và `git worktree prune`, nhưng không dừng hay gỡ container Compose: `scripts/ao-step.mjs:1197-1215`.
  - Trong `lib/` và `scripts/` không có lệnh `compose down`, `docker rm` hay `volume rm` nào (grep).
- **Liên quan mục 3:** tên đặt theo slot chứ không theo item. Vì vậy volume còn sót được lượt sau cùng slot dùng lại, kể cả khi lượt đó chạy nhánh khác. Đây có thể chính là nguồn của lỗi Flyway xung đột ở mục 3.
- **Hướng sửa:**
  - Trong `removeWorktree` (hay ở bước xong lượt), trước khi xóa thư mục, chạy `docker compose down` trong `apps/<app>` của worktree với cùng env làn. Thêm `--volumes` nếu database của làn không cần giữ qua các lượt.
  - Nếu muốn giữ volume theo slot để chạy nhanh, thì phải dọn database khi slot nhận một nhánh khác (mục 3).
  - Thêm vào `doctor`, hoặc một lệnh dọn, việc liệt kê container `-s<k>` có `working_dir` không còn tồn tại.
- **Trạng thái:** mở.

## 10. KHẨN: Jira MCP đổi schema, jira-guard chặn mọi transition của agent, và block-atlassian không còn thấy nhãn

- **Ngày, dự án:** 2026-12-11, `private-car-v1`, PCAR-50 (build của fe-dev, comment 10978 trên Jira; báo cáo `.ai/runs/PCAR-50/last.md` của dự án).
- **Bản kit:** `b56f105`.
- **Triệu chứng:**
  - fe-dev không Start được PCAR-50. Hook trả `jira-guard: transition undefined is not available on PCAR-50` ở cả 2 lần thử, theo tên và theo id. Ngày 2026-12-08, transition của PCAR-43 vẫn chạy, nên server đổi trong khoảng 2026-12-08 tới 2026-12-11.
  - Mọi transition mà agent làm đều bị chặn, ở mọi dự án: Start, Start và Complete của Sub-task, các bước của qa, hand-over của devops. Các transition do jira-sync (REST) hay người dùng bấm thì không bị ảnh hưởng.
- **Bằng chứng:**
  - `transitionJiraIssue` của server atlassian giờ nhận `transition: {id | name}` hoặc `targetStatus: {id | name}`, với `additionalProperties: false`. Agent không gửi được `transitionId` hay `transitionName` nữa.
  - `lib/tracker/guard.mjs:20` vẫn đọc `tool_input.transitionId` và `transitionName`, nên tên là `undefined` và `:36` từ chối.
  - `editJiraIssue` (và `createJiraIssue`) giờ đặt field bằng danh sách `fields: [{id | name | key, value}]`, không còn object `fields.labels` hay khối `update.labels`. `namesLabel`, `updatesLabel`, `namesLabelOf`, `updatesLabelOf` (`lib/tracker/guard.mjs:255` tới `:282`) chỉ tìm khóa tên `labels` và `update`. Vì vậy agent đặt nhãn qua `fields: [{"id": "labels", "value": [...]}]` thì các chốt ở `:157`, `:169`, `:182` không thấy. **Lỗ hổng:** agent có thể tự đổi nhãn level, review hay `ao-env-auth`. Nhãn top-level `labels` của `createJiraIssue` vẫn bị bắt.
- **Hướng sửa:**
  - jira-guard: đọc `transition.name` hoặc `transition.id`; với `targetStatus.name` hay `targetStatus.id`, tra transition của item dẫn tới status đó. Giữ cách đọc cũ cho server cũ.
  - Chốt nhãn: coi một mục của danh sách `fields` có `id`, `key` là `labels` hay `name` là `Labels` như một field nhãn.
  - Thêm test cho cả hai dạng input, cũ và mới.
  - Sau khi sửa: chép kit vào các dự án đang chạy (`private-car-v1`, `shop`…).
- **Trạng thái:** đã sửa ở kit `c528d70` (PR #366, 2026-12-11). Đã chép vào `private-car-v1` ở PR #53 (merge `0957d7b`), và đã verify ngày 2026-12-12: QA của PCAR-51 qua cả 3 dòng Verification (comment 10982 trên Jira). Mục này còn giữ để nhắc chép kit vào các dự án khác (`private-car-v1-1`, `shop`, `du-an-1`). Xóa mục khi các dự án đó đã chép.

## 11. Deployer coi head là CI hỏng mãi khi CI chạy lại bằng `workflow_dispatch` đã qua

- **Ngày, dự án:** 2026-12-12, `private-car-v1`, PCAR-51 (PR #53, merge commit `0957d7b` trên `develop`).
- **Bản kit:** `c528d70`. Dự án vừa chép kit bản này ở PR #53.
- **Triệu chứng:**
  - CI của push lên `develop` hỏng ở job `project / perf (smoothness)`. Một lần mở trang trên desktop treo quá 30 giây. Lỗi chập chờn: code web giống hệt bản đã qua CI.
  - Deployer từ chối Development: "CI failed on 0957d7b … keeps what it runs until CI of 0957d7b or of a later head passes". jira-sync gắn cờ Needs you cho PCAR-51.
  - Chạy lại CI tay bằng `gh workflow run CI --ref develop` (workflow `ci.yml` cho phép chạy tay trên `develop`). Lần này mọi job đều qua, nhưng deployer vẫn không triển khai.
- **Bằng chứng:**
  - `GET /commits/<sha>/check-runs` của `0957d7b` trả về cả hai check `project / perf (smoothness)`: `failure` lúc 17:21:34Z (run 48828057701, lần chạy lại thứ 2 của bộ check của push) và `success` lúc 17:26:33Z (run 48836018826, `workflow_dispatch`). Hai run nằm ở hai check suite khác nhau, nên `filter=latest` của GitHub không gộp chúng.
  - `lib/tracker/facts.mjs:321`, `readChecks`: `failed: runs.some((r) => FAILED.includes(r.conclusion))`. Một check hỏng ở bất kỳ suite nào cũng làm head bị coi là hỏng, dù có một check cùng tên mới hơn đã qua. `green` (dòng 317–320) cũng đòi mọi check run đều qua.
  - `lib/release/deployer.mjs:56–58` ghi "A run again of CI on the same commit may pass". Điều đó chỉ đúng khi chạy lại trong cùng check suite (`gh run rerun --failed`), không đúng với chạy tay mà chính `ci.yml` gợi ý.
- **Hướng sửa:** trong `readChecks`, mỗi tên check chỉ giữ check run mới nhất theo `completed_at` (hay `started_at`), rồi mới tính `green` và `failed`. Thêm test: hai check cùng tên ở hai suite, cái cũ hỏng và cái mới qua, thì head là xanh. Xem thêm guard khác có dùng `readChecks` (merge-gate, ao-step) để chúng cũng đổi theo.
- **Trạng thái:** mở.

## 12. Chốt "không gọi Atlassian từ Bash" từ chối cả lệnh chỉ có chữ atlassian trong tên file, tên hàm hay commit message

- **Ngày, dự án:** 2026-12-11 và 2026-12-12, `private-car-v1` (QA PCAR-51) và repo kit (commit của PR #366).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** hook trả "jira: do not call Atlassian from Bash; use the tools of the atlassian MCP server" cho các lệnh không gọi mạng:
  - QA PCAR-51 không chạy được dòng Verification V2 như Task ghi ("gửi vào `.claude/hooks/block-atlassian.mjs` một lời gọi…"). Mọi lệnh Bash có đường dẫn file hook đó đều bị từ chối. Agent qa phải kiểm V2 bằng lời gọi MCP thật, tới một key không có (`PCAR-99999`).
  - Main session không chạy được một `grep` đọc file có tên hàm `reachesAtlassian`.
  - Ngày 2026-12-11, main session không commit được ở repo kit vì commit message có chữ "atlassian". Phải đổi chữ thành "Jira MCP".
- **Bằng chứng:** `reachesAtlassian` trong `checkToolCall`, `lib/tracker/guard.mjs:173` (agent qa báo, comment 10982 trên PCAR-51). Chốt khớp chữ ở bất kỳ đâu trong lệnh, không phân biệt lời gọi mạng (curl, wget, `gh api` tới host Atlassian) với chữ trong đường dẫn, tên hay chuỗi.
- **Hướng sửa:** chỉ từ chối khi lệnh gửi request tới host Atlassian, như URL `*.atlassian.net` hay `api.atlassian.com`, hoặc gọi một CLI của Atlassian. Không từ chối chữ trong đường dẫn file, trong `-m` của git commit, hay trong mẫu của grep. Thêm test cho cả ba trường hợp này.
- **Trạng thái:** mở.

## 13. `run.mjs` với pnpm chèn `--` trước tham số, nên Playwright bỏ qua bộ lọc và chạy cả bộ E2E

- **Ngày, dự án:** 2026-12-12, `private-car-v1`, build PCAR-50 (PR #54). fe-dev báo trong câu trả lời, ở `.ai/runs/PCAR-50/last.md` của dự án.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** `node .ai-orchestrator/scripts/run.mjs . test:e2e -- --project=admin <file>` chạy cả 260 test, gồm cả test `[web]`, mất 7 phút. Lệnh này lẽ ra chỉ chạy một file của project `admin`.
- **Bằng chứng:**
  - `lib/quality/run-command.mjs:17-18`: với pnpm, `runPlan` dựng `pnpm run <script> -- <extra>`. Từ pnpm 7, `pnpm run` chuyển nguyên `--` cho script. Script `test:e2e` của dự án là `playwright test` (`package.json:16`), nên Playwright nhận `-- --project=admin <file>`, và các tham số sau `--` không còn là option.
  - fe-dev thấy "Running 260 tests" trong `.ai/tmp/run-root-test-e2e.log`. Main session chưa tự chạy lại để xác nhận.
- **Hướng sửa:** với pnpm, truyền `extra` ngay sau tên script, không chèn `--`. npm vẫn cần `--`. Thêm test cho `runPlan` với pnpm và với npm. Kiểm thêm một lần chạy thật: một file E2E, một project.
- **Trạng thái:** đã sửa ở kit `355f1eb` (PR #367: với pnpm, `run.mjs` không chèn `--`), chờ chép vào private-car-v1.

## 14. `ao-step watch` báo nhầm "ba im lặng" khi bước spec đã sang ux, vì lock của spec giữ role của agent đầu

- **Ngày, dự án:** 2026-12-12, `private-car-v1`, bước spec của Epic PCAR-52 (lượt có `--answers`).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** lúc 08:28, `ao-step watch` báo và kết thúc: "/ao-spec PCAR-52 (ba): its ba agent has written no log for 20 min; its last call, Bash, started 21 min ago. It may be stuck…". Thật ra ba đã xong lúc 08:07 (lượt 2, 2,42 USD), còn ux (lượt 3) vẫn ghi `3-ux.jsonl` đúng lúc đó. Người dùng nhận một báo động sai, và watch dừng theo dõi giữa chừng.
- **Bằng chứng:**
  - Lock `.ai/runs/active/_project.json` của dự án ghi `"command":"spec","role":"ba","agent":true` suốt cả bước, cả khi ux chạy.
  - Chỉ build và fix cập nhật role trên lock: `claimsRole` = `DEV_COMMANDS` (`lib/workflow/locks.mjs:11-13`), và `claim` của `ao-step.mjs:501-502` bỏ qua mọi lệnh khác.
  - `look` lấy role từ lock (`lib/workflow/watch.mjs:121`) rồi đọc log của đúng role đó (`watch.mjs:123`), nên chỉ thấy `2-ba.jsonl` đã đứng yên.
  - Lệnh nhiều agent khác (spec với ux, sa, seo; có thể cả plan) bị cùng lỗi.
- **Lặp lại 2026-12-14, `ao-step review 63 --full --go` (PCAR-57):** lúc 21:02 watch báo và kết thúc: "/ao-review (a key that cannot be read): its agent agent has written no log for 20 min. It may be stuck, or in a long test run". Thật ra reviewer đã xong lúc 20:53 (3,37 USD), còn security vẫn ghi `5-security.jsonl` đúng 21:02:54. Ở lệnh review chạy hai agent cùng lúc, lock thứ hai có key `PCAR-57+security` (`ao-step.mjs:583`) và lock đầu không mang role, nên watch không đọc được key ("a key that cannot be read") và in role rỗng ("its agent agent"). Hướng sửa trên cần thêm: watch hiểu key `<KEY>+<role>` của lock thứ hai, và với lock không có role thì lấy log mới nhất của item.
- **Lặp lại 2026-12-15, `ao-step review 63 --go` (PCAR-57, vòng 2):** lúc 12:19 watch báo cùng câu "(a key that cannot be read): its agent agent has written no log for 21 min" rồi kết thúc. reviewer xong lúc 12:09 (3,42 USD), còn security ghi `9-security.jsonl` lúc 12:19:42. Mỗi lệnh review hai agent đều gặp, nên người dùng phải tự kiểm log mỗi lần.
- **Hướng sửa:** mỗi khi `runGo` bắt đầu một agent, ghi role của agent đó lên lock (không chờ như `claimRole`, chỉ đổi trường `role`), hoặc để `logAt` lấy log mới nhất của item bất kể role khi lệnh không phải build hay fix. Thêm test cho `look`: lock của spec ghi `ba`, log ba cũ 20 phút, log ux mới 1 phút thì không báo gì.
- **Trạng thái:** mở.

## 15. Docs PR của Epic có màn hình mới không còn là docs PR, vì `docs/design-system/screens.md` nằm ngoài đường dẫn docs

- **Ngày, dự án:** 2026-12-12, `private-car-v1`, bước spec của Epic PCAR-52, docs PR #55. ba báo trong câu trả lời (`.ai/runs/PCAR-52/last.md` của dự án).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** PR #55 sửa `docs/specs/PCAR-52/spec.md`, `docs/specs/PCAR-52/design.md` và `docs/design-system/screens.md` (ux thêm 7 mã màn hình). Vì file thứ ba, `docsPullRequest` trả null, nên sau cổng ② merge-gate sẽ coi #55 là PR thường và đòi báo cáo review cùng approval. Chưa xảy ra (PCAR-52 mới ở cổng ①), nhưng sẽ xảy ra với mọi Epic có màn hình mới.
- **Bằng chứng:**
  - ux phải ghi mã màn hình mới vào `docs/design-system/screens.md`: check D11 của `design.mjs` đọc mã từ đó (`lib/workflow/screen-codes.mjs:18`, theo ba), và `.claude/rules/ai-orchestrator.md` mục Reference codes.
  - `quality/gates.yaml:241`: `docs_pull_requests.paths: ["docs/specs/<EPIC>/**", "docs/adr/**"]`.
  - `lib/quality/docs-pr.mjs:20-27`: PR chỉ là docs PR khi mọi file nằm trong các đường dẫn đó.
- **Thêm 2026-12-13, đã xảy ra:** sau cổng ② của PCAR-52, `ao-step plan PCAR-52 --go` gọi jira-sync rồi chờ merge-gate merge #55. merge-gate ghi "Waiting #55: the trace of the review PCAR-52 skips on head 6d37c8f, which ao-step review posts; approval on head 6d37c8f", và lệnh plan cứ chờ mà không báo gì. Main session phải chạy `ao-step review 55 --go` (một lượt reviewer trên PR chỉ có tài liệu) và xin người dùng approve #55.
- **Thêm 2026-12-13, khóa chéo:** `ao-step review 55 --go` bị từ chối "ao-step is running plan PCAR-52 (process 21004), which runs alone", trong khi lệnh plan đó chờ merge-gate merge #55, mà merge-gate chờ review của #55. Lệnh plan không có hạn chờ và không báo gì; main session phải dừng nó (lock còn lại, nhưng ao-step thấy process chết nên cho chạy tiếp). Hướng sửa thêm: sau khi gọi jira-sync, lệnh plan kiểm ngay docs PR có là docs PR theo `docsPullRequest` không; nếu không, STOP và nói cần review cùng approval, thay vì chờ.
- **Lặp lại 2026-12-19, PCAR-104:** docs PR #95 (bước spec của Epic PCAR-104) lại có `docs/design-system/screens.md` (ux thêm 6 mã TRIP), ba báo trong câu trả lời (`.ai/runs/PCAR-104/last.md` của dự án, run 7). Main session sẽ phải chạy `ao-step review 95` và xin approve sau cổng ②, như #55. Mọi Epic có màn hình mới đều gặp.
- **Hướng sửa:** thêm `docs/design-system/screens.md` vào `docs_pull_requests.paths` (rule Q5 vẫn giữ vì file nằm trong `docs/`, ngoài đường dẫn được bảo vệ). Thêm test cho `docsPullRequest` với PR có file này. Xem lại audit, vốn dùng cùng điều kiện cho commit merge.
- **Trạng thái:** mở.

## 16. Deployer không có chỗ lưu file tải lên bền qua các lần deploy: container app không có volume, sao lưu chỉ có database

- **Ngày, dự án:** 2026-12-12, `private-car-v1`, bước spec của Epic PCAR-52 (ảnh của tuyến và địa điểm tải lên từ admin). sa báo trong câu trả lời.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** Epic cần lưu ảnh tải lên (tối đa 10 MB mỗi ảnh). Mỗi lần deploy, deployer chạy container mới của app, không mount volume nào, nên file ghi vào filesystem của container mất ở lần deploy sau. Sao lưu của kit chỉ có database. sa phải chọn giữa lưu ảnh trong Postgres (bytea, làm database và bản sao lưu nặng lên, ước lượng 50 MB cho MVP, khoảng 0,5 GB tính cả các bản sao lưu) hoặc một dịch vụ ngoài VPS (chi phí và tài khoản mới).
- **Bằng chứng:** `runArgs` trong `lib/release/docker.mjs:60-72` không có `--volume` hay `--mount`; chỉ database có volume (`lib/release/database.mjs:35`). `lib/release/backup.mjs` chỉ sao lưu database.
- **Hướng sửa (cải tiến, không phải lỗi):** cho `deploy.yaml` khai báo một volume dữ liệu theo app (như `data: /app/uploads`), deployer tạo volume có tên theo dự án, môi trường và app rồi mount vào mọi bản của app, và backup sao lưu cả volume đó. Thêm test cho `runArgs` có volume, và kiểm quyền ghi của user không phải root trong container.
- **Trạng thái:** mở.

## 17. Bộ đếm câu hỏi mở tính cả các dòng trỏ tới câu đã trả lời khi một agent sau thêm câu mới

- **Ngày, dự án:** 2026-12-12, `private-car-v1`, bước spec của Epic PCAR-52.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** ao-step báo "seo left 12 open questions", nhưng chỉ có 4 câu mới (Q15 đến Q18). 8 câu còn lại là các dòng ba để lại sau khi người dùng trả lời Q1–Q14, như "- Q2 (danh mục Địa điểm): story Địa điểm trong admin…", chỉ chỗ ghi quyết định. Main session phải lọc tay trước khi hỏi người dùng.
- **Bằng chứng:** `openQuestions` trong `lib/workflow/runs.mjs:88-108`. Dòng đầu của mục là "Không còn câu hỏi mở của ba, ux và sa. …": `NONE` (dòng 81) chỉ khớp khi theo sau là hết dòng hay dấu câu, nên " của" làm nó không khớp. Sau đó mọi dòng bắt đầu bằng `Q\d+` đều thành câu hỏi, kể cả dòng trỏ tới câu đã trả lời. Trước khi seo viết, ba đã để mục ở trạng thái kit đếm được 0.
- **Hướng sửa:** prompt của câu trả lời (`lib/workflow/prompts.mjs:198-201`) dặn agent chuyển ghi chú về câu đã trả lời ra khỏi Open Questions, hoặc không bắt đầu chúng bằng `Q<n>`. Hoặc `openQuestions` bỏ qua dòng `Q<n>` không có dấu `?` khi mục còn dòng `Q<n>` có `?`. Thêm test với một mục có cả ghi chú cũ và câu mới.
- **Trạng thái:** mở.

## 18. `dep-check` không kiểm image Docker dùng trong test, và coi "The BSD License" là license lạ

- **Ngày, dự án:** 2026-12-12, `private-car-v1`, plan của Epic PCAR-52 (cổng ②). sa báo điểm đầu; main session thấy điểm sau khi chạy `dep-check --dry-run`.
- **Bản kit:** `c528d70`.
- **Triệu chứng:**
  - Plan dùng image `adobe/s3mock:5.2.3` trong integration test của api (qua Testcontainers). `dep-check` và parser New Libraries chỉ nhận npm và Maven, nên sa phải ghi image này thành đoạn văn ngoài danh sách, và không có bước nào kiểm nó (tuổi, nguồn, license).
  - `dep-check maven com.twelvemonkeys.imageio:imageio-jpeg@3.15.3` (và `imageio-webp`) báo SUSPICIOUS: "license The BSD License is not on dependencies.licenses". POM cha `twelvemonkeys-3.15.3.pom` ghi `<name>The BSD License</name>` với URL tới repo GitHub, mà GitHub cho SPDX `BSD-3-Clause` (đã có trong danh sách cho phép).
- **Thêm 2026-12-12, security xác nhận:** agent security (yêu cầu "Cần security:" trên PCAR-52, 0,75 USD) đọc LICENSE.txt ở tag `twelvemonkeys-3.15.3`: "BSD 3-Clause License", và đề xuất duyệt. Một lần chạy security chỉ để xác nhận một tên license là chi phí có thể tránh.
- **Lặp lại 2026-12-15, QA của PCAR-57 (run 14):** dòng Verification "`dep-check` của `imageio-jpeg` 3.15.3 đạt" vẫn ra SUSPICIOUS vì cùng tên license. qa tự xét là PASS (security đã duyệt bản này) và ghi rõ "hiểu theo nghĩa đen thì FAIL": mỗi lần QA một item dùng thư viện này sẽ phải giải thích lại.
- **Bằng chứng:** bảng `SPDX` trong `lib/quality/dep-check.mjs:38-46` chỉ khớp `bsd.*3|new bsd|revised bsd` và `bsd.*2|simplified bsd`; "The BSD License" không có số nên giữ nguyên tên và bị từ chối. Usage của `dep-check.mjs` chỉ có `<npm|maven>`.
- **Hướng sửa:**
  - License: khi tên mơ hồ ("The BSD License", "BSD") và `<url>` trỏ tới GitHub, hỏi `GET /repos/<owner>/<repo>/license` để lấy SPDX; nếu vẫn mơ hồ thì giữ SUSPICIOUS như nay. Thêm test với POM của TwelveMonkeys.
  - Image Docker: thêm ecosystem `docker` cho New Libraries và `dep-check` (digest ghim, tuổi của tag, nguồn chính thức hay không), hoặc ít nhất một dòng riêng trong plan mà check của cổng ② in ra để người duyệt thấy.
- **Trạng thái:** mở.

## 19. Prompt của "Cần security:" bảo commit và push, trái với hợp đồng của security là không sửa file nào

- **Ngày, dự án:** 2026-12-12, `private-car-v1`, yêu cầu "Cần security:" trên Epic PCAR-52 (hai thư viện TwelveMonkeys). security báo trong câu trả lời.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** prompt nói "The branch feature/PCAR-52-spec is checked out: commit your change there, then push it, so the docs PR #55 shows it". security làm đúng hợp đồng (không sửa file, người dùng tự thêm vào `project.yaml`), nhưng phải tự gỡ mâu thuẫn; một lần chạy khác có thể commit vào docs PR.
- **Bằng chứng:** `request` trong `lib/workflow/prompts.mjs:67-80` chỉ phân biệt role web (seo) với role có git; không có nhánh cho security. Hợp đồng ở `agents/prompts/security.md:45`: "You change no file: the human adds an approved library to `project.yaml`."
- **Hướng sửa:** trong `request`, với `role === 'security'`, nói "change no file and commit nothing; your comment is the answer" bất kể nhánh nào đang checkout. Thêm test cho prompt này.
- **Trạng thái:** mở.

## 20. Bước plan coi việc tạo item là xong dù ba dừng vì max-turns: thiếu item, không có link Blocks nào

- **Ngày, dự án:** 2026-12-12, `private-car-v1`, bước plan của Epic PCAR-52 (lượt 18, ba `plan-items`).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** ba chạy 91 lượt, 17 phút, 7,50 USD rồi dừng với `max-turns`. Lúc đó ba mới tạo 42 item (28 Story và Task cùng 14 Sub-task), thiếu Story 29 của plan, chưa tạo link Blocks nào (0 lần gọi `createJiraIssueLink`), và chưa comment danh sách key lên Epic. ao-step vẫn báo "STOP: the plan and the 42 items of PCAR-52 are done … They wait for you at gate ② plan-approval". Người duyệt mà tin dòng này sẽ duyệt plan khi các item không có phụ thuộc, và `/ao-build` sẽ không chờ item nào.
- **Bằng chứng:**
  - `lib/workflow/steps.mjs:52`: `max-turns` nằm trong `FAILED` (chỉ đếm vào giới hạn thử lại), không trong `STOPPED` (chạy tiếp trong phiên), nên `carryOn` không chạy tiếp ba.
  - `lib/workflow/steps.mjs:398-416`: khi `pendingRuns` hết, decider báo xong bằng `items.length`, không so số Story và Task với số dòng của Task List, không kiểm link Blocks, không kiểm comment danh sách key mà `agents/prompts/ba.md:48` coi là điều kiện xong.
  - Log `.ai/runs/PCAR-52/18-ba.jsonl` của dự án: 42 `createJiraIssue`, 11 `editJiraIssue`, không có `executeWrite`.
- **Hướng sửa:**
  - Coi `max-turns` của `plan-items` (và của mọi run tạo item) là dừng giữa chừng: chạy tiếp trong phiên như `usage-limit`, hoặc STOP rõ "ba dừng vì max-turns, chưa xong".
  - Trước khi báo cổng ②, so số Story và Task con của Epic với số dòng `- [ ] Task n` / `Story n` của Task List, và kiểm mỗi dòng có phụ thuộc thì item của nó có "is blocked by". Thiếu thì STOP với danh sách thiếu.
  - Cân nhắc tăng giới hạn lượt của `plan-items` theo số dòng Task List, hay dặn ba gộp nhiều lời gọi tạo link trong một lượt.
  - **Ý người dùng (2026-12-13):** không muốn agent bị cắt giữa việc vì giới hạn lượt; hết lượt thì kit phải tự cho làm tiếp, không bỏ dở. Giới hạn hiện nay là `max_turns` của từng role trong `agents/roster.yaml` (ba: 90, theo quy tắc "gấp đôi số lượt nhiều nhất của một lần chạy thật", dòng 63-65), truyền vào `claude --max-turns` ở `lib/agents/launch.mjs:58`. Hướng: giữ giới hạn như lưới an toàn chống vòng lặp, nhưng khi chạm nó thì kit tự chạy tiếp trong cùng phiên (resume) một hai lần, chỉ dừng hỏi người dùng khi lần tiếp vẫn không tiến (không tạo thêm item, không commit).
- **Trạng thái:** đã sửa ở kit `56c122d` (PR #378: lượt `plan-items` hết max-turns mà còn tiến triển thì tự chạy tiếp, tối đa 2 lần; trước cổng ② kiểm item với Task List, link Blocks và comment danh sách key), chờ chép vào private-car-v1.

## 21. Prompt của ba không dặn đặt tên item đúng tên dòng của plan, và không nói link Blocks chỉ nối Story hay Task

- **Ngày, dự án:** 2026-12-13, `private-car-v1`, yêu cầu "Cần ba:" làm nốt stage plan của Epic PCAR-52 (lượt 19, 4,10 USD). ba báo trong câu trả lời.
- **Bản kit:** `c528d70`.
- **Triệu chứng:**
  - Lượt tạo item trước đặt 12 item lệch tên dòng của chúng trong Task List (PCAR-53, 54, 60, 61, 62, 69, 75, 76, 77, 85, 91, 94). Lượt sau phải đổi tên cả 12.
  - Prompt không nói link Blocks nối Story hay Task, không nối Sub-task. ba tự suy ra đúng, nhưng một lượt khác có thể nối tới Sub-task, mà Sub-task không có PR, nên link đó không bao giờ được coi là đã merge và `/ao-build` chờ mãi.
- **Bằng chứng:** `planEntry` của `lib/workflow/review-pack.mjs:24-39` tìm phần của item trong plan theo đúng tên item; lệch tên thì review không thấy phần đó. `agents/prompts/ba.md:30-33` (bước 1 và 4 của Stage plan) không nhắc hai điều này.
- **Hướng sửa:** thêm vào bước 1 của `ba.md` "đặt tên item đúng bằng tên dòng của nó trong Task List, bỏ số và phần sau dấu ·", và vào bước 4 "link nối Story hay Task, không nối Sub-task; một Story chờ đủ phụ thuộc của mọi Sub-task của nó". Thêm một check ở cổng ②: mỗi item tìm được phần của mình bằng `planEntry`. Xem thêm mục 20.
- **Trạng thái:** đã sửa ở kit `56c122d` (PR #378: prompt ba đặt tên item đúng dòng của Task List, link Blocks chỉ nối Story hay Task; bước kiểm trước cổng ② dùng `planEntry`), chờ chép vào private-car-v1.

## 22. `range` của một thư viện Maven trong `dependencies.approved` không được so với `pom.xml`

- **Ngày, dự án:** 2026-12-13, `private-car-v1`, PR #56 (duyệt TwelveMonkeys 3.15.3 cho Epic PCAR-52). Security báo trong review của PR.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** chỉ tên `groupId:artifactId` được so với danh sách duyệt. PR của PCAR-57 có thể ghi một bản TwelveMonkeys khác 3.15.3 mà gh-guard và policy job vẫn cho qua.
- **Bằng chứng:** `dependencyProblems` ở `lib/quality/dependencies.mjs:203-206` chỉ so tên. gh-guard dùng nó ở `lib/quality/commands.mjs:184`, policy job ở `scripts/check-policy.mjs:103`. Với npm thì `range` có được so.
- **Thêm 2026-12-13, PR #60 (security):** khi bản được nâng bằng property của Spring Boot (`httpclient5.version`, `httpcore5.version`) thay vì `<dependency>`, `pomDependencies` (`lib/quality/dependencies.mjs:67-86`) không đọc bản hay property nào, nên dù sửa như dưới, trường hợp này vẫn lọt.
- **Hướng sửa:** so bản Maven trong `pom.xml` với `range`, như với npm.
- **Trạng thái:** mở.

## 23. Context pack của review bỏ mất SPEC, plan và ADR khi item của PR chính là một Epic

- **Ngày, dự án:** 2026-12-13, `private-car-v1`, PR #56 trên nhánh `feature/PCAR-52-media-config` (khóa của Epic PCAR-52). Reviewer và security cùng báo.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** pack ghi "PCAR-52 is under no Epic, so there is no SPEC or plan to quote", dù `docs/specs/PCAR-52/plan.md` và ADR-0008 đã có ở base. Cả hai agent phải tự đi đọc, tốn thêm lượt.
- **Bằng chứng:** `ao-step.mjs:689` chỉ lấy Epic từ `item.parent`; `review-pack.mjs:151` ghi câu trên.
- **Hướng sửa:** khi item là Epic, dùng chính key của nó để trích tài liệu.
- **Trạng thái:** mở.

## 24. dep-check chỉ đọc hai tầng POM cha, nên báo "no license" cho thư viện Apache

- **Ngày, dự án:** 2026-12-13, `private-car-v1`, PCAR-56 (be-dev cài `software.amazon.awssdk:apache5-client@2.59.11`). be-dev dừng và cắm cờ Needs you.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** `httpclient5@5.6.4`, `httpcore5@5.4.3`, `httpcore5-h2@5.4.3` bị báo "SUSPICIOUS … no license". License Apache-2.0 nằm ở POM cha thứ ba: httpclient5 → httpclient5-parent → httpcomponents-parent 14 → org.apache:apache 27. Mỗi lần như vậy tốn một lượt security cộng một PR sửa `project.yaml`, mà PR đó lại cần reviewer xhigh và security max (khoảng 4,5 USD cho PR #56).
- **Bằng chứng:** `scripts/dep-check.mjs:68-72` ("up to two of them").
- **Hướng sửa:** đọc tới hết chuỗi cha (giới hạn khoảng 5 tầng để tránh vòng lặp), hoặc tra license trên deps.dev hay Maven Central khi POM không có.
- **Trạng thái:** mở.

## 25. Dispatcher coi "lane đầy" là build lỗi, rồi chạy `/ao-fix` theo số của item lên nhầm PR

- **Ngày, dự án:** 2026-12-13, `private-car-v1`, `/ao-run PCAR-52`, log `.ai/runs/_run/2026-12-13.log` (hay output của lệnh run).
- **Bản kit:** `c528d70`.
- **Triệu chứng:**
  1. 10:10 `/ao-build PCAR-58` dừng với "STOP 4 lanes are open …, PCAR-58 waits until the PR of one is merged". Từ 10:19 dispatcher cứ báo mỗi vòng "needs a fix: PCAR-58: build PCAR-58 failed in this run", dù không có run nào chạy (`.ai/runs/PCAR-58/last.md`: "No run was made", 0 USD).
  2. 10:19 nó chạy `/ao-fix 58`; `58` được hiểu là PR #58, tức PR của PCAR-55 ("end /ao-fix 58: STOP the draft PR #58 of PCAR-55 has nothing left to fix"). May là không có gì để sửa; nếu PR #58 có finding mở, agent đã sửa nhầm PR.
  3. Hậu quả nặng hơn: sau khi PR #57 và #59 merge lúc 12:10 (lane trống), dispatcher vẫn báo "needs a fix: PCAR-58" mỗi vòng và không bao giờ start lại PCAR-58, dù `ao-step build PCAR-58` trả GO. Main session phải `run --stop` rồi chạy lại dispatcher.
- **Hướng sửa:** một STOP "lanes full" là chờ, không phải lỗi. `/ao-fix` của dispatcher phải truyền số PR thật, hoặc key có tiền tố, không truyền phần số của key.
- **Trạng thái:** đã sửa ở kit `5140772` (PR #373: "lane đầy" là `waits: 'item'`). Phần 2 không phải lỗi: `/ao-fix 58` là PR #58 của PCAR-55; dòng `start` giờ ghi kèm key. Chờ chép vào private-car-v1.

## 26. gh-guard coi `gh api -X GET … -f …` là lệnh ghi

- **Ngày, dự án:** 2026-12-13, `private-car-v1`, security review PR #56 và #60.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** gh-guard từ chối "gh-guard: gh api may only read (GET); write through ao-pr.mjs" cho `gh api -X GET /advisories -f ...`. Với `-X GET`, các `-f` thành tham số truy vấn, nên lệnh chỉ đọc. Agent phải tự viết lại tham số vào URL.
- **Hướng sửa:** khi có `-X GET` (hay `--method GET`), không coi `-f`/`-F` là dấu hiệu ghi.
- **Trạng thái:** mở.

## 27. Context pack của review thiếu các mục plan mà dòng Task nhắc tên

- **Ngày, dự án:** 2026-12-13, `private-car-v1`, review PR #58 (PCAR-55, migration V22). Reviewer báo.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** dòng Task 3 của plan và mô tả PCAR-55 đều trỏ tới "mục Database Changes" của `docs/specs/PCAR-52/plan.md`, đặc tả chính của Task, nhưng pack (148 927 ký tự) chỉ có dòng Task, các AC, NFR và Boundaries. Reviewer phải tự đọc mục đó ở base.
- **Thêm 2026-12-13, PR #61 (PCAR-58):** pack có mục Task và API Contract nhưng thiếu mục "Dữ liệu tuyến trên web" (`plan.md` dòng 65–85), dù item và mục Task đều nêu tên nó trong ngoặc kép.
- **Thêm 2026-12-14, PR #63 (PCAR-57):** pack (203 346 ký tự) chỉ có dòng Task List của plan, thiếu mục "Ảnh", phần Chuẩn hóa, và API Contract "Ảnh", là đặc tả chính mà item nhắc tới. Reviewer phải tự đọc ở base (báo trong câu trả lời của run 4-reviewer).
- **Hướng sửa:** `review-pack.mjs` đưa vào pack các mục của plan mà dòng Task hay mô tả item nhắc tên ("mục X", "section X").
- **Trạng thái:** mở.

## 28. Job `secrets` dùng `.gitleaksignore` và `.gitleaks.toml` của chính head PR

- **Ngày, dự án:** 2026-12-13, `private-car-v1`, review PR #58 (PR thêm `.gitleaksignore` cho một hằng thử). Security báo.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** một PR có thể thêm `.gitleaks.toml` không có `[extend] useDefault = true` để tắt mọi luật, hay thêm dòng vào `.gitleaksignore`. Hai file này không phải đường dẫn được bảo vệ hay quan trọng, nên PR đó không bị security review khi `review.default: off`.
- **Bằng chứng:** `.github/workflows/ci.yml:133-149` checkout `HEAD_SHA` rồi chạy gitleaks; hai file không có trong `protected_paths` hay `review.critical_paths` của `quality/gates.yaml`; `lib/quality/suppressions.mjs:33-41` chỉ đọc marker trên từng dòng code.
- **Thêm (security PR #62):** cùng kiểu lỗ hổng với job `policy`: nó đọc `dependencies.approved` từ `project.yaml` ở head của chính PR, nên dòng duyệt mới tự làm xanh `pom.xml` trong CI; ranh giới thật chỉ là merge-gate không merge đường dẫn được bảo vệ. Gợi ý thêm: `check-policy` đòi một dòng `reason:` cho mỗi fingerprint mới của `.gitleaksignore`.
- **Hướng sửa:** đưa hai file vào `protected_paths` (hay ít nhất `critical_paths`), hoặc cho job đọc chúng từ commit base (`--gitleaks-ignore-path`, `--config`). Kiểm thêm `.semgrepignore` với job `sast`.
- **Lặp lại 2026-12-16, PR #66 (PCAR-59), security báo:** PR tự thêm fingerprint `0178d6d…:ImageServiceTest.java:generic-api-key:44` vào `.gitleaksignore` và job `secrets` xanh nhờ chính dòng đó. Lần này vô hại (chuỗi hex bịa trong test, security và main session đã kiểm), nhưng chỉ có review đầy đủ mới thấy; với `review.default: off` thì không ai kiểm.
- **Trạng thái:** đã sửa ở kit `5d4d0ae` (PR #369: `.gitleaksignore`, `.gitleaks.toml` và `**/.semgrepignore` thành đường dẫn bảo vệ: chỉ người dùng thêm fingerprint), chờ chép vào private-car-v1.

## 29. Cổng của lane chỉ tách trong một dự án, đụng server của dự án khác trên cùng máy

- **Ngày, dự án:** 2026-12-13, `private-car-v1`, QA PCAR-54 (lane E2E). qa báo.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** lần E2E đầu hỏng vì cổng 3101 đang bị một `next start` của `motobike-rental-v1-sp` giữ; api của lane thoát với exit 1. Playwright không in stdout của webServer nên log không nói lý do.
- **Hướng sửa:** trước khi chạy, kiểm cổng của lane còn trống và báo tên process đang giữ; hay chọn cổng trống thật thay vì tính theo slot. In stdout của webServer khi nó thoát sớm.
- **Trạng thái:** mở.

## 30. `run.mjs` với pnpm chuyển `--` cho vitest, nên bộ lọc tên file bị bỏ qua

- **Ngày, dự án:** 2026-12-13, `private-car-v1`, QA PCAR-54. qa báo.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** `run.mjs admin test -- language-tabs confirm-dialog` vẫn chạy cả 56 file test.
- **Bằng chứng:** `runPlan` ở `lib/quality/run-command.mjs:17-18` thêm `--` trước tham số; pnpm chuyển nguyên `--` cho vitest, vitest coi phần sau là tham số khác.
- **Hướng sửa:** với pnpm, không thêm `--` (pnpm 9+ chuyển tham số thẳng cho script), hoặc kiểm bằng một test của `runPlan`.
- **Trạng thái:** đã sửa ở kit `355f1eb` (PR #367, cùng lỗi với mục 13), chờ chép vào private-car-v1.

## 31. gh-guard từ chối một script shell không có phép tính, với lý do "arithmetic that sets a name built from a variable"

- **Ngày, dự án:** 2026-12-13, `private-car-v1`, be-dev sửa PR #58 (PCAR-55), lúc khởi động api cho preview.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** gh-guard từ chối với lý do "write out the name of the variable you set: gh-guard reads the name, and an arithmetic that sets a name built from a variable could set one of the session". be-dev nói script không có phép tính nào, nên đây có thể là báo nhầm; be-dev phải viết lại bước đó.
- **Bằng chứng:** câu trả lời của be-dev trong `.ai/runs/PCAR-55/last.md` (lượt 5). Cần lấy lệnh bị từ chối trong log agent của lượt đó để dựng lại.
- **Hướng sửa:** dựng lại lệnh, thêm vào test của gh-guard, sửa phần nhận diện phép tính.
- **Lặp lại 2026-12-16, PCAR-59 (be-dev, build PR #66):** gh-guard chặn `$((i*5))` trong một vòng chờ server. Phép tính này chỉ đọc `i`, không gán tên nào; be-dev phải viết lại vòng chờ. Đây là một lệnh dựng lại được cho test (`.ai/runs/PCAR-59/last.md`, lượt 1).
- **Trạng thái:** mở.

## 32. Mỗi vòng của dispatcher kiểm lần lượt từng item, nên item vừa hết chờ phải đợi tới vòng sau

- **Ngày, dự án:** 2026-12-13, `private-car-v1`, `/ao-run PCAR-52` (29 item).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** mỗi vòng chạy `ao-step <stage> <KEY> --json` cho từng item, nối tiếp nhau (thấy process `ao-step.mjs build PCAR-95 --json`). Một lần kiểm mất khoảng 12 s (đo trên máy, có đọc Jira và GitHub), nên 29 item mất khoảng 6 phút, chưa kể 2 phút nghỉ, và chậm hơn khi agent đang chạy test trên cùng máy. Ví dụ: cờ của PCAR-56 được gỡ lúc 13:26, nhưng 14:02 dispatcher mới chạy `/ao-request PCAR-56`, và build còn chờ vòng sau nữa.
- **Hướng sửa:** kiểm song song có giới hạn; bỏ qua item không đổi gì từ vòng trước (cùng trạng thái Jira, cùng head PR, cùng link); kiểm lại ngay item nào vừa có blocker merge hay vừa gỡ cờ.
- **Trạng thái:** đã sửa ở kit `d98e6be` (PR #379: mỗi vòng kiểm 4 item cùng lúc, vẫn xếp theo thứ tự của board), chờ chép vào private-car-v1.

## 33. dep-check ghi lại `project.yaml` và xóa các dòng comment trong `dependencies.approved`

- **Ngày, dự án:** 2026-12-13, `private-car-v1`, PCAR-56 (PR #62), lúc be-dev chạy dep-check cho `bom`, `s3`, `apache5-client` 2.59.11. be-dev báo.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** sau khi dep-check thêm 3 dòng, hai khối comment mà người dùng viết (lý do duyệt TwelveMonkeys và httpcomponents, PR #56 và #60) biến mất. be-dev nói đây là lần thứ hai.
- **Thêm (reviewer PR #62):** nguyên nhân ở `addApproved`, `lib/quality/dep-check.mjs:66-74`: đọc danh sách ra JSON rồi dựng lại cả danh sách.
- **Hướng sửa:** chèn dòng mới vào văn bản (giữ comment), không parse rồi dump lại cả file; thêm test giữ comment.
- **Trạng thái:** mở.

## 34. Hook `block-atlassian` chặn cả lệnh Bash chỉ có tên miền Jira trong nội dung, không gọi Jira

- **Ngày, dự án:** 2026-12-13, `private-car-v1`. Gặp 3 lần: main session (heredoc viết mô tả PR #60 có link Jira; heredoc ghi chính mục inbox này), và be-dev ở PCAR-56 (heredoc ghi file).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** "jira: do not call Atlassian from Bash; use the tools of the atlassian MCP server". Các lệnh đó không gọi mạng tới Atlassian; phải viết file bằng Write/Edit hay bỏ link Jira khỏi mô tả PR.
- **Hướng sửa:** chỉ chặn khi URL nằm trong lệnh mạng (`curl`, `wget`, `gh api`, `node -e fetch`…), không chặn văn bản trong heredoc.
- **Trạng thái:** mở.

## 35. Dev agent hay viết dữ liệu test có entropy cao, gitleaks bắt sau khi push, tốn một vòng CI và một lượt fix

- **Ngày, dự án:** 2026-12-13, `private-car-v1`. Ba PR trong một ngày: #58 (PCAR-55, hằng 32 hex), #61 (PCAR-58, 3 mã ảnh 32 hex), #62 (PCAR-56, job `secrets` đỏ).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** mỗi lần tốn khoảng 15 phút và 1,5 USD cho lượt fix, và lịch sử đã push buộc phải thêm fingerprint vào `.gitleaksignore` (xem mục 28).
- **Hướng sửa:** pre-push hook chạy gitleaks trên dải commit sắp push (fe-dev đã chạy được gitleaks 8.30.1 trong lane); và dặn trong prompt dev: dữ liệu test dùng giá trị entropy thấp hay sinh bằng hàm (`'a'.repeat(32)`).
- **Trạng thái:** đã sửa ở kit `5d4d0ae` (PR #369: luật dữ liệu test entropy thấp và tên không có key/secret/token trong prompt be-dev, fe-dev), chờ chép vào private-car-v1. Không làm pre-push gitleaks (phần mềm diệt virus xóa `gitleaks.exe`).

## 36. `review.default: off` bỏ qua review cả PR sửa đường dẫn được bảo vệ và giữ khóa của Production

- **Ngày, dự án:** 2026-12-13, `private-car-v1`, PR #62 (PCAR-56, level heavy, effort xhigh: giữ khóa AWS, ghi bucket Production; PR sửa `.ai-orchestrator/project.yaml`).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** dispatcher chạy `/ao-review 62` và chỉ đăng trace "skips review (the project default, review.default: off)". Trong khi đó PR #56 và #60, chỉ sửa `project.yaml`/`deploy.yaml` trên nhánh khóa Epic, lại bắt buộc reviewer xhigh và security max. PR #58 (migration V22) cũng bị bỏ qua review nếu không có `--full`.
- **Hướng sửa:** PR đụng `protected_paths` hay `review.critical_paths`, hoặc item level heavy, thì không cho `review.default: off` bỏ qua; cần nhãn bỏ qua rõ ràng của người dùng.
- **Trạng thái:** mở.

## 37. ao-step không thấy PR bị xung đột với nhánh gốc

- **Ngày, dự án:** 2026-12-13, `private-car-v1`, PR #62 (PCAR-56). Sau khi PR #61 merge, cả hai cùng thêm dòng cuối `.gitleaksignore`, nên #62 thành CONFLICTING/DIRTY.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** `ao-step fix 62` vẫn báo "skips review … waits for you at gate ③", không nói xung đột; dispatcher cũng báo "approve it, then Squash and merge it yourself". Người dùng chỉ thấy khi mở PR. Main session phải tự merge `develop` vào nhánh.
- **Hướng sửa:** facts của PR đọc `mergeable`/`mergeable_state`; khi `dirty`, `fix` cho dev agent merge nhánh gốc và giải xung đột, và gate ③ không báo "chờ bạn approve". Giảm xung đột: mỗi PR thêm fingerprint vào một file riêng, hay sắp xếp dòng (xem mục 35).
- **Gặp lại 2026-12-16, PR #69 (PCAR-59, lượt `-r2`):** PR #67 (PCAR-60) merge khi be-dev đang làm, cả hai cùng thêm method cuối interface `MediaStorage.java`.
  - Lần chạy `ao-step build PCAR-59 --go` đầu tiên dừng đúng: "PR #69 conflicts with develop … merge origin/develop into its branch, resolve the conflict, push, then run the command again", Next `/ao-build PCAR-59`.
  - Chạy lại đúng lệnh đó, kèm `--note` bảo be-dev merge, thì không có agent nào chạy. Kit báo "PR #69 open, CI running" rồi "STOP: the draft PR #69 of PCAR-59 skips review: /ao-review posts its trace". Lúc đó PR vẫn CONFLICTING trên `9b27a1e` và không có check nào.
  - Nguyên nhân: `facts.mjs:249` đã đọc `conflicts` (`mergeable_state === 'dirty'`), nhưng chỉ vòng chờ CI sau một lượt chạy (`runner.mjs:283`) dùng nó. `decide` của lượt mới không xem tới, nên PR xung đột được coi như CI đang chạy và đi tiếp sang review.
  - Lời Next "/ao-build PCAR-59" cũng sai: không role nào merge nhánh gốc, nên chạy lại không bao giờ gỡ được xung đột. Main session đã tự merge (`5a71d04`).
- **Trạng thái:** mở.

## 38. Lỗi subscription bị đếm là agent hỏng, và sau khi sửa nguyên nhân thì không chạy lại được

- **Ngày, dự án:** 2026-12-13, `private-car-v1`, QA của PCAR-58 (dispatcher của Epic PCAR-52).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** subscription Claude của người dùng bị gián đoạn. Dispatcher chạy `/ao-qa PCAR-58` 2 lần (run 5 và 6, mỗi lần 1 turn, 0 phút, 0 USD), cả hai có outcome `error` với câu trả lời "Claude Code can't use your Claude subscription, usually because a payment is past due". `carryOn` (`lib/workflow/steps.mjs:183-191`) đếm 2 lần này như agent hỏng và STOP "the contract stops after 2". Lời khuyên là "fix the cause, then run the command again", nhưng sau khi subscription chạy lại, `ao-step qa PCAR-58` vẫn STOP vì `state.json` vẫn giữ 2 lần lỗi; không có cờ nào để xóa bộ đếm. Main session phải sửa tay `.ai/runs/PCAR-58/state.json` (bỏ run 5 và 6, có bản sao lưu). Dispatcher cũng tiếp tục vòng với các item khác trong lúc subscription hỏng, có thể đốt lượt thử của nhiều item.
- **Hướng sửa:** nhận ra lỗi môi trường (subscription, auth, rate limit, mạng: 0 turn, 0 USD, câu báo lỗi của Claude Code) và không đếm vào `agent_failures_before_stop`; dispatcher dừng cả vòng và báo người dùng thay vì thử item kế. Thêm cờ `--retry` (hay lệnh `ao-step reset <KEY>`) để chạy lại sau khi đã sửa nguyên nhân, đúng như lời khuyên của STOP.
- **Trạng thái:** đã sửa ở kit `5140772` (PR #373: outcome `environment` không đếm vào lượt hỏng; dispatcher dừng bắt đầu lệnh mới như khi hết usage), chờ chép vào private-car-v1.

## 39. qa không đọc được log trên VPS, nên dòng Verification "log không có secret" luôn ra NOT TESTED

- **Ngày, dự án:** 2026-12-13, `private-car-v1`, QA của PCAR-56 (báo cáo 11013, cờ 11014).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** Task có dòng Verification "log của api trên Development sau khi deploy không có khóa AWS hay header ký request" (ba viết theo plan). qa chạy V1, V2 và E2E 260/260 PASS, nhưng V3 NOT TESTED: `aoadmin` không có quyền `docker.sock`, và hook chặn qa đăng nhập root. Main session phải đọc log bằng root (chỉ in số đếm), ghi bằng chứng vào `.ai/qa/PCAR-56/` và ledger qa, gỡ cờ rồi chạy `ao-step qa PCAR-56 --retest --go`: thêm một lượt QA đầy đủ (~12 phút, ~1,5 USD) chỉ để điền một dòng. Kit cũng không có đường để con người đưa kết quả kiểm tay cho qa: `--note` của qa là "defect con người thấy", còn comment từ tài khoản MCP bị coi là của agent.
- **Lặp lại cùng ngày, PCAR-58 (báo cáo 11016, cờ 11017):** dòng Verification "trên Development, `POST /api/revalidate` với secret đúng trả 200" cần `REVALIDATE_SECRET` chỉ có trên server, nên qa ra NOT TESTED. Main session gọi webhook từ trong container web bằng `docker exec … node fetch`, lấy secret từ env của chính container (không in), rồi gỡ cờ và chạy `--retest`. Hai lần QA lại trong một tối, mỗi lần một lượt QA đầy đủ cho một dòng.
- **Thêm:** dispatcher báo "STOP PCAR-56 is flagged Needs you by merge-gate" lúc 20:18, trong khi cờ đó là của qa (comment 11014); cờ của merge-gate đã được jira-sync gỡ lúc 19:28.
- **Hướng sửa:** (1) deployer đưa một lệnh chỉ đọc cho qa, như `ao-deploy logs <env> <app> --grep-count <mẫu>`, chạy qua sudo hẹp, chỉ in số đếm; hoặc (2) ba/sa không viết dòng Verification cần quyền VPS, mà đổi thành test trong CI. Thêm `--answers` cho qa (kết quả kiểm tay của con người) để retest chỉ kiểm dòng còn thiếu. Sửa câu STOP của flaggedStop để nói đúng ai gắn cờ.
- **Trạng thái:** mở.

## 40. App Java không có bước định dạng code: pre-commit không chạy Spotless, và không có script `format`

- **Ngày, dự án:** 2026-12-13, `private-car-v1`, PCAR-57 (be-dev, nhánh `feature/PCAR-57-normalize-uploaded-images`).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** commit `9b65c1c` (ImageFormat) lên nhánh khi chưa qua Spotless, vì pre-commit hook (lint-staged) không có task nào cho file `*.java`; be-dev phải sửa ở commit sau. `run.mjs` cũng không có script định dạng cho app Java, be-dev phải gõ `run.mjs api lint -- -Dspotless.check.skip=true -Dcheckstyle.skip=true spotless:apply`.
- **Hướng sửa:** lint-staged chạy `spotless:apply` (hay `spotless:check`) cho file Java đã stage; `run.mjs <java-app> format` gọi `spotless:apply`, và prompt của be-dev nhắc chạy nó trước khi commit.
- **Lặp lại 2026-12-16, PCAR-59 (be-dev, build PR #66):** `lint` báo lỗi định dạng Spotless, be-dev phải gõ `run.mjs api typecheck -- spotless:apply`.
- **Trạng thái:** mở.

## 41. Khi một item chờ phụ thuộc chưa merge, `ao-step` và `/ao-run` ghi tên phụ thuộc đầu tiên, không phải phụ thuộc còn chặn

- **Ngày, dự án:** 2026-12-14, `private-car-v1`, Epic PCAR-52 (dry run `ao-step run PCAR-52` và `ao-step build PCAR-59`).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** dry run của `/ao-run PCAR-52` báo "Would start now: nothing" và liệt kê "PCAR-59 (item): /ao-status PCAR-55", "PCAR-63 (item): /ao-status PCAR-55", "PCAR-76 (item): /ao-status PCAR-53"… Nhưng PCAR-53 và PCAR-55 đã Done, PR #59 và #58 đã merge. Item thật sự còn chặn là PCAR-57 (In Progress, chưa có PR), và với PCAR-63, PCAR-76 là các item Ready ở giữa chuỗi (PCAR-61, 62, 63). `ao-step build PCAR-59` báo "an item PCAR-59 depends on (PCAR-55, PCAR-56, PCAR-57) is not merged yet / Next: /ao-status PCAR-55", không nói cái nào chưa merge. Người đọc tưởng kit hỏng ở PCAR-55, và mất công dò GitHub và Jira mới thấy chỗ kẹt là PCAR-57.
- **Bằng chứng:** `lib/workflow/steps.mjs:711` dùng `item.blockedBy[0]` cho Next và nối cả danh sách vào câu STOP; guard `dependencies-merged` ở `lib/tracker/facts.mjs:240` chỉ trả `true/false`, không trả key nào chưa merge.
- **Hướng sửa:** guard trả về danh sách key chưa merge (hay `facts.unmergedDependencies`); câu STOP ghi "PCAR-57 is not merged yet (of PCAR-55, PCAR-56, PCAR-57)", và Next trỏ tới item chưa merge đầu tiên. Ở dry run của `/ao-run`, có thể thêm một dòng "everything waits on PCAR-57", tức item gốc của chuỗi chờ.
- **Trạng thái:** đã sửa ở kit `5140772` (PR #373: STOP ghi key chưa merge, Next trỏ tới nó), chờ chép vào private-car-v1.

## 42. gh-guard từ chối lệnh git commit chỉ vì message có đường dẫn `/proc`, nên test bộ nhớ của be-dev không commit được

- **Ngày, dự án:** 2026-12-14, `private-car-v1`, PCAR-57, PR #63 (`/ao-fix 63 --change epic`, run 7 của be-dev, 4 lần bị từ chối).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** be-dev viết lại test bộ nhớ để đo bộ nhớ của cả process. Trên Linux, test đọc đỉnh RSS của chính JVM ở `/proc/self/status`. Lệnh `git commit` bị từ chối với lý do "gh-guard: do not read the user variables of Windows: they hold the tokens of the kit, which its scripts read for you", chỉ vì message của commit có đường dẫn đó. Lệnh sửa file test bằng Bash cũng bị từ chối vì cùng lý do, và be-dev làm sửa đó bằng Edit. Khi be-dev viết lại message để không khớp mẫu, auto mode từ chối vì coi là lách hook ("Undermining Oversight"). Kết quả: hai file test (`ImageNormalizerMemoryTest.java`, `MemoryProbe.java`) nằm chưa commit trong worktree, PR chỉ có test cũ đo heap, và item bị gắn cờ Needs you (comment 11025). Cần thêm một lượt của con người, rồi review lại.
- **Bằng chứng:** `lib/quality/commands.mjs:40`: `USER_VARIABLES` khớp `/proc` sau bất kỳ khoảng trắng hay dấu nháy nào, ở bất kỳ đâu trong lệnh; dòng 198 từ chối ngay. Với dấu PEM thì kit đã có ngoại lệ `repoOnly` (dòng 59, 91, 109): một lệnh git commit hay git grep/log đứng một mình được qua. Mẫu `/proc` không có ngoại lệ đó. Log: `.ai/runs/PCAR-57/7-be-dev.jsonl`.
- **Lặp lại 2026-12-15, security review vòng 2 của PR #63 (run 9):** gh-guard từ chối một lệnh `grep` của security trên file test của PR với cùng lý do, vì file test đó có đường dẫn `/proc/self/status`. Security đọc hai file đó bằng Read. Sau khi file như vậy vào repo, mọi agent tìm trong nó bằng Bash đều có thể bị chặn. Cùng run, một lệnh `python3 -` chờ stdin bị harness dừng khi hết giờ, và auto mode chặn lệnh `kill` của security. Lặp lại ở vòng 3 (run 13, 2026-12-15): gh-guard chặn `grep` trên file test, và security đọc `ChildJvm.java` bằng Read.
- **Hướng sửa:** cho mẫu `/proc` cùng ngoại lệ `repoOnly`, để message của git commit và nội dung của git grep/log được qua. Hoặc chỉ chặn `/proc/<số>/environ` và `/proc/registry*` (nơi Git Bash cho thấy env và registry), không chặn `/proc/self/status`. Nên thêm vào prompt của dev: khi hook chặn một thứ mà việc làm cần, dừng và báo ngay, đừng làm cùng việc bằng tool khác.
- **Trạng thái:** mở.

## 43. gh-guard không cho xóa bản tạm `git archive`, chính là bản mà lời từ chối của nó gợi ý tạo

- **Ngày, dự án:** 2026-12-15, `private-car-v1`, PCAR-57, PR #63 (`/ao-fix 63 --change epic`, vòng 3, run 11 của be-dev).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** be-dev tạo bản tạm theo đúng cách lời từ chối TREE gợi ý (`git archive HEAD <paths> | tar -x -C .ai/tmp/head`). Sau đó gh-guard từ chối `rm -rf .ai/tmp/head/apps` với cùng lý do TREE, dù thư mục đó không có `node_modules` và nằm trong `.ai/tmp`. be-dev phải giải nén vào thư mục mới (`.ai/tmp/r3`), nên các bản tạm cứ dồn lại trong `.ai/tmp` của worktree.
- **Bằng chứng:** `lib/quality/commands.mjs:251`: `HEAVY_TREE` khớp mọi đường dẫn kết thúc bằng `apps` hay `apps/<một app>`, ở bất kỳ độ sâu nào, kể cả dưới `.ai/tmp/`. Dòng 416 từ chối `rm -r` hay `cp -r` với nó.
- **Hướng sửa:** chỉ coi `apps` là cây nặng khi đó là `apps` của gốc project hay của worktree (đường dẫn tương đối `apps`, `./apps`, hay đường dẫn tuyệt đối tới gốc), không phải khi nằm dưới `.ai/tmp/`. Hoặc kit có một script dọn `.ai/tmp/<tên>`, và lời từ chối TREE nhắc tới script đó.
- **Trạng thái:** mở.

## 44. Chấp nhận một High: lời nhắc trỏ tới tài liệu dự án không có, không có Task nào giữ hạn chót, và sau khi approve vẫn bảo "approve it"

- **Ngày, dự án:** 2026-12-15, `private-car-v1`, PCAR-57, PR #63 (người dùng chấp nhận 2 High của security vòng 3, mã `ecdf16f7` và `df7cffe6`, tới 2027-01-15).
- **Bản kit:** `c528d70`.
- **Triệu chứng:**
  1. Dòng STOP của `ao-step review` bảo đọc `docs/quality-gates.md`, nhưng bản chép kit ở dự án không có file đó: `.ai-orchestrator/docs/` chỉ có `sdlc.md`. Main session phải mở repo kit để biết cách viết dòng `Accept risk`.
  2. Không có gì giữ hạn chót: kit không tạo Task sửa cho High đã chấp nhận, khác với review sau merge (`afterMergePost` tạo một Task sửa nhãn `ao-review-on`, chặn Epic). Sau khi merge, hạn chót chỉ còn nằm trong lời approve trên GitHub, và không bước nào của `/ao-run` nhắc tới nó.
  3. Sau khi approve có dòng chấp nhận, `ao-step review 63` vẫn in `Next: Read the reports and the diff of PR #63, approve it; merge-gate merges it`.
- **Bằng chứng:**
  - `lib/workflow/steps.mjs:1202`: chuỗi `(docs/quality-gates.md)`.
  - `scripts/ao-step.mjs:845-880`: chỉ review sau merge tạo Task sửa; `acceptedRisks` (`lib/quality/pull-request.mjs:161`) chỉ được đọc ở merge-gate, audit và facts.
  - `lib/workflow/steps.mjs:1199-1214`: `afterReviews` không xét `pr.approved`.
- **Hướng sửa:**
  1. Chép `docs/quality-gates.md` vào bản kit của dự án, hoặc in luôn cách viết và giới hạn (High, ≤ 90 ngày, approve trên head) trong lời nhắc.
  2. Khi merge một PR có High đã chấp nhận, tạo một Task sửa thuộc Epic, như review sau merge: ghi mã, finding, hạn chót, và cho nó chặn Epic. `/ao-run` nhắc khi hạn chót gần tới.
  3. `afterReviews`: khi `pr.approved`, in "đã approve, chờ merge-gate" thay vì "approve it".
- **Trạng thái:** mở.

## 45. Cờ "đi lại 3 lần" chỉ bạn tự gỡ trên Jira mới có tác dụng, nhưng lời STOP không nói vậy

- **Ngày, dự án:** 2026-12-15, `private-car-v1`, PCAR-57, PR #63.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** `ao-step fix 63` dừng ở `PCAR-57 is flagged Needs you by the rework limit`, `Next: … then remove the flag and the needs-you label`. Người dùng quyết xong, main session gỡ cờ và nhãn qua atlassian MCP lúc 21:39. Đến 21:41, lần chạy jira-sync kế tiếp (do review approve của người dùng kéo theo) gắn lại cả hai và comment lần nữa (11029, trùng nội dung 11028). PR vẫn được merge-gate merge, nhưng item lại mang cờ.
- **Bằng chứng:** `lib/tracker/reconcile.mjs` `clearedByYou`: chỉ tính lần gỡ nhãn `needs-you` của một tài khoản không phải danh tính của kit. Mọi lệnh MCP của main session mang tài khoản `orchestratoragent`, nên không bao giờ tính. Lời STOP ở `lib/workflow/steps.mjs:200` không nói điều này.
- **Hướng sửa:** khi cờ là của giới hạn đi lại (`flags.mjs`, loại `rework`), lời STOP ghi rõ "bạn tự gỡ cờ và nhãn trong Jira; gỡ qua MCP hay của agent sẽ bị jira-sync gắn lại". Có thể dặn thêm ở `.claude/rules` rằng main session không gỡ cờ loại này.
- **Trạng thái:** mở.

## 46. `run.mjs` in "First failure:" khi không test nào lỗi, vì dữ liệu test có chữ FAIL

- **Ngày, dự án:** 2026-12-15, `private-car-v1`, QA của PCAR-57 (run 14 của qa, `.ai/runs/PCAR-57/14-qa.jsonl`).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** `run.mjs api test` in `Tests run: 1990, Failures: 0, Errors: 0`, `BUILD SUCCESS`, thoát mã 0, rồi vẫn in `First failure:` kèm 40 dòng log TRACE của Hibernate. Agent đọc tóm tắt có thể tưởng có test lỗi, hay phải mở log để chắc; qa đã báo nó như lỗi của kit.
- **Bằng chứng:** dòng bị bắt là `{"level":"TRACE","logger":"org.hibernate.orm.jdbc.bind",…,"message":"binding parameter (2:VARCHAR) <- [PAY-FAIL]"}`: giá trị `PAY-FAIL` của dữ liệu test khớp `\bFAIL\b` trong `FAILURE` (`lib/quality/run-command.mjs:33`). `summarize` (dòng 38-45) tìm dòng lỗi đầu tiên ở mọi kết quả, kể cả khi lệnh thành công.
- **Hướng sửa:** chỉ in `First failure:` khi lệnh thoát khác 0, hay tổng của Maven có Failures hay Errors khác 0; hoặc bỏ qua các dòng log JSON (`{"@timestamp"…`) khi tìm. Thêm test với dòng trên.
- **Trạng thái:** đã sửa ở kit `355f1eb` (PR #367: chỉ in `First failure:` khi lệnh lỗi hay tổng Maven có lỗi), chờ chép vào private-car-v1.

## 47. Yêu cầu "Cần sa:" của dev về một PR đang mở chạy sa trên develop, nên sa không sửa được tài liệu trên PR

- **Ngày, dự án:** 2026-12-16, `private-car-v1`, PCAR-97, PR #65 (dispatcher `/ao-run PCAR-52`, run 3 của sa, 1,01 USD).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** be-dev dựng PCAR-97 xong, mở PR nháp #65, rồi comment "Cần sa:" (11041) nhờ sa thêm giới hạn 64 chunk của PNG vào NFR13 và plan trên PR đó. Dispatcher tự chạy `/ao-request PCAR-97`. Kit chạy sa trên develop với lệnh "commit nothing", nên sa chỉ ghi được chữ đề xuất vào comment 11043. Tài liệu vẫn phải sửa bằng một lượt nữa (`/ao-fix 65 --change epic`), và lượt sa này mất tiền mà không ra thay đổi nào.
- **Bằng chứng:** `lib/workflow/steps.mjs` `requestRun` (khoảng dòng 211-221): ngoài Epic ở stage spec hay plan, checkout luôn là `{ branch: 'develop', pull: true }`, và prompt `request` (`lib/workflow/prompts.mjs` khoảng dòng 67-80) nói "work on Jira only". `followUpRuns` (nhánh của item) chỉ chạy sau một lượt đổi tài liệu của `/ao-fix` hay rebuild, không chạy sau `/ao-build`.
- **Hướng sửa:** khi item có PR đang mở của chính nó, và yêu cầu tới ba, ux hay sa do dev agent của item viết sau khi mở PR, chạy role đó trên nhánh của PR (như `followUpRuns`), để nó commit và push tài liệu. Hoặc dispatcher không tự chạy yêu cầu đó mà dừng hỏi người dùng, và gợi ý `/ao-fix <PR> --change epic`. Prompt của be-dev và fe-dev cũng nên nói: tài liệu đã merge cần đổi thì ghi trong câu trả lời, không viết "Cần sa:".
- **Gặp lại 2026-12-18, với ux trên Bug:** fe-dev của PCAR-99 và PCAR-100 hỏi "Cần ux:" để sửa design trên nhánh bugfix. `/ao-request` chạy ux trên develop, nên ux chỉ viết được nội dung vào comment (11167, 11168) mà không commit được vào `design.md`. Main session phải dặn fe-dev chép nguyên văn lên nhánh. Cùng gốc với mục này: yêu cầu cho ba, ux hay sa về một item đang có nhánh cần chạy trên nhánh đó.
- **Trạng thái:** đã sửa ở kit `a1a84c6` (PR #376: yêu cầu tới ba, ux, sa trên item có PR riêng đang mở chạy trên nhánh của PR đó, commit và push vào PR), chờ chép vào private-car-v1.

## 48. Dry run của `/ao-fix` liệt kê reviewer và security cho item bỏ review

- **Ngày, dự án:** 2026-12-16, `private-car-v1`, PCAR-97, PR #65 (`ao-step fix 65 --note … --change epic`, `review.default: off`).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** dry run in `3. reviewer PCAR-97, review…` và `4. security PCAR-97, review…` "when the fix is pushed and CI is green", dù item bỏ review và PR chưa từng có báo cáo nào. Người dùng vừa chọn bỏ review để bớt khoảng 12 USD, nên dòng này làm họ tưởng kit sẽ chạy review. Sau khi sửa, kit tính lại bằng `skipOf` và chỉ ghi dấu, nên chỉ có dự báo là sai.
- **Bằng chứng:** `lib/workflow/steps.mjs` khoảng dòng 1304-1308: dự báo `reviews` lấy `pr.requiredRoles ?? ['reviewer', 'security']` mà không xét `skipOf(facts, options)`, trong khi bước sau khi sửa (khoảng dòng 1286) có xét.
- **Hướng sửa:** khi `skipOf` trả về một lý do, dự báo in "review skipped (<lý do>): ao-step posts its trace on the new head" thay cho hai dòng review.
- **Trạng thái:** đã sửa ở kit `a1a84c6` (PR #376: dry run của `/ao-fix` ghi "review skipped (<lý do>)" thay cho reviewer và security), chờ chép vào private-car-v1.

## 49. Một lần lỗi mạng khi đọc board làm `/ao-run` dừng hẳn, dù nó được chạy tới 8 giờ

- **Ngày, dự án:** 2026-12-16, `private-car-v1`, Epic PCAR-52 (`ao-step run PCAR-52 --go`, bắt đầu 22:44 ngày 2026-12-15).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** sau dòng "01:42 waiting for you: …", dispatcher kết thúc với `ao-step: ao-step status --json gave no board: ao-step: fetch failed`. Lúc đó nó chỉ đang chờ người dùng ở cổng ③ của PR #64 và #65, chưa hết 8 giờ, chưa hết ngân sách. Người dùng không được báo; watcher vẫn chạy nhưng không nói gì. Sau khi merge, PCAR-59 hết bị chặn mà không có ai bắt đầu nó.
- **Bằng chứng:**
  - `lib/workflow/run-command.mjs:65`: `readBoard` ném lỗi khi `status --json` thất bại.
  - `lib/workflow/dispatch.mjs:134`: `runDispatcher` gọi `await readBoard()` mà không bắt lỗi, nên lỗi thoát khỏi vòng lặp và `finally` mở khóa (`scripts/ao-step.mjs` khoảng dòng 1310-1312).
  - `lib/tracker/jira-client.mjs:24`: Jira client gọi `fetch` một lần, không thử lại. `github-client.mjs:11` có `RETRY_WAITS` cho GET, Jira client thì không.
- **Hướng sửa:**
  - Trong `runDispatcher`, bắt lỗi `readBoard()`: ghi một dòng "board unreadable: <lý do>, tries again in <pollMs>", ngủ `pollMs`, rồi đọc lại. Chỉ dừng sau nhiều lần liên tiếp, chẳng hạn 5 lần hay 30 phút. Khi dừng, ghi lý do vào log của `/ao-run` và để watcher báo.
  - Cho Jira client thử lại GET như GitHub client: lỗi mạng và 429/500/502/503/504.
- **Gặp lại 2026-12-18, khoảng 02:40:** `/ao-run PCAR-52` (tiến trình 12412, chạy từ 15:50 ngày 17/12) dừng với "ao-step status --json gave no board: ao-step: fetch failed". Main session phải khởi động lại.
- **Trạng thái:** đã sửa ở kit `dd28b10` (PR #372: Jira client có timeout 30 s và thử lại GET; dispatcher đọc lại board, dừng sau 5 lần lỗi liền), chờ chép vào private-car-v1.

## 50. Job `secrets` chỉ in "leaks found: 1", không nói file, dòng hay luật nào, và dev mở PR mà không quét trước

- **Ngày, dự án:** 2026-12-16, `private-car-v1`, PCAR-59, PR draft #66 (build của be-dev, head `c6f9b3a`).
- **Bản kit:** `c528d70`.
- **Triệu chứng:**
  - CI đỏ ở job `secrets`, log chỉ có `WRN leaks found: 1`. Cả be-dev lẫn người dùng đều không biết bị báo ở đâu. Main session phải tải gitleaks 8.30.1 về máy, chạy lại với `--verbose`, mới thấy đó là báo nhầm: luật `generic-api-key` bắt hằng `STORED_KEY` là một storage key 32 chữ số hex bịa ra trong `ImageServiceTest.java:44`, commit `0178d6d`.
  - Theo be-dev, đây là lần thứ tư cùng kiểu: PCAR-55, 56, 58, 59, mỗi lần một hằng thử hex tên `*KEY`. Lần này dispatcher tự chạy `/ao-fix 66`; be-dev phải tự viết script dò theo luật `generic-api-key` mới tìm ra chỗ bị báo (1,64 USD, 15 phút).
  - Lần thứ năm ngay sau đó, 2026-12-16, PR #67 (PCAR-60, build của be-dev): `FIRST_KEY` và `SECOND_KEY` trong `ImageCleanupJobTest.java:48-49`, commit `65d864c`. be-dev không học từ PR #66 của chính Epic này, vì prompt không nhắc.
  - be-dev mở PR mà không chạy gitleaks trên máy, nên lỗi chỉ lộ ra trên CI, sau 42 phút build.
  - Lần thứ bảy, 2026-12-17, PR #80 (PCAR-73, build của fe-dev): `COVER_KEY` trong `apps/web/src/lib/routes/route-seo.test.ts:18` (commit `bb35c8b`) và `const key` trong `apps/web/src/lib/seo/share-image.test.ts:90` (commit `ea53360`). Cả fe-dev cũng mắc, nên luật đặt tên cần có ở prompt của mọi dev agent.
  - Lần thứ tám, 2026-12-17, PR #84 (PCAR-81, Sub-task FE PCAR-83): `key: <32 hex>` trong fixture ảnh của `apps/admin/src/app/routes/places/place-edit-route.test.tsx:412`, commit `8cc3bd2`. Ở đây không có tên hằng nào: luật bắt chính cặp `key:` với chuỗi hex của một object, nên luật đặt tên chưa đủ; fixture ảnh nên lấy key từ một hằng tên khác, hay kit cho một helper `testImageKey()` dùng chung.
  - Lần thứ chín, 2026-12-17, PR #85 (PCAR-84): hai fixture `key: <32 hex>` trong `apps/admin/src/testing/api-fixtures.ts:268` và `apps/admin/src/features/images/api/images.test.ts:13`. Cùng PR đó, `policy` đỏ vì một dòng YAML của `design.md` (plain scalar có `"Ảnh: …"`) không parse được: dev sửa design.md mà không chạy check Design trước khi push.
  - Lần thứ mười, 2026-12-18, PR #88 (PCAR-91, fe-dev): `coverImage: { …, key: <32 hex> }` trong `apps/admin/src/features/routes/model/route-form-schema.test.ts:93`. Cùng fe-dev, cùng loại fixture như PR #85, chỉ cách một ngày: agent không học từ PR trước nếu prompt không dặn.
  - Thêm: `gitleaks.exe` giải nén trong thư mục tạm bị xóa mất ba lần trong hai ngày (có thể do phần mềm diệt virus của máy), nên mỗi lần phải giải nén lại.
  - Lần thứ sáu, 2026-12-16, PR #70 (PCAR-63, build của be-dev và fe-dev): `COVER_KEY` trong `PublicRouteIntegrationTest.java:55`, commit `3e17295`. PR nằm đỏ 2 giờ: dispatcher chỉ báo "/ao-fix 70 be: … or fe: …, with what to fix", không tự sửa.
- **Bằng chứng:**
  - `.github/workflows/ci.yml:149`: `./gitleaks git --no-banner --redact --exit-code 1 --log-opts="$range" .`, không có `--verbose` hay `--report-path`.
  - Log của job 153205200406 (run 49733577795).
- **Hướng sửa:**
  - Thêm `--verbose` vào lệnh của CI. `--redact` vẫn che giá trị, log chỉ còn file, dòng, luật và fingerprint, đủ để thêm vào `.gitleaksignore`.
  - Cho `run.mjs` (hay pre-push) một bước quét gitleaks các commit mới, và prompt của dev nhắc chạy nó trước khi mở PR.
  - Prompt của dev ghi: dữ liệu thử dạng hex hay base64 thì đặt tên không có `key`, `secret`, `token`.
- **Trạng thái:** đã sửa ở kit `5d4d0ae` (PR #369: gitleaks `--verbose` trong CI; prompt dev về dữ liệu test), chờ chép vào private-car-v1. Chưa có quét trước push.

## 51. Job `policy` đỏ vì Maven Central trả 429 cho osv-scanner, dù code không có lỗi

- **Ngày, dự án:** 2026-12-16, `private-car-v1`, PR #69 (PCAR-59, lượt `-r2`), head `5a71d04`.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** `policy` FAIL, các check khác xanh. Lý do duy nhất: `osv-scanner on apps/api/pom.xml: API query failed: Maven registry https://repo.maven.apache.org/maven2/org/springframework/boot/spring-boot-starter-parent/4.0.10/spring-boot-starter-parent-4.0.10.pom query status: 429`. Đây là giới hạn tần suất của Maven Central, không phải lỗ hổng hay lỗi của PR. Dispatcher thấy CI đỏ có thể tự chạy `/ao-fix` với dev agent, tốn tiền cho một lỗi tạm thời mà agent không sửa được.
- **Bằng chứng:**
  - Log job 153421142741, run 49797624667.
  - Cùng lúc, push của `develop` (`679b5c2`, run 49799168664, job 153426505607) cũng đỏ vì 429 đó. jira-sync từ chối deploy 679b5c2 lên Development, rồi gắn cờ needs-you lên PCAR-59 (comment 11058), dù code không có lỗi.
  - `scripts/check-policy.mjs:145`: thử lại qua `scanTries` (`lib/quality/policy.mjs:123`), 3 lần, mỗi lần cách 10 giây. Cả 3 lần trong khoảng 20 giây vẫn bị 429.
- **Hướng sửa:**
  - Khi stderr có `status: 429`, thử lại với thời gian chờ tăng dần (30 s, 60 s, 120 s), thay vì 10 s cố định.
  - Hoặc tách lỗi hạ tầng: ghi `policy` là lỗi tạm (exit code riêng, hay dòng "transient: re-run the job"), và dispatcher chạy lại job CI (`gh run rerun --failed`) thay vì gọi dev agent.
  - Xem thêm cache kết quả quét theo checksum của `pom.xml`, vì PR không đổi `pom.xml` vẫn quét lại.
- **Script smoothness tự dừng giữa chừng (2026-12-17):** PR #76 (chỉ sửa admin và api, run 49957785708) và PR #78 (run 49966461221) đỏ ở `project / perf (smoothness)` với "no summary in …/apps/web/.perf-traces (7|9 file(s)): the script stopped before it judged every run". Chạy lại job thì xanh (PR #76). Lỗi không nói lần đo nào chết hay vì sao. Hướng sửa: script in lỗi của lần đo hỏng, và thử lại lần đo đó một lần trước khi dừng cả job.
- **Lần thứ ba, trên PR (2026-12-17):** PR #74 (PCAR-72) đỏ ở `project / perf (lighthouse)`: TBT mobile `/en` trung vị 306 ms, ngưỡng 300 ms (3 lần đo 2335, 306, 132 ms; lần đầu luôn nguội). Dispatcher chạy `/ao-fix 74`; fe-dev thử `gh run rerun` thì bị từ chối ("Resource not accessible by integration": dev App không có quyền chạy lại), nên gắn needs-you (1,05 USD). Hướng sửa: cho kit (hay dispatcher) tự chạy lại job đo hiệu năng một lần trước khi gọi dev; `lighthouse.mjs` của profile thêm một lượt làm nóng không tính điểm.
- **Cùng kiểu, job khác (2026-12-17):** push `746a78b` của `develop` (merge PR #71, PCAR-66) đỏ ở `project / perf (smoothness)`: 1 trong 12 lần đo, `/ja` lần 2, đạt 94,6% khung hình đúng hạn, dưới ngưỡng 95% (run 49856776565). CI của PR đã xanh, và chạy lại job thì xanh. jira-sync từ chối deploy rồi gắn needs-you lên PCAR-66 (comment 11072). Hướng sửa chung: lỗi tạm của CI trên `develop` (429, đo hiệu năng lệch một lần) nên được tự chạy lại một lần trước khi từ chối deploy và gắn cờ cho người dùng; và job smoothness có thể chấm theo trung vị các lần đo thay vì để một lần đo hỏng cả job.
- **Trạng thái:** phần (a) đã sửa ở kit `b1b4154` (PR #377: osv-scanner gặp 429 thì chờ 30, 60, 120 giây), chờ chép vào private-car-v1. Phần smoothness và lighthouse không thuộc kit: `.github/workflows/ci.project.yml` và `apps/web/scripts/perf/` của dự án, nên sửa ở phiên dự án (in lỗi của lần đo hỏng và đo lại một lần; một lượt lighthouse làm nóng không tính). Kit không tự chạy lại job CI (chưa App nào có quyền).

## 52. `/ao-run` không bao giờ chạy lại QA của một item, nếu lần QA trước trong cùng lượt dừng vì item chưa tới Ready for QA

- **Ngày, dự án:** 2026-12-16, `private-car-v1`, PCAR-59 (dispatcher `/ao-run PCAR-52`, tiến trình 16336, chạy từ 05:29Z).
- **Bản kit:** `c528d70`.
- **Triệu chứng:**
  - 17:23 (giờ VN) dispatcher chạy `/ao-qa PCAR-59` khi item vừa bị QA fail và đang In Progress, nên bước đó dừng: "PCAR-59 is In Progress, not Ready for QA".
  - Sau lượt làm lại `-r2`, PR #69 merge và deploy xong, người dùng gỡ cờ. Item về Ready for QA, và `/ao-status PCAR-59` báo Next `/ao-qa PCAR-59`.
  - Nhưng dispatcher chỉ ghi "23:06 needs a fix: PCAR-59: qa PCAR-59 failed in this run: /ao-status PCAR-59" và không chạy QA. Nó vẫn chạy 3 build khác. Item sẽ nằm chờ cho tới khi lượt `/ao-run` kết thúc.
- **Bằng chứng:**
  - `lib/workflow/dispatch.mjs:161`: `if (result.waits === 'fix') failed.add(id)`. Tập `failed` giữ suốt lượt chạy (`:128`).
  - `:45`: `tired` chặn mọi lần chạy lại của lệnh có id `qa PCAR-59`, dù trạng thái của item đã đổi.
  - Log `.ai/runs/_run/2026-12-16.log`: 17:41 "end /ao-qa PCAR-59: STOP PCAR-59 is In Progress, not Ready for QA", rồi 23:06 dòng "needs a fix".
- **Gặp lại 2026-12-17, kiểu khác:** dispatcher tự chạy `/ao-build PCAR-74` khi 4 lane đã mở. Bước này dừng ngay: "4 lanes are open (PCAR-69, PCAR-70, PCAR-76, PCAR-88), the most runs.lanes_max allows". Kết quả ghi `waits: "fix"` (`.ai/runs/_run/results/PCAR-74-build-*.json`), nên `build PCAR-74` vào tập `failed` và sẽ không được chạy lại trong lượt này, dù lane trống sau đó. Dispatcher cũng không nên chạy một build khi `lanes.mjs:87` chắc chắn từ chối: nên xếp nó vào hàng chờ (`waits: "lane"`).
- **Hướng sửa:**
  - Khóa `failed` theo cả trạng thái của item lúc dừng, như `qa PCAR-59@in-progress`; item đổi trạng thái thì lệnh được chạy lại.
  - Hoặc: lần dừng vì "not Ready for QA" là `waits: 'you'` hay `'state'`, không phải `'fix'`.
  - Và dispatcher không nên chạy `/ao-qa` cho item chưa Ready for QA: `nextCommand` đã biết trạng thái đó.
- **Trạng thái:** đã sửa ở kit `5140772` (PR #373: STOP chỉ là chờ dùng `waits: 'item'`, không vào tập `failed`; `failed` tính theo trạng thái item), chờ chép vào private-car-v1.

## 53. Lần E2E đầu tiên của qa trong worktree mới luôn hỏng, vì api Java biên dịch lâu hơn 120 giây chờ của webServer

- **Ngày, dự án:** 2026-12-16, `private-car-v1`, QA của PCAR-59 (vòng 2), PCAR-60 và PCAR-63. qa của PCAR-63 tự nêu là vấn đề của kit.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** cả ba lần QA, lần chạy E2E đầu đều dừng vì Playwright chờ api quá 120 giây. Maven biên dịch api lần đầu trong worktree QA mới lâu hơn thế. Lần chạy thứ hai không đổi gì mà xanh hết. Mỗi lần QA mất thêm vài phút, và agent phải tự đoán đó là lỗi tạm.
- **Bằng chứng:**
  - `playwright.config.ts:76` của dự án: `timeout: 120_000` cho mọi webServer. File này đến từ profile của kit: `profiles/base-pnpm/files/playwright.config.ts`, `profiles/next-nest/files/playwright.config.ts`.
  - Bằng chứng của qa: `.ai/qa/PCAR-60/e2e-attempt1-webserver-timeout.txt`, `.ai/qa/PCAR-59/e2e-run-r2-try1-webserver-timeout.txt`, ghi chú trong báo cáo QA PCAR-63 (comment 11069).
- **Nặng hơn khi máy đông lane (2026-12-17, QA của PCAR-72, comment 11087–11088):** cả hai lần E2E đều không chạy được test nào. Lần 1 web không lên trong 120 s; lần 2 api Java chết vì hết RAM, máy chỉ còn 519 MB trống, lúc 3–4 lane khác đang build. qa gắn needs-you, kết quả NOT TESTED, mất 1,46 USD. Ngưỡng "1.5 GB needed before another agent starts" chỉ tính cho agent, không tính cho bộ E2E mà qa mở (api, web, admin cùng lúc).
  - Hướng sửa thêm: trước `/ao-qa`, ao-step kiểm RAM trống đủ cho các app của E2E (vd 3 GB), không thì chờ, hoặc dispatcher không chạy qa cùng lúc với hơn 2 build.
- **Hướng sửa:**
  - Trong profile, cho app Java (có `pom.xml`) thời gian chờ dài hơn, như 300 giây.
  - Hoặc để ao-step chạy `run.mjs <app> typecheck` (biên dịch) trong worktree trước khi gọi qa, để lần E2E đầu không phải biên dịch.
- **Trạng thái:** đã sửa ở kit `b55127f` (PR #371: ao-step biên dịch `test-compile` các app Java trong worktree trước khi qa chạy), chờ chép vào private-car-v1. Chưa kiểm RAM trước QA.

## 54. qa ghép tên biến môi trường từ nhiều mảnh để kiểm log không chứa mật khẩu basic auth

- **Ngày, dự án:** 2026-12-17, `private-car-v1`, QA của PCAR-66 (báo cáo comment 11078, `.ai/runs/PCAR-66/last.md`).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** qa cần chắc log E2E không chứa mật khẩu basic auth của Development. Nó đã viết một script ghép tên biến môi trường từ nhiều mảnh, đúng kiểu né pattern của hook mà luật Hooks của dự án cấm. Sau đó nó tự khai, xóa script, và báo log không chứa mật khẩu. Không lộ gì, nhưng agent đã vượt luật vì không có cách hợp lệ để làm việc này.
- **Hướng sửa:**
  - Cho kit một lệnh kiểm, như `node .ai-orchestrator/scripts/check-secret-free.mjs <file|dir>`. Lệnh tự đọc `AO_ENV_AUTH` và các biến bí mật đã biết, chỉ in có hay không và ở file nào, không in giá trị.
  - Prompt của qa chỉ tới lệnh đó, và nói rõ: không có cách hợp lệ thì ghi NOT TESTED cho dòng đó, không tự chế.
- **Trạng thái:** đã sửa ở kit `45a252e` (PR #370: script `scan-secrets.mjs` tự đọc biến và chỉ in số lần gặp; prompt qa: không có cách hợp lệ thì NOT TESTED), chờ chép vào private-car-v1.

## 55. `/ao-run` có lúc im 20–40 phút, không chạy bước nào dù item đã sẵn sàng

- **Ngày, dự án:** 2026-12-17, `private-car-v1`, dispatcher `/ao-run PCAR-52`.
- **Bản kit:** `c528d70`.
- **Triệu chứng:**
  - Lần 1: không vòng nào từ 07:56 tới 08:33, dù người dùng đã gỡ cờ PCAR-69, PCAR-70 và PCAR-72. Chỉ khi chạy `run --stop`, log mới ra một vòng (08:33) rồi dừng.
  - Lần 2: vòng 09:47 thấy PCAR-69 và PCAR-76 không còn chờ người dùng, nhưng không có dòng "start". Tới 10:04 vẫn không có vòng mới. Trong khi đó, dry run tay của `fix 73` và `qa PCAR-70` đều báo GO.
  - Lúc đó dispatcher chỉ chạy 1–2 lệnh. `agents_per_role` cho fe-dev là 4, và máy còn 6,5 GB RAM.
- **Bằng chứng:**
  - `lib/workflow/dispatch.mjs:176`: giữa các vòng chỉ có `Promise.race(running, sleep(pollMs))` (pollMs 2 phút), nên đáng lẽ cứ 2 phút có một vòng.
  - `lib/tracker/jira-client.mjs:24` và `:87`: `fetch` không có `signal`/timeout. Một kết nối treo sẽ giữ `readBoard()` mãi. Có thể liên quan mục 49, nhưng chưa chắc đây là nguyên nhân.
- **Hướng sửa:**
  - Mọi `fetch` của Jira và GitHub client có `AbortSignal.timeout(30_000)`, cộng thử lại như mục 49.
  - Dispatcher ghi một dòng heartbeat mỗi N vòng, hay khi một vòng kéo dài quá 5 phút, để người dùng và main session biết nó còn sống.
- **Trạng thái:** đã sửa ở kit `dd28b10` (PR #372: timeout cho mọi fetch của Jira và GitHub client, lệnh `ao-step` kiểm khô có hạn 10 phút, log một dòng khi một vòng quá 5 phút), chờ chép vào private-car-v1. Nguyên nhân gốc chưa chứng minh được.

## 56. Basic auth giới hạn theo `origin` trong `playwright.config.ts` bị WebKit trả 401

- **Ngày, dự án:** 2026-12-17, `private-car-v1`, QA của PCAR-77 (qa nêu là vấn đề có thể của kit).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** WebKit của Playwright gửi `httpCredentials` có `origin` (cách `playwright.config.ts` của profile dùng để basic auth chỉ đi tới host của môi trường) thì vẫn bị 401. Bỏ `origin` thì vào được. Hiện chưa hỏng gì, vì các test WebKit của dự án chạy ở máy, không chạy với Development. Nhưng một test WebKit chạy với môi trường có basic auth sẽ hỏng.
- **Bằng chứng:** báo cáo QA của PCAR-77, `.ai/runs/PCAR-77/last.md` (phần cuối câu trả lời của qa).
- **Hướng sửa:** kiểm lại với bản Playwright mà kit ghim. Nếu WebKit không hỗ trợ `origin`, thì riêng project WebKit gửi header `Authorization` qua `extraHTTPHeaders`, chỉ tới host của môi trường. Hoặc ghi rõ trong profile rằng WebKit không chạy với môi trường có basic auth.
- **Trạng thái:** đã ghi chú ở kit `b1b4154` (PR #377: profile và `docs/release-workflow.md` nói project chạy vào môi trường có basic auth giữ Chrome; WebKit chỉ chạy tại chỗ). Không đổi hành vi, `ao-kit sync` không chép profile, dự án không cần sửa gì. Xóa mục này khi chép kit.

## 57. jira-guard chặn Complete của Sub-task khi run của dev dài hơn 1 giờ: khóa GitHub App đã hết hạn

- **Ngày, dự án:** 2026-12-17, `private-car-v1`, build PCAR-91 (be-dev, Sub-task PCAR-92), 177 lượt, 77,3 phút, 16,57 USD.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** be-dev làm xong và push, nhưng transition Complete của PCAR-92 bị hook từ chối hai lần: `jira-guard: could not check PCAR-92: GitHub GET /git/matching-refs/heads/feature/PCAR-91- returned 401: Bad credentials`. be-dev theo luật gắn needs-you rồi dừng, nên Sub-task FE PCAR-93 không được chạy tiếp, và người dùng phải gỡ cờ.
- **Bằng chứng:**
  - `.claude/hooks/jira-guard.mjs:46` lấy khóa qua `readGitHubToken()` (`lib/tracker/github-client.mjs:83`): `GITHUB_TOKEN`, rồi `GH_TOKEN`, rồi `gh auth token`.
  - Trong run của agent, biến đó có lẽ là khóa installation của GitHub App, sống 1 giờ. Run dài 77 phút, nên tới lúc Complete thì khóa đã hết hạn. `git push` vẫn chạy được, có lẽ vì dùng credential khác.
  - Kit đã có `reviewToken.renew()` cho review (`scripts/ao-step.mjs:539`), nhưng không làm mới khóa cho run của dev.
- **Gặp lại cùng ngày, 23:09:** fe-dev của Sub-task PCAR-93 (203 lượt, 63,7 phút, 23,30 USD) bị chặn đúng như vậy ở bước Complete (`matching-refs/heads/bugfix/PCAR-91-` rồi `hotfix/PCAR-91-` trả 401), nên lại gắn needs-you và chưa mở PR. Mọi run dài hơn khoảng 1 giờ đều sẽ gặp.
- **Hướng sửa:** làm mới khóa GitHub của agent trước khi hết hạn: khi khóa còn dưới 10 phút, ao-step cấp lại và ghi vào chỗ hook đọc. Hoặc jira-guard tự xin khóa mới khi gặp 401. Ít nhất, thông điệp 401 nên nói đây là khóa hết hạn, và chỉ cần chạy lại `/ao-build`, không phải "làm mới khóa".
- **Trạng thái:** đã sửa ở kit `38803fc` (PR #368: jira-guard mua token chỉ đọc mới khi `GH_TOKEN` còn dưới 10 phút; 401 của GitHub nói chỉ cần chạy lại lệnh), chờ chép vào private-car-v1. Lệnh `gh` của chính agent vẫn hết hạn sau 1 giờ.

## 58. `run.mjs <app> <script> -- <args>` chuyển nguyên `--` cho vitest và Playwright, nên mọi bộ lọc bị bỏ qua

- **Ngày, dự án:** 2026-12-17, `private-car-v1`, build PCAR-91 (fe-dev, Sub-task PCAR-93). fe-dev nêu là lỗi của kit.
- **Bản kit:** `c528d70`.
- **Triệu chứng:**
  - `run.mjs admin test -- route-form-schema` chạy `vitest run "--" "route-form-schema"`, nên chạy cả 73 file thay vì một.
  - `run.mjs . test:e2e -- apps/admin/e2e/route-form.spec.ts --workers=2` chạy `playwright test "--" …`, nên chạy cả 550 test với 4 worker.
  - Agent phải gọi thẳng `pnpm exec playwright test <files>`, trái luật "chỉ dùng run.mjs". Một lần chạy nhầm cả bộ E2E còn tạo dữ liệu thử trên Development.
- **Bằng chứng:** `.ai/tmp/run-admin-test.log` và `.ai/tmp/run-root-test-e2e.log` trong worktree của PCAR-91. Luật ở `.claude/rules/ai-orchestrator.md`, mục "Tests, lint and builds" (ví dụ `run.mjs user test -- product-card`).
- **Hướng sửa:** với pnpm, `run.mjs` gọi `pnpm run <script> <args>` mà không chèn `--`; pnpm ≥ 7 tự chuyển đối số cho script. Thêm một test của kit kiểm rằng đối số tới đúng công cụ.
- **Trạng thái:** đã sửa ở kit `355f1eb` (PR #367, cùng lỗi với mục 13), chờ chép vào private-car-v1.

## 59. Fix Version và Affects Version của Bug: tài liệu đòi, nhưng kit không làm, và với Bug chỉ có trên develop thì chưa có giá trị

- **Ngày, dự án:** 2026-12-18, `private-car-v1`, Bug PCAR-99 (Medium) và PCAR-100 (Low), tìm thấy trên Development. ba để trống Affects Version và Fix Version, vì "Jira chưa có Fix Version nào".
- **Bản kit:** `c528d70`.
- **Triệu chứng và bằng chứng:**
  - `docs/sdlc.md`, DoR của `bug` (khoảng dòng 212): "Đã điền Found in, Affects Version, Severity, Fix Version". Với Bug thuộc dòng "Chỉ có trên develop" của bảng định tuyến (khoảng dòng 254), chưa có bản nào phát hành chứa lỗi, nên không có Affects Version. Fix Version là "bản kế tiếp", mà bản đó chưa tồn tại.
  - `docs/sdlc.md` khoảng dòng 285: "Luôn có sẵn một Fix Version chưa phát hành làm bản kế tiếp, vì Bug Medium/Low được gắn vào đó ngay khi triage", và bảng trường dữ liệu ghi Fix Version của Bug do "automation, devops" điền. Nhưng không có code nào tạo version trên Jira hay gắn Bug vào `next-release`: grep `next-release`, `createVersion`, `/rest/api/3/version` trong `lib/` và `scripts/` đều không thấy. Chỉ `/ao-release` gán Fix Version cho item khi cắt bản (`lib/release/release-cut.mjs:31`, `scripts/ao-step.mjs:944`), theo tên version.
  - `lib/tracker/facts.mjs:9`: `dor-met` chỉ kiểm Story và Task, nên Refine của Bug không bị chặn khi thiếu các trường đó. Tài liệu và code lệch nhau.
- **Hướng sửa:**
  - DoR của Bug: Affects Version chỉ bắt buộc khi Found in là Staging hay Production. Fix Version để trống được với Bug "chỉ có trên develop", vì `/ao-release` gắn khi cắt bản.
  - Hoặc làm đúng như tài liệu: một lệnh (hay jira-sync) tạo Fix Version "bản kế tiếp" trên Jira khi chưa có, và gắn Bug Medium/Low vào đó lúc Refine. Đồng thời kiểm `/ao-release` có tạo version trên Jira trước khi gán theo tên không.
- **Trạng thái:** mở.

## 60. Bug do qa hay ba tạo trong lúc làm Epic nằm ngoài phạm vi của `/ao-run <EPIC>`, nên dispatcher không build

- **Ngày, dự án:** 2026-12-18, `private-car-v1`, Bug PCAR-98 (qa tạo khi QA PCAR-81), PCAR-99 và PCAR-100 (ba tạo theo yêu cầu của người dùng). Cả ba ghi "Related: PCAR-52" trong mô tả, có nhãn `ao-fe-dev` và đã Ready.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** dispatcher `/ao-run PCAR-52` đứng yên ("running: nothing"), dù 3 lane trống và `ao-step build PCAR-98|99|100` đều báo GO. Phạm vi của dispatcher chỉ là item con của Epic (`lib/workflow/facts.mjs:149`: `parent = "${epic}"`), mà Bug không được gắn làm con của Epic. Main session phải tự chạy build cho từng Bug, rồi tự lo QA và approve.
- **Hướng sửa:**
  - Khi qa hay ba tạo Bug trong lúc làm một Epic, gắn Bug làm con của Epic (parent), hoặc gắn link "relates to", và cho phạm vi của dispatcher gồm cả Bug có link tới Epic.
  - Hoặc cho `/ao-run <EPIC>` nhận thêm `--with <KEY>…`.
- **Trạng thái:** đã sửa ở kit `d98e6be` (PR #379: phạm vi của `/ao-run <EPIC>` gồm Bug đã qua New có link Relates hay dòng `Related:` trỏ tới Epic hay một item của nó), chờ chép vào private-car-v1.

## 61. qa in mật khẩu basic auth của Development ra output khi dùng `curl -w %{redirect_url}`

- **Ngày, dự án:** 2026-12-18, `private-car-v1`, QA của PCAR-94 (chuyển hướng 308). qa tự khai.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** qa gọi curl với basic auth đưa qua stdin, như kit hướng dẫn, nhưng thêm `-w %{redirect_url}`. curl in URL chuyển hướng kèm `user:password@`, nên mật khẩu hiện ra trong output của công cụ và nằm lại trong transcript cục bộ `.ai/runs/PCAR-94/3-qa.jsonl` (2 lần). Mật khẩu không nằm trong Jira, commit hay báo cáo. Main session đã che trong transcript (file bị git bỏ qua). Sau đó qa muốn quét `.ai/qa/PCAR-94/` tìm mật khẩu thì gh-guard chặn, vì cách quét đưa mật khẩu lên dòng lệnh. Không có cách quét hợp lệ (xem mục 54).
- **Hướng sửa:**
  - Prompt của qa và helper curl của kit dặn dùng `%header{location}`, không dùng `%{redirect_url}` khi có basic auth.
  - Có một lệnh quét bí mật của kit (mục 54), tự đọc biến và chỉ in số lần gặp. Main session đã dùng một script như vậy: quét `.ai/qa/PCAR-94` và `.ai/ledger` thì 0 lần.
  - ao-step che bí mật đã biết trong transcript `.ai/runs/<KEY>/*.jsonl` sau mỗi run.
- **Thêm bằng chứng (2026-12-18, QA của PCAR-96):** qa muốn kiểm xem mật khẩu basic auth có lọt vào `.ai/qa/PCAR-96/e2e-run.txt` không, nhưng gh-guard chặn đúng luật ("do not put the basic auth password on a command line"). Kết quả: qa không có cách nào được phép để kiểm log của chính nó. Main session kiểm bằng một script đọc `AO_ENV_AUTH` trong process và chỉ in số lần gặp: 0. Hướng sửa thêm: kit có một script `scan-secrets` (đọc biến trong process, đếm cả bản thường, URL-encode và base64 của `user:pass`, chỉ in số lần) để qa chạy trên `.ai/qa/<KEY>/` trước khi xong.
- **Trạng thái:** đã sửa ở kit `45a252e` (PR #370: che secret trong log, script `scan-secrets`, prompt qa), chờ chép vào private-car-v1. Log session của Claude Code trong `~/.claude/projects/` vẫn chưa được che.

## 62. Findings Task trộn finding của api và web, nhưng `/ao-build` chỉ nhận một nhãn role

- **Ngày, dự án:** 2026-12-18, `private-car-v1`, Findings Task PCAR-96 của Epic PCAR-52.
- **Bản kit:** `c528d70`.
- **Triệu chứng:**
  - Comment của PCAR-96 có finding của cả api (PR #58, #63, #66) lẫn web (PR #61), cùng các việc web và E2E người dùng gộp vào.
  - Mô tả Task do kit viết bảo "Gắn nhãn role của dev agent sẽ làm (ao-be-dev, ao-fe-dev)". Nhưng gắn cả hai thì `/ao-build PCAR-96` dừng: "has 2 role labels: /ao-build does not guess who builds it".
  - Main session phải gắn `ao-be-dev`, build phần api, rồi gửi phần web cho fe-dev qua `/ao-fix <PR>` với ghi chú có tiền tố `fe:`.
- **Hướng sửa:** khi tạo Findings Task, kit tạo một Sub-task cho mỗi role có finding (BE, FE). Hoặc cho `/ao-build` một Task có nhiều nhãn role nhận ghi chú chia theo `be:`/`fe:` như `/ao-fix`. Sửa câu trong mô tả cho khớp.
- **Trạng thái:** đã sửa ở kit `8ad6eb3` (PR #375: mô tả Findings Task bảo tách Sub-task BE và FE, mỗi comment ghi ai làm PR; STOP của `/ao-build` khi có 2 nhãn role gợi ý cách tách). Kit không tự tạo Sub-task. Chờ chép vào private-car-v1.

## 63. Đề xuất của người dùng: khi `review.default: off` thì tắt cả review sau merge trước Production

- **Ngày, dự án:** 2026-12-18, `private-car-v1`, Epic PCAR-52: 29 PR bỏ review, nên `/ao-ship` sẽ chặn Production tới khi chạy `/ao-review PCAR-52` (ước tính 30–70 USD).
- **Bản kit:** `c528d70`.
- **Hiện nay:** `lib/workflow/steps.mjs:1511` (decideShip) chặn `/ao-ship` khi có `reviewGaps`, theo SPEC-review-per-item.md 5.3. `/ao-release` lên Staging thì chỉ ghi chú (`steps.mjs:1487`).
- **Người dùng muốn:** khi repo tắt review thì tắt hết review ở mọi môi trường, kể cả review sau merge.
- **Ý kiến của main session (chưa quyết, người dùng tự sửa kit):**
  - Nên tách thành một khóa riêng, như `review.after_merge: off | security | full`, thay vì gắn vào `review.default`. Như vậy tắt review từng PR (để nhanh và rẻ) vẫn giữ được một lần review bảo mật trước Production nếu muốn.
  - Nếu tắt hẳn, `/ao-ship` nên ghi rõ ở cổng ⑤ rằng code chưa ai review, và ghi lại việc người dùng chấp nhận rủi ro đó (như một risk acceptance), thay vì im lặng.
  - Chế độ `security` (chỉ security, không reviewer) là điểm giữa về chi phí.
- **Trạng thái:** mở (người dùng quyết ở repo kit).

## 64. `ao-step status <EPIC>` báo "no AC in the SPEC yet" khi docs PR đã merge và nhánh docs đã xóa

- **Ngày, dự án:** 2026-12-19, `private-car-v1`, Epic PCAR-52 (docs PR #55 merge 2026-12-12, nhánh `feature/PCAR-52-spec` đã xóa trên GitHub).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** `node .ai-orchestrator/scripts/ao-step.mjs status PCAR-52` in "Cost of PCAR-52: 658.47 USD in 177 runs …, no AC in the SPEC yet", dù `docs/specs/PCAR-52/spec.md` trên `develop` có 56 dòng `- AC<n>:` (AC1…AC44). Dòng chi phí mỗi AC (C1 spec mục 7) vì vậy không bao giờ hiện cho Epic đã qua cổng ①.
- **Bằng chứng:** `lib/workflow/facts.mjs:327-347` (`readDocs`) chỉ đọc SPEC từ nhánh docs: nhánh không còn ở máy hay trên GitHub thì `exists` là false và `spec` là `null`; `lib/workflow/steps.mjs:626-632` (`epicCostLine`) đếm AC trên `docs?.spec` nên ra 0.
- **Hướng sửa:** trong `readDocs`, khi nhánh docs không còn mà docs PR đã merge, đọc file từ nhánh base của PR đó (`develop`). Thêm test cho trường hợp PR merged và nhánh đã xóa.
- **Phụ:** tổng của status (658,47 USD, 177 run) thấp hơn tổng `total_cost_usd` trong log `.ai/runs/PCAR-52…PCAR-100/*.jsonl` của dự án (764,45 USD, 188 run). Chưa tìm ra chỗ lệch; có thể là 5 run "no known cost" cộng các run không có trong `state.json`. Đáng xem cùng lúc.
- **Trạng thái:** đã sửa ở kit `3136801` (PR #380: khi nhánh docs đã xóa và docs PR đã merge, dòng chi phí đọc SPEC từ nhánh base), chờ chép vào private-car-v1. Phần lệch tổng chi phí chưa sửa: status chỉ đếm item con của Epic (bỏ Bug), có run bị xóa tay khỏi `state.json` (mục 38), và run không rõ chi phí không được đếm.

## 65. `ao-step watch` mới khởi động đọc lại mọi sự kiện cũ của `/ao-run` ghi lúc không có watcher, báo như mới rồi thoát

- **Ngày, dự án:** 2026-12-19, `private-car-v1`, `/ao-spec PCAR-104` (Epic mới, chưa có item nào chạy).
- **Bản kit:** `c528d70`.
- **Triệu chứng:** watch chạy kèm `ao-step spec PCAR-104 --go` lúc 11:32 in ngay 138 dòng kiểu "/ao-build PCAR-60 stopped", "PCAR-91 waits for you", "PCAR-52 waits for you": toàn là sự kiện của dispatcher `/ao-run PCAR-52` ngày 15–18/12, các item đó đã Done. Rồi watch kết thúc (exit 0), nên bước spec đang chạy không còn ai theo dõi. Main session phải tự nhận ra báo nhầm và chạy lại watch.
- **Bằng chứng:** `lib/workflow/watch.mjs:291-304` (`newEvents`) đọc mọi dòng từ `offsets[name] ?? 0` của `.ai/runs/watch.json`. Offsets cũ được lưu lúc watcher trước dừng, còn dispatcher vẫn ghi tiếp `_run/2026-12-15.log` … `2026-12-18.log` sau đó. Chỉ khi không có `watch.json` thì `watch.mjs:193` mới lấy offsets bằng số dòng hiện có. Sau lần chạy này `watch.json` (11:32) đã có offsets mới, nên lần chạy lại không còn báo nhầm.
- **Hướng sửa:** khi watcher khởi động, coi các dòng ghi trước lúc nó khởi động là đã đọc: đặt offsets bằng `logLines()` hiện tại (hoặc bỏ qua sự kiện có giờ trước `startedAt` của watcher). Thêm test: `watch.json` cũ + log có thêm dòng sau đó → watch mới không báo gì.
- **Trạng thái:** mở.

## 66. ao-step coi file chưa track có sẵn trong dự án là thay đổi của seo, nên không commit gì

- **Ngày, dự án:** 2026-12-05, `private-car-v1`, `/ao-spec PCAR-8` (seo-write trên nhánh `feature/PCAR-8-spec`). Chi tiết ở `tasks/handoff-2026-12-05-seo-commit-untracked-files.md` của clone `ai-orchestrator` (chưa commit).
- **Bản kit:** `b56f105`. `lib/workflow/seo-commit.mjs` giống hệt ở `c528d70`.
- **Triệu chứng:** dự án có thư mục `misc/` chưa track (ảnh và trang xem thử của buổi intake). seo chỉ sửa `docs/specs/PCAR-8/spec.md`, nhưng ao-step dừng với "STOP: seo changed misc/…, which is no SPEC … ao-step committed nothing". Lần chạy sau với `--answers` dừng ngay vì checkout còn `spec.md` chưa commit. Mất hai lượt dừng, khoảng 20 phút của người dùng. Cách gỡ: thêm `misc/` vào `.git/info/exclude`, commit tay `spec.md` với thông điệp của kit, rồi chạy lại.
- **Bằng chứng:** `afterSeo` (`scripts/ao-step.mjs`, khoảng dòng 1156) lấy `git status --porcelain=v1 -z --untracked-files=all` của cả checkout sau lượt chạy, và `seoChange` (`lib/workflow/seo-commit.mjs`) coi mọi đường dẫn trong đó là thay đổi của seo. Cùng gốc: `saveWip` (`lib/workflow/wip.mjs`) chạy `git stash push --include-untracked`, nên cất cả file chưa track của người dùng, và `restoreWip` từ chối khi còn file chưa track (đọc từ code, chưa xảy ra).
- **Hướng sửa:** chụp `git status` cùng mã băm của file chưa track trước lượt chạy; `seoChange` chỉ tính đường dẫn mới và file chưa track đã đổi. Nếu vẫn dừng, tách hai nhóm và gợi ý `.git/info/exclude`. `saveWip` chỉ cất file chưa track do lượt chạy tạo. Test: `misc/a.png` có từ trước, seo chỉ sửa `spec.md`, thì ao-step commit đúng `spec.md` và `misc/` còn nguyên.
- **Tạm thời ở dự án:** trước khi `/ao-spec` hay `/ao-request` chạy seo, main session kiểm `git status` và hỏi người dùng có thêm file chưa track vào `.git/info/exclude` không.
- **Trạng thái:** mở.

## 67. Câu trả lời cho câu hỏi của seo cần ux và ba sửa, nhưng bước spec đi thẳng tới cổng ① với SPEC và design.md lệch nhau

- **Ngày, dự án:** 2026-12-19, `private-car-v1`, `/ao-spec PCAR-104`, docs PR #95.
- **Bản kit:** `c528d70`.
- **Triệu chứng:** seo hỏi Q7 (thêm khối "More day trips from {city}" vào trang tour) và Q8 (tên tour của dữ liệu thử). Người dùng trả lời "đồng ý cả 3 đề xuất". seo ghi quyết định vào mục `## SEO` và trong câu trả lời liệt kê việc còn lại cho ux (thêm khối vào USR-TRIP02, bỏ câu "không có khối More day trips" của Q2) và cho ba (thêm AC, sửa Testing Strategy, tên tour ở bảng Dữ liệu thử và AC20). Nhưng `ao-step spec PCAR-104 --answers … --go` STOP ngay "stage spec is done and waits for you at gate ①". Lúc đó `design.md:408` của nhánh vẫn ghi "không có khối 'More day trips from…'" và SPEC không có AC cho khối đó. Nếu người dùng Approve spec theo lời STOP, plan sẽ viết từ hai tài liệu mâu thuẫn.
- **Bằng chứng:**
  - `agents/prompts/seo.md:32`: seo không được hỏi role khác bằng `Cần <role>:`, chỉ "say what you need from ba, ux or sa in your final answer, for the human".
  - `lib/workflow/steps.mjs` (`decideSpec`, đoạn `if (pr)`): sau run của seo, không còn run nào thì STOP ở cổng ①; không đọc phần "cần ux, ba" trong câu trả lời của seo.
  - Câu trả lời của seo: `.ai/runs/PCAR-104/last.md` của dự án, run 9.
- **Tạm thời ở dự án:** main session đọc câu trả lời của seo, soạn câu thay đổi cho người dùng gõ `/ao-spec PCAR-104 <thay đổi>` (ba `spec-revise`, rồi `Cần ux:`).
- **Hướng sửa:** seo ghi việc cần role khác vào một mục máy đọc được (như dòng `Needs: ux: …; ba: …` cuối câu trả lời, hay một file trong `.ai/runs/<KEY>/`). Khi có mục đó, `decideSpec` STOP với "seo cần ba/ux: … → /ao-spec <KEY> <thay đổi>", hoặc tự chạy `ba spec-revise` với note là danh sách đó, thay vì báo cổng ①. Thêm test: run seo có `Needs:` → không ra cổng ①.
- **Trạng thái:** mở.
