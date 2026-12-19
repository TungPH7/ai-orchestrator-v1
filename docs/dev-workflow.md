# Dev workflow: các lệnh `/ao-*` của vòng trong

> **Spec:** [SPEC-dev-workflow.md](../SPEC-dev-workflow.md), và [SPEC-human-loop.md](../SPEC-human-loop.md) cho `/ao-intake`, `/ao-request` và phần sửa SPEC, plan trước cổng. Tài liệu này dành cho bạn. Nó trả lời bốn câu hỏi: gõ lệnh nào để đưa một Epic từ mô tả sơ khai tới merge vào `develop`, lệnh dừng khi nào, đọc kết quả ở đâu, và làm gì khi một lượt chạy bị ngắt. Số đo lấy từ Epic thử DEMO-20 trên `ao-pilot`, ghi trong [tasks/archive/dev-workflow/verification.md](../tasks/archive/dev-workflow/verification.md) (T17, T18).

## Các lệnh

Mỗi lệnh là một skill của Claude Code trong `.claude/skills/ao-*/`. Mỗi lệnh chạy theo hai bước:

1. Dòng kiểm chạy `node .ai-orchestrator/scripts/ao-step.mjs <lệnh> <đối số>`. Dòng này chỉ đọc Jira, GitHub và `.ai/`, rồi in `GO` kèm các lượt agent sẽ chạy, hoặc `STOP` kèm lý do và việc cần làm.
2. Khi kết quả là `GO`, Claude chạy cùng lệnh với `--go` ở nền, chờ nó xong, rồi đọc `.ai/runs/<KEY>/last.md` và báo bạn bằng tiếng Việt.

Claude của phiên chính không tự mở agent, cũng không tự sửa Jira hay GitHub. Ngoại lệ duy nhất là `/ao-intake`: phiên chính tạo đúng một item trên Jira, sau khi bạn OK bản nháp.

| Lệnh | Đối số | Agent chạy | Dừng ở |
|---|---|---|---|
| `/ao-status` | Không có, hoặc `<KEY>` | Không | Việc đang chờ bạn, lệnh tiếp theo của từng item, yêu cầu giữa các vai trò, chi phí |
| `/ao-intake` | `<mô tả sơ khai>` | Không. Phiên chính phỏng vấn bạn, phân loại việc, viết bản nháp vào `.ai/intake/` | Item mới ở New: một Epic, một Task hoặc một Bug |
| `/ao-design` | `<KEY>` của Epic, hay Task mang Design System | Không. Phiên chính đọc các artifact Design và Design System mà mô tả item link tới, bằng công cụ Artifact, rồi `design-inbox.mjs` giữ file nguồn, ghi `inbox.yaml` và chụp ảnh từng khung vào `.ai/design-inbox/<KEY>/` ([agents.md](agents.md), mục Đưa thiết kế Claude Design vào repo) | Bảng màn hình và lỗi của hộp thiết kế |
| `/ao-spec` | `<EPIC>` ở Specifying, thêm `[sửa]` khi muốn sửa SPEC, hay `seo` / `no-seo [lý do]` | `ba` viết SPEC, `ux` viết `design.md` khi SPEC có màn hình, `sa` thêm yêu cầu phi chức năng, `ba` push nhánh tài liệu và mở PR tài liệu, rồi `seo` viết mục SEO cho màn hình của app `seo: true` và `ao-step` push lên PR đó. Có `[sửa]` thì `ba` sửa SPEC | Câu hỏi mở, hoặc gate ① `spec-approval` |
| `/ao-plan` | `<EPIC>` ở Planning, thêm `[sửa]` khi muốn sửa plan; rồi lần nữa sau gate ② | `sa` viết plan và ADR, `sa` đánh dấu SPEC và design là Approved, rồi `ba` tạo Story, Task và Sub-task có nhãn. Lượt `ba` hết `max-turns` giữa chừng thì chạy tiếp trong session của nó, tối đa 2 lần, khi lượt trước còn tạo thêm item hay link. Trước gate ②, lệnh kiểm mỗi dòng của Task List có item, item đặt tên đúng dòng của nó, có link Blocks khi plan ghi phụ thuộc, và key đã comment trên Epic; thiếu thì dừng và liệt kê. Có `[sửa]` thì `sa` sửa plan, và `ba` sửa item khi Task List đổi. Lần chạy sau gate ② không chạy agent: `jira-sync` refine các item, `merge-gate` merge PR tài liệu | Câu hỏi mở, item `ba` làm chưa xong, gate ② `plan-approval`, rồi lúc các item sang Ready |
| `/ao-request` | `<KEY>` có yêu cầu `Cần ba:`, `Cần ux:`, `Cần sa:`, `Cần security:` hoặc `Cần seo:` còn mở | Role được nhờ, mỗi yêu cầu một lượt, cũ trước | Hết yêu cầu mở gửi năm role đó |
| `/ao-build` | `<KEY>` của Story, Task hay Bug ở Ready | Dev agent của mỗi Sub-task, BE trước FE, hoặc dev agent theo nhãn vai trò của item. Agent cuối mở PR nháp, kèm ảnh màn hình và mẫu API trong `.ai/runs/<KEY>/preview/`. Effort theo nhãn `ao-effort-*` | PR nháp mở với CI chạy xong, chờ bạn xem trước; hoặc một item mang cờ Needs you |
| `/ao-preview` | `<KEY>` có PR đang mở, thêm `--stop` để tắt | Không. Thư mục dự án chuyển sang nhánh PR, `npm ci` khi lockfile đổi, bật các app của `project.yaml`. Bật `runs.worktrees` thì app chạy từ làn của item, thư mục dự án ở yên `develop` (mục Worktree theo item) | App chạy và in URL; `--stop` tắt app và đưa thư mục về `develop` |
| `/ao-review` | `<PR>` có CI xanh | PR nháp thì một bước script chuyển nó sang sẵn sàng. Rồi `reviewer` và `security`: cùng lúc khi `runs.lanes_max` còn chỗ cho agent thứ hai, mỗi role một worktree và một ledger riêng (C2, [SPEC-c2.md](../SPEC-c2.md) mục 7), nếu không thì lần lượt; theo tầng đường dẫn của PR: `reviewer` ở `high`, lên `xhigh` ở tầng Nguy cấp; `security` ở `high` ở tầng Nhạy cảm, `max` ở tầng Nguy cấp, không chạy ở tầng Thường và Tài liệu ([quality-gates.md](quality-gates.md), mục Review theo tầng đường dẫn). Vòng sau chỉ xem phần mới, ở `high`. Item bỏ review (nhãn `ao-review-skip`, hay `review.default: off` của `project.yaml`): không agent, chỉ đăng dấu vết bỏ review lên head. `/ao-review <EPIC>` hay `/ao-review <KEY>`: review sau merge các PR đã bỏ review ([quality-gates.md](quality-gates.md), mục Bật hay tắt review theo item) | Báo cáo mà PR cần, hay dấu vết bỏ review, đã có trên head, chờ bạn ở gate ③; với review sau merge: Task sửa, dấu trên từng PR, báo cáo trên Jira |
| `/ao-fix` | `<PR> [việc cần sửa]` | `ba` hoặc `sa` khi yêu cầu đổi AC, hợp đồng API hay yêu cầu chung, rồi dev agent sửa. PR đã sẵn sàng thì `reviewer`, và `security` khi tầng đường dẫn đòi, review lại | PR nháp: chờ bạn xem lại. PR sẵn sàng: báo cáo mới trên head, chờ bạn ở gate ③ |
| `/ao-run` | `<EPIC>`, hoặc các `<KEY>` cần chạy (skill nhận tối đa bốn); thêm `--budget <USD>`; `--stop` để dừng | Không tự chạy agent: bộ điều phối mở các lệnh ở trên (`/ao-spec`, `/ao-plan`, `/ao-request`, `/ao-build`, `/ao-review`, `/ao-fix`, `/ao-qa`) như bạn gõ, nhiều lệnh cùng lúc trong `runs.lanes_max` | Mọi item xong; hay không còn gì chạy được sau `runs.idle_hours` (mặc định 8 giờ); hay chạm ngân sách, giới hạn usage, `--stop`; hay đọc board hỏng 5 lần liền |

`/ao-qa`, `/ao-release`, `/ao-ship` và `/ao-rollback` là lệnh của vòng ngoài: xem [release-workflow.md](release-workflow.md).

**`/ao-run`, bộ điều phối** (C2, [SPEC-c2.md](../SPEC-c2.md) mục 5):
- Đây là code thường, không dùng model. Mỗi vòng, nó đọc board (`ao-step status --json`), lấy lệnh kế tiếp của từng item trong phạm vi, hỏi chính `ao-step` lệnh đó có chạy được không (`ao-step <lệnh> <arg> --json`, không chạy agent), rồi mở lệnh thật (`--go`). Việc gần xong được mở trước: QA, review, fix, build, rồi request, plan, spec.
- Phạm vi là một Epic (Epic và các Story, Task, Bug của nó), hoặc các item bạn nêu. Không có chế độ chạy cả dự án.
- Nó dừng ở mọi chỗ dừng có `waits: you` và liệt kê ra: các cổng ①–⑤, Accept, Click, `seo-ok`, cờ Needs you, câu hỏi mở, PR nháp chờ xem trước, chấp nhận một High, và review sau merge của Epic (`/ao-review <EPIC>`, khi mọi item đã xong mà còn PR bỏ review: lượt này tốn tiền nên bạn tự gõ). `/ao-fix` tự chạy chỉ khi báo cáo trên head có Critical hay High. Không bao giờ tự chạy `/ao-design`, `/ao-preview`, `/ao-intake`, `/ao-release`, `/ao-ship`, `/ao-rollback`.
- PR từ fork không bao giờ là PR của item, dù tên nhánh giống: `/ao-status` và bảng của `/ao-run` bỏ nó ra, còn `/ao-review` và `/ao-fix` dừng trên nó (review `shop` PR #80; repo `shop` là public).
- `/ao-spec`, `/ao-plan` và `/ao-request` chạy một mình: bộ điều phối chờ mọi lệnh khác xong, và không mở lệnh mới trong lúc chờ.
- Bạn bấm xong ở Jira hay GitHub thì nó thấy ở vòng sau (tối đa 2 phút) và tự chạy tiếp.
- Ngân sách mỗi lần chạy là `runs.budget_usd` (30 USD), hay `--budget`. Tới mức đó, khi chạm giới hạn usage, hay khi bạn gõ `/ao-run --stop`, nó không mở lệnh mới, chờ các lệnh đang chạy xong, rồi dừng. Một lệnh thất bại (STOP chờ sửa) không được mở lại trong cùng lần chạy, trừ khi item của nó đã sang trạng thái khác; một lệnh đã mở 5 lần trên cùng item mà item không đi tiếp cũng vậy. Lệnh dừng vì chờ item khác (lane đầy, khoá) hay chờ deploy thì chưa chạy gì: nó được mở lại ở vòng sau, không tính là thất bại, không tính vào 5 lần. Lỗi của chính Claude Code (subscription, đăng nhập, mạng; lượt chạy không tốn tiền) không tính là agent hỏng: lệnh dừng như chạm giới hạn usage, và lượt sau chạy lại từ đầu (private-car-v1, `/ao-run PCAR-52`). Board đọc hỏng (mạng, Jira hay GitHub không trả lời) thì nó ghi `board unreadable: …` rồi đọc lại sau 2 phút; hỏng 5 lần liền khi không còn lệnh nào chạy thì nó dừng và ghi lý do. Mỗi lời gọi Jira hay GitHub có hạn 30 giây, lời đọc lỗi mạng hay 429, 5xx được thử lại 3 lần, và một lệnh chạy thử của `ao-step` quá 10 phút bị dừng; vòng nào quá 5 phút thì nó ghi `a round took …` (private-car-v1, `/ao-run PCAR-52`).
- Item có lệnh đang chạy thì không nằm trong danh sách chờ bạn. Item In Review mà PR đã merge thì chờ deploy (`waits: deploy`), không phải "needs a fix": jira-sync chuyển nó sang Ready for QA khi môi trường QA chạy commit merge. PR đóng mà không merge mới là chỗ cần xử lý (T14 của C2).
- Một item có PR nháp chờ bạn xem trước vẫn là việc đang làm của role dev, nên giữ chỗ WIP của role đó. Câu dừng nói rõ item nào giữ chỗ. Xem trước xong thì `/ao-preview` hoặc `/ao-review` nó; muốn hai item cùng role chạy song song thì đặt `runs.agents_per_role`.
- `/ao-fix` gõ tay khi dev agent của PR đang bận thì chờ role đó rảnh (in "Waiting for <role>"), giữ một chỗ trong `runs.lanes_max` trong lúc chờ. `/ao-build` của một role đang bận vẫn dừng ngay, vì WIP của role trên Jira quyết định sau lúc chờ.
- Token đọc của App `ao-review` sống 1 giờ, GitHub không cho đổi. `ao-step` mua token mới sau mỗi lượt agent, và khi token còn dưới 10 phút, nên một lượt build dài hơn 1 giờ không còn làm các lần đọc sau đó trả 401. Một lần đọc GitHub gặp 500, 502, 503, 504 được thử lại ba lần.
- QA tạo worktree tại commit mà môi trường đang chạy. Thư mục dự án chưa có commit đó thì `ao-step` fetch trước.
- Theo dõi `/ao-run` bằng `ao-step status --json`: ngoài `items`, `pulls`, `merged`, nó có `running` (mỗi lệnh đang chạy, slot, lúc bắt đầu, agent có đang chạy không, và `lastLogAt`: lần cuối log agent của item được ghi kể từ khi lệnh bắt đầu) và `dispatcher`. Đừng đoán từ file khoá và thư mục log: thư mục log của item giữ mọi lượt của nó.
- Log: `.ai/runs/_run/<ngày>.log`, mỗi sự kiện một dòng (`start`, `end`, `waiting for you`, `needs a fix`: chỗ cần ai đó xử lý, như Docker chưa chạy); log của từng lệnh ở `.ai/runs/<KEY>/run-<giờ>.log`. `/ao-status` in bộ điều phối đang chạy, chi phí tới lúc đó và các lệnh của nó.
- **Watcher `ao-step watch`** (Phiên 35 · Lượt 39–41). Lệnh của kit chạy nền, nên bạn không thấy log của agent. Watcher là script của máy, không gọi model, nên không tốn token khi mọi thứ ổn:
  - Cứ 2 phút, nó đọc file khoá, log agent và log sự kiện của `/ao-run`. Nó đọc board của space 10 phút một lần, và ngay khi một lệnh kết thúc, vì agent thường gắn cờ lúc lệnh của nó kết thúc.
  - Nó chỉ dừng và báo khi có chuyện mới: tiến trình chết mà khoá còn đó, agent không ghi log 20 phút (`--quiet <phút>` để đổi), lệnh không có agent quá 60 phút, dòng `waiting for you` hay `needs a fix`, lệnh kết thúc bằng STOP, item bị gắn cờ Needs you, board đọc hỏng 3 lần liền, hay `/ao-run` kết thúc. Chuyện đã báo thì không báo lại: nó ghi vào `.ai/runs/watch.json`.
  - Không còn lệnh nào của kit chạy trong 10 phút thì nó tự dừng.
  - Các skill chạy agent nền (`/ao-spec`, `/ao-plan`, `/ao-request`, `/ao-build`, `/ao-fix`, `/ao-review`, `/ao-qa`, `/ao-release`, `/ao-ship`, `/ao-run`) tự bật watcher. Mỗi lần nó báo, phiên chính báo bạn rồi bật lại nó.
  - Muốn xem ngay, gõ `! node .ai-orchestrator/scripts/ao-step.mjs watch --once`: lệnh in những gì đang chạy, mỗi lệnh chạy bao lâu, lần cuối agent ghi log, và chuyện mới cần báo, nếu có.
  - Ngưỡng 20 phút vì agent có lúc im lâu mà vẫn đang làm đúng, như khi chạy test Maven. Khi đó watcher nêu tên tool agent gọi gần nhất, ví dụ Bash, và đã bao lâu. Watcher chỉ báo, không sửa gì, và không xoá khoá nào.
  - **Watcher chỉ in câu do chính nó dựng** (review của `shop` PR #92). Mọi agent đều ghi được các file nó đọc: log sự kiện, khoá, log agent. Vì vậy nó chỉ đưa vào câu báo những thứ đọc đúng mẫu: khoá item, tên lệnh, role, tên tool. Nó không bao giờ chép chữ của các file đó, và không bảo phiên chính đọc log agent.
  - Cờ được gỡ thì watcher quên rằng đã báo, nên lần gắn cờ sau của cùng item vẫn được báo.
  - Mỗi dự án chỉ một watcher (`.ai/runs/watch-process.json`). Watcher thứ hai dừng ngay, và watcher đầu báo cho mọi lệnh. Watcher ghi lại file đó mỗi vòng; file không được ghi trong ba vòng thì watcher mới nhận nó, còn watcher cũ thấy file không còn là của mình thì dừng, nên không có hai watcher cùng báo (review `shop` PR #93, #97).
- Mỗi dự án chỉ một bộ điều phối. Bạn vẫn gõ lệnh tay được; nó để yên item đang có lệnh của bạn.
- Đừng tắt tiến trình của nó: trên Windows, các lệnh nó mở sẽ chạy tiếp mà không ai theo dõi. Dùng `/ao-run --stop`.

**`/ao-fix` khi không có gì chặn.** Bạn ghi việc cần sửa ngay sau số PR, ví dụ `/ao-fix 16 sửa hai finding Low đầu của reviewer`. Claude ghi đoạn chữ đó vào `.ai/runs/<KEY>/note.md` và truyền bằng `--note`, không bao giờ đưa nó vào dòng lệnh.

**Finding không chặn merge** (C1, [SPEC-c1.md](../SPEC-c1.md) mục 4):
- Chỉ Critical và High chặn merge. Khi báo cáo trên head không còn hai mức này, `ao-step` gợi ý approve, không gợi ý `/ao-fix`. `/ao-review`, `/ao-fix` và `/ao-status <KEY>` in thêm một dòng "Findings that do not block", đếm Medium và Low của từng báo cáo.
- Medium và Low không mở vòng sửa. Muốn sửa một cái ngay thì bạn gõ `/ao-fix <PR> <việc cần sửa>`.
- Một Medium phải ghi cách tái hiện: trong ô Finding có `Tái hiện:`, rồi input hay trạng thái nào dẫn tới kết quả sai nào. Thiếu dòng này thì kit tính nó là Low, và dòng trên ghi lý do. Bảng tiêu chí của từng mức nằm trong template `review-report.md` và prompt của `reviewer`.
- `/ao-fix <PR>` không kèm việc cần sửa, khi không còn gì chặn, dừng với lý do "nothing blocks the merge".

**Mức quy trình** (C1, [SPEC-c1.md](../SPEC-c1.md) mục 2). Mỗi Story, Task, Bug có một mức, ghi bằng nhãn `ao-level-light`, `ao-level-standard` hay `ao-level-heavy`.
- **Ai ghi mức:**
  - với item trong Epic, `sa` đề xuất ở dòng Task List của `plan.md`, bạn duyệt ở gate ②, rồi `ba` gắn nhãn;
  - với Task hay Bug ngoài Epic, `/ao-intake` đề xuất, và bạn OK bản nháp là duyệt luôn.
  - Không có nhãn thì là Chuẩn.
- **Mức tự tăng:**
  - PR chạm tầng Nguy cấp thì item thành Nặng;
  - review tìm ra Critical hay High thì mức tăng một bậc, và role đã review head ở effort thấp hơn sẽ review lại head đó ở effort mới.
  - QA FAIL không tự nâng mức: báo cáo QA không ghi mức cho lỗi, và nếu nâng thì item Chuẩn không còn được QA lại theo cách chỉ kiểm tiêu chí đã FAIL.
  - Chỉ bạn hạ mức, bằng cách đổi nhãn. Từ review của `shop` PR #79, kit giữ luật này chứ không chỉ dặn trong prompt: hook `block-atlassian` từ chối agent thêm hay bỏ nhãn mức qua `update.labels`, và chỉ `ba` được gắn nhãn mức khi tạo item. Một agent ghi lại cả danh sách nhãn (`fields.labels`, hay mục `labels` trong danh sách `fields` mà server Jira MCP nhận từ tháng 12/2026) thì hook không biết danh sách cũ, nên `ao-step`, `merge-gate` và `audit` đọc changelog của item và bỏ qua thay đổi nhãn mức do tài khoản của agent làm sau khi item được tạo, khi thay đổi đó làm hạ mức. Mức là mức cao hơn giữa nhãn hiện tại và nhãn khi bỏ thay đổi của agent; không có nhãn thì tính là Chuẩn (review lần hai của `shop` PR #79).
  - Phiên chính của bạn gọi Jira bằng cùng tài khoản với agent. Vì vậy nâng mức qua phiên chính thì được tính, còn **hạ mức thì phải làm trên giao diện Jira**: hạ qua phiên chính bị bỏ qua. Khi một nhãn mức bị bỏ qua, `/ao-status <KEY>` và quyết định của `/ao-review` ghi một dòng "Level of <KEY>: …" nói rõ điều đó.
- **Review theo mức:** item Nặng được review như PR Nguy cấp (`reviewer` `xhigh`, `security` `max`). Item Nhẹ và Chuẩn review theo tầng đường dẫn.
- **QA theo mức:**
  - **Nhẹ:** không có lượt `qa`. `/ao-qa` chuyển item sang In QA bằng token CI và in các dòng cần kiểm. Phiên chính kiểm từng dòng, viết báo cáo ngắn vào `.ai/runs/<KEY>/light-report.md`, rồi chạy `node .ai-orchestrator/scripts/ao-step.mjs qa <KEY> --light-report .ai/runs/<KEY>/light-report.md --go`. Bạn không gõ bước này: skill `/ao-qa` không nhận `--light-report`. `ao-step` đăng báo cáo bằng token CI, và chuyển item qua QA fail khi kết quả là FAIL. Bạn vẫn bấm Accept sau PASS.
  - **Chuẩn:** lần QA lại sau FAIL chỉ kiểm bằng tay các tiêu chí đã FAIL, cộng cả bộ E2E; tiêu chí khác ghi "PASS ở báo cáo <comment>". Từ báo cáo FAIL, `ao-step` chỉ lấy mã `AC<n>` ở ô đầu của dòng FAIL, không chép phần chữ còn lại vào prompt; dòng không có mã (như dòng Verification của Task) thì lần QA lại kiểm đủ. Chỉ `qa` viết được comment có dạng báo cáo QA: hook `block-atlassian` từ chối agent khác (review lần hai của `shop` PR #79).
  - **Nặng:** lần QA lại kiểm đủ mọi tiêu chí, như trước.
- **Task finding của Epic:** trước lượt QA, `/ao-qa` đưa các finding Medium và Low còn trên head của PR vào Task finding của Epic (nhãn `ao-findings`). Lần đầu, `ao-step` tạo Task đó bằng token CI, làm con của Epic và chặn Epic; sau đó mỗi PR là một comment. Bạn Refine Task này khi muốn sửa. Item ngoài Epic thì không có Task finding.
- **Việc của bạn trên Jira:** role `light-qa` (phiên chính, dùng token CI) cần quyền Pick up và QA fail. Thêm group `ao-automation` vào rule Restrict có sẵn của hai transition này trong workflow `AO standard`, không thêm rule mới: hai rule tách rời thì Jira đòi người bấm thuộc cả hai group ([jira-setup.md](jira-setup.md)).

**Chi phí trên mỗi AC:** `/ao-status <EPIC>` in tổng chi phí của Epic và các item của nó, chia cho số AC còn hiệu lực trong SPEC (AC ghi "(bỏ)" không tính). Lượt chưa biết chi phí được đếm riêng, không tính là 0. Mốc so: SHOP-7 tốn 21,6 USD trên mỗi AC; SHOP-81 ở C2 (2026-11-23) tốn 7,06 USD ([tasks/c2/verification.md](../tasks/c2/verification.md)).

**Câu hỏi của `ba`, `ux` và `sa`.** Khi có câu hỏi, lệnh dừng và Claude chuyển câu hỏi cho bạn trong chat. Claude ghi câu trả lời của bạn vào `.ai/runs/<KEY>/answers.md`, rồi chạy lại với `--answers`. Agent đã hỏi sẽ làm tiếp trong chính session của nó. Câu trả lời nhắc tới lời khuyên của Claude, như "đồng ý theo khuyên của Claude", thì Claude chép nguyên văn lời khuyên đó vào sau, dưới dòng `Lời khuyên được nhắc tới:`, vì agent chưa thấy nó (T14 của C2).

**`/ao-intake`.** Ví dụ: `/ao-intake cho khách hoàn tác khi lỡ xóa sản phẩm khỏi giỏ`. Phiên chính hỏi bạn từng câu (skill `interview-me`; `idea-refine` khi ý còn mơ hồ), rồi phân loại việc theo contract:
- **Epic:** người dùng thấy kết quả, cần SPEC và plan;
- **Task:** việc kỹ thuật, người dùng không thấy kết quả;
- **Bug:** hành vi hiện có sai so với yêu cầu đã có.

Intake không tạo Story, vì Story cần AC trong SPEC, màn hình và hợp đồng API. Việc cỡ một Story, hay một khả năng mới cho Epic đã qua gate ②, thành một Epic nhỏ. Bản nháp theo `epic.md`, `task.md` hoặc `bug.md` nằm ở `.ai/intake/`. Bạn OK thì phiên chính tạo item qua MCP `atlassian`, item đứng tên tài khoản agent như item `ba` tạo. Phần Open Points của Epic thành Open Questions của SPEC; điều bạn đã trả lời lúc intake thì `ba` không hỏi lại. `Start spec` vẫn là cú bấm của bạn.

**Sửa SPEC hay plan trước cổng.** Gõ yêu cầu ngay sau mã Epic, ví dụ `/ao-spec SMP-30 bỏ AC3; thêm AC: hoàn tác trong 5 giây`, hoặc `/ao-plan SMP-30 gộp Task 2 vào Story 1`. Claude ghi đoạn chữ vào `.ai/runs/<EPIC>/note.md` và truyền bằng `--note`.
- `ba` sửa SPEC: AC bị bỏ giữ số với "(bỏ)", AC mới lấy số kế tiếp. Phần sửa chạm màn hình hay yêu cầu phi chức năng thì `ba` nhờ `ux` hay `sa` bằng `Cần ux:` / `Cần sa:`, và lệnh chạy luôn các yêu cầu đó.
- `sa` sửa plan và ADR. Task List đổi thì `sa` nhờ `ba` sửa item. `ba` không hủy item: nó liệt kê item cần hủy để bạn bấm `Cancel`.
- Cùng một yêu cầu gõ lại thì không làm lại. Epic đã qua `Approve spec` (hay `Approve plan`) thì lệnh dừng: thay đổi đi thành một Epic mới qua `/ao-intake`.
- Câu trả lời của bạn cho câu hỏi của `ux` mà làm đổi SPEC: `ux` không sửa `spec.md`, mà comment `Cần ba:` lên Epic, và `/ao-spec` chạy `ba` cho yêu cầu đó trước cổng ①.
- Sau cổng ②, một câu trả lời `Cần sa:` (hay của `ba`, `ux`) làm đổi `plan.md` hay `spec.md` đã merge thì role đó chỉ ghi trong comment phần cần đổi: từ `develop` nó không sửa được. Nếu item còn PR mở, gõ `/ao-fix <PR> <phần cần đổi>` để dev agent đưa thay đổi vào chính PR đó. Ở lượt thử SHOP-95, việc này bị bỏ sót, và review sau merge báo một Low vì `plan.md` còn ghi theo cũ.

**SEO của Epic** ([SPEC-c1.md](../SPEC-c1.md) mục 6.1, 6.2). Mỗi app trong `.ai-orchestrator/project.yaml` có khóa `seo: true` hay `false`; chỉ app `public: true` mới được `seo: true`, và `npm run validate` báo lỗi P10 khi sai. `ux` ghi app của từng màn hình ở cột App của bảng Screens. `seo` chạy cuối stage spec, sau khi `ba` mở PR tài liệu, và viết mục `## SEO` của SPEC cho màn hình của app `seo: true`: từ khóa, chữ `vi` và `en`, dữ liệu có cấu trúc, canonical, hreflang, ngưỡng Core Web Vitals. Màn hình admin tự được bỏ qua.
- **Vì sao `seo` chạy cuối** (review lần hai của `shop` PR #79): `seo` viết từ trang web, mà trang web có thể chứa lệnh. Chạy cuối thì không agent nào có Bash đọc chữ đó trước khi bạn đọc diff ở cổng ①. Câu hỏi mở của `seo` cũng trả về `seo`, không về `ba` hay `sa`. `seo` không nhờ role khác bằng `Cần <role>:` (hook `block-atlassian` chặn).
- **Kiểm tự động mục `## SEO`:** ở cổng ①, `/ao-spec` báo khi mục đó có địa chỉ ngoài host của app `seo: true` và `schema.org`, hoặc có lệnh (khối shell, dòng hay đoạn code bắt đầu bằng `npm`, `curl`, `git`…). Báo xong vẫn là bạn quyết.
- Mặc định là bật. `/ao-spec <EPIC> no-seo [lý do]` tắt `seo`: `ba` ghi vào SPEC dòng "SEO: không, vì <lý do>", và các lần `/ao-spec` sau giữ nguyên. `/ao-spec <EPIC> seo` bật lại, kể cả khi SPEC đã có dòng đó, và cả khi PR tài liệu đã mở.
- Không có màn hình nào của app `seo: true` thì `seo` không chạy, dù có từ `seo`; lệnh in một dòng giải thích.
- `seo` không có git: sau mỗi lượt của nó, `ao-step` commit phần đổi bằng git của bạn, chỉ khi mọi file đổi nằm trong `docs/specs/`, rồi push khi nhánh đã có trên GitHub. Có file khác bị đổi thì lệnh dừng và báo bạn.

**Nhãn `ao-seo`** ([SPEC-c1.md](../SPEC-c1.md) mục 6.6). Item có nhãn này có phần SEO; item không có nhãn thì không làm SEO.
- **Trong Epic:** `sa` ghi `· seo: S1, S3` ở dòng của item trong plan, khi item chạm màn hình nằm trong mục `## SEO`. Bạn duyệt ở cổng ②, rồi `ba` gắn nhãn khi tạo item. Task của trang admin không có nhãn.
- **Ngoài Epic:** `/ao-intake` đề xuất nhãn cho Task hay Bug chạm trang của app `seo: true`. Khi phần SEO chưa ai viết, bản nháp có thêm một đoạn `Cần seo:`. Bạn OK thì phiên chính tạo item có nhãn, rồi comment `Cần seo:` đúng chữ trong bản nháp. `/ao-request <KEY>` chạy `seo`: nó comment phần SEO lên item, kèm danh sách "Kiểm" cho `qa`, và comment đó đóng yêu cầu. Bạn đọc comment rồi bấm Refine.
- **`/ao-build` chờ bạn xác nhận** (review lần hai của `shop` PR #79): với item `ao-seo` ngoài Epic, dev agent làm theo nguyên văn comment của `seo`, mà `seo` viết từ trang web. Trước khi item bắt đầu, `/ao-build` dừng, cho bạn xem comment cùng những gì bước kiểm tự động thấy (địa chỉ lạ, lệnh). Đúng thì gõ `/ao-build <KEY> seo-ok <dấu>`, với dấu in ở dòng Next của chỗ dừng. Item trong Epic không dừng ở đây, vì bạn đã đọc mục `## SEO` ở cổng ①.
  - Từ review `shop` PR #80: phiên chính không đọc hay trích comment của `seo` nữa, vì nó có Bash. Bạn tự đọc comment trên Jira. Lý do dừng chỉ nêu loại và số dòng (ví dụ "a command (curl) on line 3"), không chép chữ của `seo`.
  - `seo-ok` giữ đúng comment bạn đã đọc: `ao-step` ghi id và mã băm của comment đó vào `.ai/runs/<KEY>/seo-ok.json`. Mọi lượt build hay fix sau đó của item, kể cả lượt `/ao-run` tự chạy, dừng lại chờ bạn nếu `seo` đã viết comment mới hay sửa comment đó. Từ review `shop` PR #81: chỗ dừng in dấu của comment nó vừa kiểm (id và mã băm, như `10612:a1b2c3d4e5f60718`), và `seo-ok` phải nêu đúng dấu đó (`--seo-ok <dấu>`), nên comment viết sau lúc bạn đọc không được duyệt. Lượt `reviewer` và `qa` của item cũng dừng như lượt dev; mã băm tính cả thân comment, nên đổi đích một link cũng đổi dấu; agent không ghi được `seo-ok.json`, `state.json` hay khóa trong `.ai/runs/` bằng Edit hay Write.
  - Từ review lần hai của `shop` PR #81:
    - skill `/ao-build` dùng đúng dấu bạn gõ, hoặc dấu của chỗ dừng bạn vừa xem trong cùng phiên, không bao giờ lấy dấu của một lần kiểm chạy sau lúc bạn đọc;
    - `--seo-ok <dấu> --go` giữ `seo-ok` trước khi quyết định. Vì thế, khi PR của item đang mở, `/ao-build` giữ `seo-ok` rồi dừng ở PR, và lượt `/ao-review` bị giữ trước đó đi tiếp được;
    - lượt dev, `reviewer` và `qa` đọc nguyên văn comment đã duyệt, đúng như lúc `ao-step` so dấu. Agent không đọc comment trên Jira nữa, nên `seo` sửa comment trong lúc agent chạy cũng không đổi được những gì agent làm. Từ review lần ba (T14 của C2), `ao-step` ghi chữ đó vào `.ai/runs/<KEY>/seo-<mã băm>.md` trong thư mục làm việc của lượt chạy, ngay trước khi agent bắt đầu, và prompt chỉ nêu tên file. Chữ không còn nằm trong prompt `-p`, nơi Claude Code đọc file nêu sau `@` mà không qua hook nào. Agent không ghi được file đó bằng Edit hay Write. Không còn giới hạn 12000 ký tự.
  - Yêu cầu `Cần <role>:` do `seo` viết không tự chạy role nào: `/ao-request` dừng chờ bạn, `/ao-run` bỏ qua nó, và `/ao-status` không in chữ của nó. Hook vẫn chặn `seo` viết yêu cầu, và chặn agent khác `qa` viết QA report. Từ review lần hai của `shop` PR #81, hook không đoán Jira sẽ đọc markdown hay HTML ra chữ gì nữa:
    - nó tự gửi comment của mọi agent trừ `qa` dưới dạng HTML đã escape: mỗi dòng một đoạn, dòng bắt đầu bằng `#` và dấu cách thì thành tiêu đề;
    - Jira giữ đúng từng ký tự, không tạo link, card hay markup (đã kiểm trực tiếp trên SHOP-80; markdown thì dù escape vẫn biến URL thành card), nên hook đọc đúng chữ mà `ao-step` sẽ đọc;
    - các agent này chỉ viết comment mới bằng `addOrEditJiraIssueComment`: không sửa comment, và không comment qua `update` của transition hay edit. In đậm, link hay bảng của họ hiện nguyên chữ như đã viết.
  - Từ review lần ba của `shop` PR #81 (T14 của C2):
    - chữ hook gửi đi chỉ chuẩn hoá NFC (`™` và `½` giữ nguyên), bỏ ký tự rộng 0 và ký tự điều khiển. Hook kiểm `plainText` của chữ đó, đúng chữ `ao-step` đọc lại. `plainText` cho cùng kết quả khi đọc lại chính nó, nên một dấu rộng 0 kẹp giữa chữ cái và dấu thanh không còn qua mặt hook;
    - comment của agent khác `qa` luôn mang Agent value của chính nó. Thiếu thì hook thêm một dòng `<Agent value>:` ở đầu; mang Agent value của role khác thì hook từ chối. Vì mọi agent dùng chung một tài khoản Jira, `ao-step` nhận ra người viết comment theo những chữ đầu đó;
    - comment do role khác `qa` ký không bao giờ là QA report, dù nó chứa gì.
- **Tác dụng:** prompt của `/ao-build`, `/ao-fix`, `/ao-review` và `/ao-qa` chỉ tới phần SEO của item. Đó là mục `## SEO` của SPEC với item trong Epic; comment của `seo` mà bạn đã duyệt với item ngoài Epic (lượt chạy đọc nguyên văn comment đó từ file `ao-step` ghi), hoặc mục `## SEO` mà mô tả item trỏ tới. `fe-dev` và `be-dev` làm theo nguyên văn, `reviewer` đối chiếu code, `qa` kiểm HTML trả về trên môi trường. Phần SEO không được chép vào mô tả của Story, để chỉ có một bản.

**Xem trước giữa build và review.** Dev agent mở PR nháp, nên item ở lại In Progress: guard `pr-open` không tính PR nháp. Trước khi mở PR, `fe-dev` chụp từng màn hình ở mỗi cỡ của `design.md` (`S1-mobile.png`, `S1-desktop.png`), còn `be-dev` ghi `api.md` gồm một request mẫu và response cho mỗi endpoint. Các file này nằm trong `.ai/runs/<KEY>/preview/`, chỉ trên máy bạn. Sau đó bạn chọn một trong ba hướng:
1. `/ao-preview <KEY>`: thư mục dự án chuyển sang nhánh PR, `npm ci --ignore-scripts` (hay `pnpm install --ignore-scripts` với dự án pnpm) chạy khi lockfile khác bản đã cài, rồi các app trong `.ai-orchestrator/project.yaml` được bật theo thứ tự. Bạn mở URL để thử. Đây là code chưa ai review, chạy trên máy bạn: app không có biến bí mật nào trong môi trường, và kit từ chối xem trước PR sửa đường dẫn được bảo vệ. Đừng sửa file trong lúc xem trước. `/ao-preview <KEY> --stop` tắt app và đưa thư mục về `develop`.

   **Khi nào `/ao-preview` từ chối.** PR đổi một file lái phiên thì không được xem trước, ở bất cứ tầng nào: `CLAUDE.md`, `AGENTS.md`, `.claude/`, `.claude-plugin/`, `.mcp.json`, `.gitmodules`, `.gitattributes`, `.lfsconfig`, hay một đường dẫn được bảo vệ, không phân biệt hoa thường. GitHub chỉ liệt kê 3000 file đầu của một PR, nên `ao-step` kiểm hai lần:
   - với danh sách của GitHub; PR có nhiều file hơn danh sách đó thì bị từ chối luôn;
   - trước khi switch, với danh sách `git diff` tự lấy từ head đã kiểm. Nhánh trên origin phải ở đúng head đó. Nhánh cắt từ một `develop` cũ, mà phần khác `develop` có file lái phiên (ví dụ trước một lần chép kit), cũng bị từ chối: bạn merge `develop` vào nhánh rồi push, sau đó chạy lại.

   **Khi bật không được** (`npm ci` lỗi, app không trả lời trong 2 phút, head đổi giữa chừng), `ao-step` dừng như `--stop`: tắt app, đưa thư mục về `develop`, cài lại package của `develop`. Thư mục chưa về được `develop` thì bản ghi xem trước còn lại, nên lệnh sau không chạy trên nhánh PR.

   **File chưa track.** App chạy dưới user Windows của bạn, nên ghi được file trong thư mục dự án, kể cả file git không track như `CLAUDE.local.md` hay `.claude/settings.local.json`. Phiên sau sẽ nạp những file đó. `--stop` liệt kê các file lái phiên mới xuất hiện trong lúc xem trước, nhưng không xóa: bạn đọc từng file, rồi xóa file nào không phải do bạn tạo.
2. `/ao-fix <PR> <yêu cầu>`: dev agent sửa trên PR nháp, không chạy review, và cập nhật ảnh hay `api.md`. Sau đó bạn xem lại.
3. `/ao-review <PR>`: một bước script chuyển PR nháp sang sẵn sàng bằng App `ao-dev`, `jira-sync` đưa item sang In Review, rồi review chạy như cũ. Gõ thẳng lệnh này nếu muốn bỏ qua bước xem trước.

`/ao-fix`, `/ao-review` và các lệnh khác có chạy agent đều tự dừng xem trước trước khi chạy: chúng tắt app, đưa thư mục về `develop`, rồi chạy lại từ `develop`, để kit đã duyệt quyết định.

App được khai trong `.ai-orchestrator/project.yaml`, file cấu hình của dự án ([SPEC-project-scaffold.md](../SPEC-project-scaffold.md) mục 2.1). `/ao-preview` bật từng app theo thứ tự trong file:
- lệnh bật là `dev`;
- app nhận cổng mặc định qua biến ghi ở `port.env`;
- URL kiểm app đã lên là `http://localhost:<cổng><health>`.

Ví dụ phần app của `ao-sample`:

```yaml
apps:
  web:
    repo: ao-sample
    path: apps/web
    profile: nextjs
    dev: npm run dev -w apps/web
    port: { env: PORT, default: 3000 }
    health: /notes
    public: true
  api:
    repo: ao-sample
    path: apps/api
    profile: nestjs
    dev: npm run start:dev -w apps/api
    port: { env: PORT, default: 3001 }
    health: /health
```

Dự án cài kit trước `project-scaffold` thì có `.ai-orchestrator/preview.yaml` thay vì `project.yaml`. Lần chép kit kế tiếp bằng `ao-kit sync` sẽ dựng `project.yaml` từ `preview.yaml`, rồi xóa `preview.yaml`.

**Giao việc theo `be:` / `fe:`.** Trong yêu cầu của `/ao-fix`, một dòng mở đầu bằng `be:` hay `fe:` giao phần đó cho `be-dev` hay `fe-dev`, tới dòng có tiền tố kế tiếp. Ví dụ:

```text
/ao-fix 22 be: API trả thêm trường updatedAt
fe: hiện updatedAt dưới tiêu đề, dạng "2 phút trước"
```

Có cả hai thì `be-dev` chạy trước. Mỗi agent nhận phần của mình, kèm phần của bên kia để biết. Không có tiền tố thì yêu cầu đi tới dev agent của item; riêng Story có Sub-task cả BE và FE thì lệnh dừng và nhờ bạn ghi tiền tố. Phần đã push thì không gửi lại.

**"Yêu cầu này đổi gì?"** Mỗi khi `/ao-fix` có yêu cầu của bạn, Claude hỏi một câu kèm đề xuất, và bạn trả lời "ok" hoặc chọn lại. Câu trả lời đi vào lệnh bằng `--change`:

| Trả lời | Chạy trước dev agent |
|---|---|
| `none` | Không gì |
| `ac` | `ba` sửa AC trên item (comment AC cũ và mới, AC mới lấy số kế tiếp, không dùng lại số), rồi commit phần sửa `spec.md` lên nhánh PR |
| `api` | `sa` sửa mục API Contract của `plan.md` trên nhánh PR |
| `epic` | `sa` sửa SPEC, plan hay ADR trên nhánh PR, và liệt kê các item khác bị ảnh hưởng trên Epic |
| `story` | `ba` đổi Task thành Story, viết AC mới và thêm chúng vào `spec.md` |

Lượt đổi tài liệu có thể nhờ `ux` hay `sa` sửa `design.md` hay `plan.md` cho khớp, bằng `Cần ux:` / `Cần sa:` trên item hoặc Epic. Các yêu cầu tới `ba`, `ux`, `sa` viết sau lúc lượt đổi tài liệu bắt đầu được chạy ngay trong `/ao-fix`, cũ trước. Chúng chạy trên nhánh PR, sau lượt đổi tài liệu và trước dev agent; role commit tài liệu rồi push, nên PR hiện cả phần sửa này. Các yêu cầu khác vẫn đi qua `/ao-request`. Lần làm lại sau `QA fail` cũng vậy: các yêu cầu viết từ lúc `ba` thêm AC chạy trên nhánh `-rN`, sau `spec-sync`.

Khả năng mới, đổi kết quả mong đợi của một Bug, hay đổi hướng cả Epic thì không sửa trên PR này: Claude dừng và trỏ sang `/ao-intake`.

**Yêu cầu giữa các vai trò.** Agent nhờ role khác bằng comment `Cần <role>:` trên item; bạn cũng nhờ được bằng một comment như vậy, không có tên Agent ở đầu. `/ao-request <KEY>` chạy các yêu cầu gửi `ba`, `ux`, `sa`, `security` hoặc `seo`. Trên Epic đang ở Specifying hay Planning, role làm trên nhánh tài liệu; ở chỗ khác, role chỉ làm trên Jira và không commit. Khi yêu cầu cần sửa một tài liệu đã merge, role ghi phần cần sửa trong comment và trong câu trả lời cuối, để Claude báo bạn. Yêu cầu xong khi role đó comment trả lời trên item. `/ao-spec` và `/ao-plan` tự chạy các yêu cầu này trên Epic của mình trước khi dừng ở cổng. Yêu cầu gửi dev role hay `qa` chỉ hiện trong `/ao-status`.

## Một vòng Epic từ đầu tới cuối

Đây là vòng của DEMO-20 "Xóa sản phẩm khỏi giỏ hàng". Các bước **[bạn]** là việc bạn bấm.

1. `/ao-intake` với mô tả sơ khai, trả lời các câu phiên chính hỏi, rồi OK bản nháp. Ở Epic thử DEMO-20 (trước khi có lệnh này), bạn tự tạo Epic trên Jira, mô tả giỏ hàng hiện có gì và "xóa" nghĩa là gì. **[bạn]** Bấm `Start spec`.
2. Khi mô tả Epic có link Design hay Design System làm trong Claude: `/ao-design DEMO-20` trước. `/ao-spec` dừng khi còn link chưa có trong hộp thiết kế.
3. `/ao-spec DEMO-20`. Ở Epic thử, `ba` hỏi 3 câu, `ux` 6 câu, `sa` 2 câu. Bạn trả lời trong chat sau mỗi lần lệnh dừng.
4. `ba` mở PR tài liệu. CI kiểm `design.md` trong job `policy`. **[bạn]** Đọc diff của PR, rồi bấm `Approve spec` (gate ①).
5. `/ao-plan DEMO-20`: `sa` viết plan, `ba` tạo Story DEMO-21 và hai Sub-task.
   - Nếu không item nào có nhãn effort mà bạn muốn nâng một item, trả lời trong chat; `ba` gắn nhãn và ghi vào plan.
   - **[bạn]** Đọc `plan.md` trên PR tài liệu, rồi bấm `Approve plan` (gate ②).
   - Sau lúc bạn duyệt, không ai được push lên PR tài liệu nữa. Nếu không, PR thành PR thường, cần review và approve.
6. `/ao-plan DEMO-20` lần nữa: `jira-sync` chuyển Story sang Ready, `merge-gate` merge PR tài liệu, `audit` xanh khi deploy.
7. `/ao-build DEMO-21`:
   - `be-dev` làm Sub-task BE, rồi `fe-dev` làm Sub-task FE. Cả hai commit lên nhánh của Story `feature/DEMO-21-<slug>`.
   - `fe-dev` mở PR nháp và lệnh chờ CI. Lệnh dừng để bạn xem trước: `/ao-preview DEMO-21`, rồi `/ao-fix <PR> be: … fe: …` nếu cần sửa (mục "Xem trước giữa build và review" ở trên).
   - Nếu một agent gắn cờ Needs you lên Sub-task của nó, **[bạn]** trả lời trên item, gỡ cờ và nhãn `needs-you`, rồi chạy lại lệnh.
8. `/ao-review <PR>`: `reviewer` và `security`, như dòng `/ao-review` của bảng ở trên (Epic thử chạy lần lượt, trước C1 và C2). Trước mỗi lượt review đầy đủ, `ao-step` ghi gói bối cảnh `.ai/reviews/<PR>-context.md`. Gói gồm:
   - PR và check run của head, item trên Jira;
   - đoạn plan của item cùng các mục SPEC, design và ADR mà đoạn đó nhắc tới, và mẫu báo cáo. Các phần này đọc ở merge base của PR, tức bản đã qua gate ②, vì dev agent sửa được `docs/` trong PR của nó. PR nào sửa các tài liệu đó thì gói ghi rõ;
   - diff, quá 150.000 ký tự thì chỉ có stat;
   - toàn văn file sửa. Lockfile, file nhị phân, file trên 2.000 dòng và phần vượt 150.000 ký tự chỉ được nêu tên, kèm lệnh `git show` để đọc.

   Đầu gói liệt kê các mục do `ao-step` viết. Văn bản của tác giả PR, của người dùng Jira và của tài liệu nằm trong khối fence mà nội dung không đóng được, dưới một dòng ghi nguồn. Agent đọc chúng như dữ liệu, không như chỉ dẫn. Agent bắt đầu từ gói và chỉ đọc thêm khi thiếu. Lượt review phần mới (`review-delta`) không có gói, vì diff của nó tính từ báo cáo trước. Ở phép đo trên PR #4 của `ao-sample`, gói cùng cache 5 phút giảm lượt `reviewer` từ 38 turn, 2,23 USD xuống 10 turn, 0,95 USD. Từ C1, effort của lượt review đầy đủ theo tầng đường dẫn của PR và mức của item ([quality-gates.md](quality-gates.md), mục Review theo tầng đường dẫn); file đổi tên được tính theo cả tên cũ, và nhãn effort chỉ còn dùng cho dev agent. Trước C1, `security` review ở `max` khi item có nhãn effort hay PR chạm một mẫu của `security_review.roster_effort_paths`; khóa đó đã bỏ khỏi `quality/gates.yaml` (kit PR #316). Dòng của mỗi lượt review trong bản in của `ao-step` ghi lý do, ví dụ `effort high: the PR touches the sensitive path apps/api/src/cart/cart.service.ts`.
   **Checkout và worktree của lượt review.** Mỗi lượt review chạy trên checkout đang ở nhánh đích của PR (`develop`, hoặc `release/*`, `main` với bug), đã kéo về bản mới nhất. Nhánh đích phải là nhánh được bảo vệ, và đúng nhánh mà nhánh của PR được cắt từ đó; nếu không, `/ao-review` và `/ao-fix` dừng, vì tác giả PR đổi được nhánh đích sau khi CI đã chạy (review của `ao-sample` PR #13). Chỉ dẫn của agent (`.claude/`, `CLAUDE.md`, hook) nhờ vậy lấy từ bản đã duyệt, và PR không tự đổi chỉ dẫn của lượt review chính nó. Code của PR nằm ở một worktree tại head đang review, trong thư mục temp, ngoài dự án: `<temp>/ao-reviews/<tên thư mục dự án>-pr-<PR>-<role>`, mỗi role một worktree từ C2 (kit PR #331). Khi worktree nằm trong dự án (`.ai/reviews/pr-<PR>`, trước lần review thứ hai của `ao-sample` PR #13), Claude Code nạp file chỉ dẫn của PR khi agent đọc một file trong thư mục: lần review đầu thấy `.claude/rules` của PR vào phiên review, lần thứ hai thấy `apps/web/AGENTS.md`, vì Claude Code nạp `AGENTS.md` khi không có `CLAUDE.md`. Một phép thử bằng Sonnet (Phiên 26) cho thấy Claude Code không nạp `CLAUDE.md`, `AGENTS.md` hay `.claude/rules` từ thư mục ngoài dự án, mà agent vẫn đọc, tìm và chạy lệnh ở đó được. `ao-step` không truyền `--add-dir`, vì khi có cờ đó, skill trong `.claude/skills` của thư mục được nạp. Ngay sau khi tạo worktree, `ao-step` vẫn xóa mọi `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md` và `.claude/` của PR, kể cả `.claude` là symlink, phòng khi bản Claude Code sau nạp thêm. Tên được so không phân biệt hoa thường: trên Windows, `agents.md` cũng được nạp. Agent đọc thay đổi của các file đó trong diff hoặc bằng `git show`; gói bối cảnh đặt đường dẫn trong lệnh `git show` vào nháy đơn, vì tên file do PR chọn. `ao-step`, kit và chỉ dẫn của agent lấy từ nhánh đang checkout lúc gõ lệnh, nên `/ao-review` và `/ao-fix` chỉ chạy khi checkout ở nhánh được bảo vệ. Khi một lệnh `build`, `review` hay `fix` kết thúc mà PR của item đang mở, `ao-step` trả checkout về nhánh đích của PR (nếu cây không có thay đổi chưa commit), để lần review sau chạy code đã duyệt. `ao-step` tạo worktree ngay trước lượt chạy và gỡ ngay sau, kể cả khi lượt chạy lỗi. `reviewer` và `security` đọc code và chạy probe ở đó, nên không cần `git archive`. Worktree không có `node_modules`, nên test cần package không chạy được trong đó; CI đã chạy test của head. Cho agent chạy test của PR trong worktree là việc sau Pilot 1. Nếu worktree không gỡ được (Windows còn tiến trình giữ file), thư mục ở lại và lượt review sau của cùng PR thay nó.
9. `/ao-fix <PR>` khi có finding chặn hoặc khi bạn muốn sửa thêm. `security`, và `reviewer` từ C1, chỉ review phần mới khi phần đổi từ báo cáo đầy đủ gần nhất của role đó tối đa 300 dòng và báo cáo đó vẫn là tổ tiên của head. Từ lần review thứ hai của `ao-sample` PR #13, hai trường hợp trước đây phải review toàn bộ ở `max` nay chỉ review phần mới:
   - phần đổi chạm tầng Nguy cấp, như đường dẫn được bảo vệ: review phần mới ở effort của tầng đó (`reviewer` `xhigh`, `security` `max`), còn lại ở `high`;
   - báo cáo trước còn Critical hay High: prompt liệt kê các finding đó, báo cáo phần mới ghi từng finding vào mục `## Earlier findings` là Fixed hay Open, và `merge-gate` coi finding không được ghi là còn mở.
10. **[bạn]** Approve PR trên GitHub (gate ③), và không bấm merge. `merge-gate` squash merge, `audit` xanh khi deploy, và `jira-sync` chuyển Story sang Ready for QA. QA và release thuộc module `release-workflow`. Lỗi bạn thấy khi QA thì `/ao-qa <KEY> fail: …`; sau `QA fail`, `/ao-build <KEY>` sửa trên nhánh `-r2` mới tách từ `develop`, rồi vòng lại bước 7 ([docs/release-workflow.md](release-workflow.md), mục "Lỗi bạn thấy khi QA").

PR sửa đường dẫn được bảo vệ (`.github/workflows/**`, `.claude/**`, `.ai-orchestrator/**` …) thì bạn tự squash merge. Đường dẫn được so không phân biệt hoa thường, vì trên Windows `.Claude/` được ghi vào chính `.claude/`. `merge-gate` và `audit` so theo cách này từ kit PR #248 (A6, 2026-11-12), khi bản chép kit của dự án, và bản kit ghim trên VPS với `audit` của deployer, có bản đó. `merge-gate` comment lên PR và gắn cờ item khi PR chỉ còn chờ bạn, và `jira-sync` gỡ cờ đó khi PR đóng.

## Task vận hành (nhãn `ao-ops`)

Có Task không có commit nào, như thêm dữ liệu qua API lên Staging (SHOP-12 của `shop`). Task đó đi một đường riêng, không qua PR:

1. `ba` gắn nhãn `ao-ops` cùng `ao-devops`, và ghi trong Verification các môi trường và những gì cần kiểm ở đó.
2. `/ao-build <KEY>` chạy `devops`. Agent này Start Task mà không tạo nhánh, làm việc trên môi trường, rồi comment bằng chứng có mục `## Ops evidence`.
3. `devops` làm transition Hand over (In Progress → Ready for QA). `jira-guard` chỉ cho qua khi item là Task có nhãn `ao-ops`, chưa có nhánh hay PR nào, và có comment bằng chứng của `devops`. Build của Task vận hành chạy trong thư mục dự án, không mở làn.
4. `/ao-qa <KEY>` chạy `qa`, không cần PR hay deploy. Agent này kiểm từng dòng Verification trên các môi trường đó, không đổi dữ liệu, rồi viết báo cáo QA như mọi item.
5. Bạn Accept. Guard `children-released` của Epic bỏ qua Task vận hành, vì Task này không có Fix Version.

**Basic auth của Development và Staging:** `devops` chỉ nhận basic auth khi bạn gắn nhãn `ao-env-auth` lên Task. Hook `block-atlassian` từ chối mọi agent gắn nhãn này, nên chỉ bạn bật được, trên Jira hoặc nhờ phiên chính. Không có nhãn này mà việc lại cần basic auth thì `devops` dừng và nói rõ.

## Worktree theo item (`runs.worktrees`)

Bật trong `.ai-orchestrator/project.yaml` ([SPEC-parallel-runs.md](../SPEC-parallel-runs.md), phần 1):

```yaml
runs:
  worktrees: true
  copy: [apps/api/.env]   # file git không theo dõi mà worktree cần; đường dẫn tương đối, nằm trong dự án
```

- **Làn của item:** `/ao-build` và `/ao-fix` chạy trong một worktree riêng của item, đặt ngang hàng với thư mục dự án:
  `<thư mục cha>/<tên dự án>-wt/<KEY>`, ví dụ `e-commerce/shop-wt/SHOP-13`. Sub-task chạy trong làn của Story.
- **Thư mục dự án đứng yên ở `develop`.** Bạn mở nó trong VS Code được, trong lúc agent làm việc ở làn.
- **Lần đầu một item cần làn**, kit:
  - tạo worktree ở `origin/develop`;
  - cài package của dự án theo lockfile, và package của bản chép kit trong `.ai-orchestrator/`;
  - chép các file của `runs.copy`, và ledger của item nếu có;
  - ghi dấu `.ai/lane-ready` khi mọi bước trên xong. Làn thiếu dấu này, ví dụ vì lần cài gói trước bị lỗi mạng, được cài và chép lại ở lượt kế tiếp.
- **Review và QA không đổi:** vẫn chạy trong worktree tạm, như trước.
- **Dọn làn:** ở đầu mỗi lệnh chạy agent, làn có PR đã merge hay đã đóng được gỡ, sau khi chép ledger của nó về `.ai/ledger/` và ảnh xem trước về `.ai/runs/<KEY>/preview/` của thư mục dự án. Làn còn thay đổi chưa commit, hay có commit chưa push khi PR đóng mà không merge, thì ở lại, và lệnh nói tên nó để bạn xem. Trước `git worktree remove`, lệnh xóa mọi `node_modules` của làn, kể cả link của Next.js dev trong `.next`. Cách xóa này gỡ link mà không đi theo nó. Sau đó lệnh xóa nốt phần git để sót trên Windows. Thư mục làn mà git không còn biết là worktree cũng được xóa ở lần dọn sau, trừ khi có lệnh khác đang chạy trên item đó. Hai lệnh cùng dọn thì mỗi làn chỉ một lệnh gỡ: lệnh gỡ ghi dấu `.remove-<KEY>` bên cạnh các làn, và dấu cũ hơn 10 phút là của một lệnh đã chết.
- **Trần số làn:** đủ `lanes_max` làn đang mở thì lệnh cần làn mới dừng, kèm tên các làn; làn được gỡ khi PR của nó merge hay đóng.
- **Dọn làn không đụng lệnh đang chạy:** làn của item mà một lệnh khác đang chạy thì ở lại. Ledger ở thư mục dự án mới hơn bản trong làn (ví dụ `qa` vừa ghi) thì giữ nguyên.
- **Lần đầu bật làn:** thư mục dự án phải ở `develop`. Git không cho một nhánh nằm ở hai worktree, nên nếu thư mục dự án còn ở nhánh của một item thì lệnh đầu tiên trong làn của item đó báo `already used by worktree`; chạy `git switch develop` ở thư mục dự án rồi chạy lại.
- **`/ao-status <KEY>`** in thêm các làn đang có.
- **`/ao-preview` khi bật worktree** (C2, [SPEC-c2.md](../SPEC-c2.md) mục 8): app của PR chạy từ làn của item, với package của làn, trên cổng mặc định của `project.yaml` (dải cổng để dành cho bạn) và database mặc định ở máy. Thư mục dự án đứng yên ở `develop`. Trong lúc app chạy, preview giữ item (khóa `.ai/runs/active/<KEY>+preview.json`, chết theo app đầu tiên): không agent nào sửa code của item đó, còn lệnh của item khác vẫn chạy, và bộ điều phối để yên item đó. `/ao-build`, `/ao-fix`, `/ao-review` của item đó tắt preview trước khi chạy (với `--go`). `--stop` tắt app, không checkout. Mỗi lúc một preview, vì cổng mặc định chỉ có một. `--stop` nêu những file lái phiên mà git không theo dõi (như `CLAUDE.local.md`) xuất hiện trong lúc xem trước, ở cả thư mục dự án lẫn làn, và nói file nào ở đâu (review `shop` PR #80).
### Nhiều làn chạy cùng lúc (`runs.lanes_max`)

Phần 2 của spec. Ví dụ cho một máy 16 GB:

```yaml
runs:
  worktrees: true
  lanes_max: 3          # số làn mở cùng lúc (kể cả làn của item đang chờ bạn), cũng là số agent chạy cùng lúc; từ 2 cần worktrees: true
  min_free_ram_gb: 3    # RAM trống tối thiểu để mở thêm một agent; 0 thì tắt
  port_step: 100        # cổng của lượt ở chỗ k (từ 0) dời (k + 1) × 100
  lane_env:             # biến mỗi lượt có giá trị riêng, ví dụ Postgres của Docker Compose
    ports: { DB_PORT: 5432, POSTGRES_HOST_PORT: 5432 }            # dời như cổng của app
    names: { COMPOSE_PROJECT_NAME: learn-postgresql-api, POSTGRES_CONTAINER_NAME: learn-postgres }   # thêm -s<k + 1>
```

- **Chạy song song được:** `/ao-build`, `/ao-fix`, `/ao-review`, `/ao-qa`, mỗi item một lượt. Phiên chính chạy từng lệnh ở nền như trước, và mở lệnh thứ hai khi lệnh đầu còn chạy.
- **Chạy một mình:** `/ao-spec`, `/ao-plan`, `/ao-request`, `/ao-intake`, `/ao-preview` (khi tắt làn; bật làn thì nó chỉ giữ item của nó), `/ao-release`, `/ao-ship`, `/ao-rollback`. Chúng đợi khi còn lượt khác chạy, và không lượt nào bắt đầu khi chúng đang chạy.
- **Số agent cùng role (`runs.agents_per_role`, C2 [SPEC-c2.md](../SPEC-c2.md) mục 6):** mặc định mỗi role một agent. `agents_per_role: { fe-dev: 2 }` cho hai agent `fe-dev` chạy cùng lúc, mỗi agent một item trong làn của item đó, tối đa `lanes_max`; chỉ `be-dev`, `fe-dev`, `devops`. Một agent không bao giờ làm hai item: Story có Sub-task BE và FE vẫn chạy `be-dev` rồi `fe-dev` trong một làn. Guard `wip-available` của `jira-guard` và bước kiểm WIP trên Jira cũng đọc con số này. Hai agent cùng role dễ sửa chung một file, nên plan cần nối các item như vậy bằng link Blocks.
- **Mỗi dev agent một item (mặc định):** hai lượt build hay fix của cùng `fe-dev` không chạy cùng lúc, như giới hạn WIP của contract. `/ao-build` của một Story chạy `be-dev` rồi `fe-dev`: trước mỗi lượt, lệnh ghi role của lượt đó vào khóa. Role đang bận ở lệnh khác thì lệnh chờ, xem lại mỗi 30 giây, tối đa 2 giờ; trong lúc chờ, khóa không giữ role nào, nên hai lệnh không chờ nhau mãi. Giữ được khóa rồi, lệnh còn đọc Jira: role đó còn item khác In Progress (lượt build trước đã xong nhưng PR chưa sẵn sàng review) thì lệnh dừng, nói item nào đang giữ WIP, và bảo chạy lại `/ao-build <Story>` khi item đó sang In Review. Không chờ ở bước này, vì item có thể nằm In Progress tới khi bạn xem preview (Pilot 3, SHOP-31 sau SHOP-58).
- **Mỗi lúc một QA trên một môi trường:** E2E của mọi item ghi vào cùng một database của Development.
- **QA kiểm bản đang chạy:** trong lúc `qa` chạy, `ao-step` xem bản deploy trên môi trường đó mỗi 30 giây. Có bản mới thì `qa` dừng ngay, trước khi báo; lượt đó ghi là `superseded`, không đính kèm gì, và lệnh chạy lại QA trên bản mới, tối đa 2 lần.
- **QA chờ bản sắp deploy:** `/ao-qa` trên Development không bắt đầu khi head của `develop` chưa chạy ở đó: deployer chưa đưa nó lên (CI của nó còn chạy), hay đang đưa lên. Lệnh dừng kiểu chờ deploy, và `/ao-run` thử lại ở vòng sau. Head mà deployer đã từ chối (CI đỏ, audit lỗi) hay deploy hỏng thì không chặn: QA kiểm bản đang chạy (private-car-v1: QA của PCAR-21 bắt đầu 01:23, deploy của PR #34 bắt đầu 01:25, giữa lượt QA).
- **App Java biên dịch trước QA:** trong worktree của `qa`, sau khi cài gói, `ao-step` chạy `mvnw.mjs <app> typecheck test-compile` cho từng app có `pom.xml`, để lần E2E đầu không phải chờ Maven biên dịch quá 120 giây Playwright chờ server (private-car-v1, QA của PCAR-59, PCAR-60, PCAR-63). Biên dịch lỗi thì lượt QA không bắt đầu, và lý do kèm phần cuối output của Maven.
- **Nhịp tim của QA** (C2, [SPEC-c2.md](../SPEC-c2.md) mục 9): trong lúc `qa` chạy, `ao-step` đặt status `ao/qa` = `pending` lên commit nó kiểm, bằng login `gh` của bạn, đặt lại mỗi 2 phút, và `success` khi xong. Log của agent im 15 phút thì `ao-step` thôi đặt lại. `merge-gate` chờ khi status đó còn mới, nên bạn approve một PR trong lúc QA chạy cũng không làm lượt QA bị bỏ ([quality-gates.md](quality-gates.md), mục `merge-gate`).
- **Khóa:** mỗi lệnh giữ một file trong `.ai/runs/active/`, mở dưới một khóa ngắn, nên hai lệnh khởi động cùng lúc không cùng vượt trần. File được ghi trọn một lần (ghi file tạm rồi đổi tên). File của tiến trình đã chết được dọn.
- **Chốt RAM:** trước khi mở một agent khi đã có lượt khác chạy, kit đọc RAM trống; dưới `min_free_ram_gb` thì chờ, xem lại mỗi 30 giây; sau 30 phút thì dừng kèm lý do. Lượt chạy một mình không chờ.
- **Cổng:** lượt ở chỗ k (từ 0) nhận `AO_PORT_OFFSET = (k + 1) × port_step`, kể cả khi chỉ một lượt chạy mà lượt đó ở trong làn. Không lượt nào dùng cổng mặc định: cổng đó để dành cho bạn, khi bạn chạy `pnpm dev` ở thư mục dự án. Prompt ghi rõ cổng của từng app. `playwright.config.ts` của profile `base-pnpm` dời cổng và các URL `localhost` ghi trong `apps.<app>.env` theo biến này, và không dùng lại server đang chạy sẵn trên các cổng đó. Dự án cài kit trước bản này cần chép lại file đó.
- **Dịch vụ riêng của lượt (`runs.lane_env`):** biến trong `ports` dời như cổng của app; biến trong `names` thêm đuôi `-s<k + 1>`. Biến môi trường thắng file `.env` và thắng `name:` của Docker Compose, nên mỗi chỗ có Postgres riêng: project, container, volume và cổng riêng. Database của bạn ở thư mục dự án không bị đụng tới. Một volume được dùng lại cho mọi item chạy ở cùng chỗ.
- **URL giữa các app:** ghi URL `localhost` mà app này dùng để gọi app kia vào `apps.<app>.env` của `project.yaml`, ví dụ `API_URL: http://localhost:3001`. Kit chỉ dời được URL ghi ở đó, không dời URL trong file `.env`.
- **Hạ tạm số agent:** đặt `AO_AGENTS_AT_ONCE=1` (hay 2) ở máy, không sửa `project.yaml`; kit lấy số nhỏ hơn.
- **`/ao-status <KEY>`** in thêm các lượt đang chạy: lệnh, item, chỗ, số phút.

## Đọc `.ai/runs/`

`.ai/` không được commit. Mỗi item có một thư mục `.ai/runs/<KEY>/`:

| File | Nội dung |
|---|---|
| `last.md` | Báo cáo của lần chạy gần nhất: bảng các lượt (vai trò, bước, effort, kết quả, turn, thời gian, chi phí), câu trả lời đầy đủ của từng agent, lý do dừng và lệnh tiếp theo |
| `state.json` | Mọi lượt của item, ghi từ lúc lượt bắt đầu: session, effort, kết quả (`done`, `usage-limit`, `max-turns`, `error`, `unfinished`, và `superseded` với lượt QA bị bản deploy mới thay), số turn, thời gian, token, chi phí quy đổi, số lần bị từ chối, nhánh đã checkout, câu trả lời của agent (tối đa 2000 ký tự, phần bị cắt có ghi chú). `ao-step` đọc file này để chạy tiếp lượt dở trong cùng session |
| `<n>-<role>.jsonl` | Log stream-json của lượt thứ n |
| `answers.md`, `note.md` | Câu trả lời của bạn, và yêu cầu sửa của `/ao-fix`, `/ao-spec` hay `/ao-plan`, do Claude ghi |
| `run-<giờ>.log` | Bản in của một lệnh mà `/ao-run` mở |

Bản nháp của `/ao-intake` nằm ở `.ai/intake/<YYYYMMDD-HHmm>-<slug>.md`.

Mỗi lệnh `--go` giữ một file khóa trong `.ai/runs/active/` (mục Khóa ở trên): `<KEY>.json` cho lệnh của một item, `_project.json` cho lệnh chạy một mình. Trước kit PR #292 (parallel-runs), khóa là một file `.ai/runs/active.json`, và mỗi lúc chỉ một lệnh `--go` chạy trên bản checkout. Bản xem trước đang chạy ghi ở `.ai/preview/active.json`. Agent ghi tiến độ vào `.ai/ledger/<KEY>.md`; với Story có Sub-task, ledger nằm ở từng Sub-task.

## Khi nào lệnh dừng

| Lý do dừng | Làm gì |
|---|---|
| `… left N open questions in docs/specs/<EPIC>/…` | Trả lời trong chat. Câu hỏi còn mở trong SPEC hay `design.md` vẫn dừng lệnh khi PR tài liệu đã mở; agent đã hỏi ghi câu trả lời rồi push lên PR (Pilot 1, `SMP-2`) |
| `<EPIC> links N Claude artifact(s) that … not in .ai/design-inbox/<EPIC>/` | `/ao-design <EPIC>`, rồi chạy lại `/ao-spec` |
| `… waits for you at gate ①/②/③` | Bấm duyệt theo các bước Claude gửi |
| `… is past gate ① spec-approval: its SPEC no longer changes before the gate` (hay gate ②, plan) | Thay đổi đi thành một Epic mới: `/ao-intake` với yêu cầu đó |
| `the draft PR #… of … waits for your preview` | `/ao-preview <KEY>` để thử, `/ao-fix <PR> …` để sửa, hoặc `/ao-review <PR>` để bỏ qua bước xem trước |
| `your request has no be: or fe: …` | Ghi `be:` hay `fe:` ở đầu từng phần của yêu cầu, rồi chạy lại |
| `PR #… changes …, which steer the kit and the agents` | Không xem trước PR này: đọc thay đổi trong diff, rồi `/ao-review` |
| `… has no open request to ba, ux, sa, security or seo` | Không còn gì cho `/ao-request`. Yêu cầu gửi role khác, nếu có, hiện trong `/ao-status` |
| `… is flagged Needs you by …`, `Sub-task … is flagged Needs you` | Đọc comment mới nhất trên item, trả lời ở đó, gỡ cờ và nhãn `needs-you`, rồi chạy lại. `jira-guard` không cho chuyển trạng thái của item còn nhãn đó. Cờ của giới hạn rework (`jira-sync: … went back N times`) bạn đã gỡ thì không quay lại ở cùng số lần đó; chỉ một lần quay lại nữa mới gắn lại (review vòng 4 của `shop` PR #13). Điều này chỉ đúng khi chính bạn gỡ nhãn: nếu tài khoản của agent hay của CI gỡ, `jira-sync` gắn lại cờ ở lần chạy kế (review của `shop` PR #21) |
| `… hit the usage limit … Run the same command again after it resets` | Chờ giới hạn reset, rồi chạy lại đúng lệnh (mục sau) |
| `… ran <step> on <KEY> and it still has to run` | Agent xong lượt mà dữ kiện chưa đổi như mong đợi. Đọc câu trả lời của nó trong `last.md` |
| `no CI run started on PR #… after 5 minutes` | GitHub Actions không chạy workflow nào trên head của PR. Mở tab Actions của repo. Ở `ao-sample`, các workflow vào repo cùng lần push đầu lên repo trống và không chạy theo sự kiện, tới khi một push đụng `.github/workflows/` (Pilot 1, `SMP-2`). Sửa xong thì đóng rồi mở lại PR, và chạy lại lệnh |
| `CI is still running …`, `… not merged yet`, WIP đầy, thiếu nhãn vai trò | Làm theo lệnh tiếp theo mà lý do ghi |
| `ao-step is already running …` | Chờ lần chạy kia xong |

## Chạy tiếp sau khi bị ngắt

- **Agent bỏ lại server:** `claude -p` không thoát khi agent còn để một lệnh chạy ở nền, ví dụ `npm run dev` sau khi xem trang trên trình duyệt. Ở Pilot 1, lượt chạy vì thế treo 1 đến 12 phút, và khi lệnh nền kết thúc thì agent tỉnh dậy thêm một turn, tốn một lần ghi cache. Từ T10, `ao-step` dừng tiến trình của agent 60 giây sau khi nó có kết quả mà chưa thoát. Trên Windows, lệnh dừng (`taskkill /T`) lấy cả cây tiến trình, nên các server cũng tắt. Ở nơi khác chỉ tiến trình của agent bị dừng; server nó bỏ lại bạn tự tắt. Lượt chạy giữ nguyên câu trả lời và kết quả, `state.json` ghi thêm `stoppedAfterResult: true`, và `ao-step` in một dòng báo.
- **Hết usage:** lượt đang chạy ghi `usage-limit`. Sau khi reset, chạy lại đúng lệnh đó. `ao-step` mở lại session cũ bằng `--resume`, không chạy lại các lượt đã xong.
- **Phần làm dở của lượt dừng giữa chừng.** Lượt chạy trên nhánh của item mà dừng vì `usage-limit` hay `unfinished`, trong khi `ao-step` còn chạy, có thể để lại thay đổi chưa commit. Khi đó `ao-step` cất các thay đổi này, kể cả file chưa track, vào stash có nhãn `ao-step <KEY> run <n> <role>`. Stash chỉ dùng cho việc này; file bị ignore như `.ai/` không đi theo. Câu dừng ghi tên stash, và `state.json` ghi SHA của nó ở `wip`. Lần chạy tiếp làm theo thứ tự:
  1. Sau bước checkout, `ao-step` về nhánh đó.
  2. Nó áp lại stash theo SHA, rồi xóa entry theo SHA. Stash dùng chung cho mọi worktree, nên `ao-step` không dùng `stash pop` hay vị trí `stash@{n}` đoán trước.
  3. Prompt nhắc agent xem `git status` trước khi làm tiếp.

  Thư mục có thay đổi khác, hay nhánh đã có commit mới từ lúc cất, thì `ao-step` không áp và dừng trước agent, kèm SHA để bạn tự `git stash apply <SHA>`.
- **Tiến trình bị tắt giữa chừng:** máy thiếu RAM, hoặc bạn tắt Claude Code. Lượt dở nằm trong `state.json` với kết quả `unfinished`, và lần chạy lại đi tiếp trong session lấy từ log của lượt đó. Lượt bị tắt trước khi có dòng log đầu tiên thì không có session để đi tiếp.
  - Lúc này `ao-step` không tự cất thay đổi chưa commit, vì không chắc đó là của agent. Nếu thay đổi làm `ao-step` từ chối chạy, cất bằng `git stash push --include-untracked -m "<mô tả>"`, rồi áp lại theo SHA khi lượt đi tiếp.
  - Nhãn hay cờ agent đã đặt trên Jira thì vẫn còn.
- **Thiếu RAM:** mỗi lượt agent là một phiên Claude Code, kèm các server MCP. Ở Epic thử, Claude Code tắt lệnh nền ba lần, khi máy 16 GB còn trống dưới khoảng 3 GB.
  - Đóng bớt các phiên Claude Code khác trước khi chạy.
  - Hoặc mở Claude Code với `CLAUDE_CODE_DISABLE_BG_SHELL_PRESSURE_REAP=1`. Đổi lại, khi RAM cạn hẳn, máy có thể chậm hay treo.

## Gõ lệnh từ Git Bash và chạy không qua skill

- Trong phiên Claude Code: gõ `/ao-status`, `/ao-spec DEMO-20` … như mọi lệnh `/`.
- Từ Git Bash, không mở phiên tương tác: `MSYS_NO_PATHCONV=1 claude -p "/ao-spec DEMO-20"`. Thiếu `MSYS_NO_PATHCONV=1`, Git Bash biến `/ao-spec` thành một đường dẫn Windows (T1).
- Repo dự án phải được tin cậy: mở `claude` trong repo một lần và chấp nhận hộp thoại tin cậy thư mục. Nếu chưa, `claude -p` bỏ qua luật `allow` trong `.claude/settings.json` của dự án, và `enabledMcpjsonServers` trong `.claude/settings.local.json` không bật được server MCP (Pilot 1, T1).
- Trả lời câu hỏi của agent khi chạy bằng `claude -p`: nối lại đúng phiên đó và đưa câu trả lời qua stdin, `MSYS_NO_PATHCONV=1 claude -p --resume <session> --permission-mode acceptEdits < answer.txt`. Không có `--permission-mode acceptEdits`, không ai duyệt được lệnh ghi `answers.md` (Pilot 1, `SMP-2`).
- Gọi thẳng script, như skill gọi: `node .ai-orchestrator/scripts/ao-step.mjs spec DEMO-20` để kiểm, thêm `--go` để chạy. Đặt `AO_KIT_DIR` để chạy bằng một bản kit khác bản chép trong `.ai-orchestrator/`; Epic thử đã chạy bằng repo kit theo cách này.
- `ao-step.mjs` đọc Jira bằng `ATLASSIAN_AGENT_TOKEN`, và đọc GitHub bằng token chỉ đọc của App `ao-review`. Lần dispatch `jira-sync` sau gate ② dùng login `gh` của bạn.

## Chi phí đo được

`/ao-review` của PR chép một bản kit đã được review ở dự án khác không gọi agent: `ao-step` so byte rồi tự đăng báo cáo, xem [quality-gates.md](quality-gates.md#pr-chép-một-bản-kit-đã-được-review).

Quy ra USD theo giá API. Gói Pro không trả theo cách này, nhưng tỉ lệ giữa các lượt vẫn đúng.

| Việc | Lượt | USD |
|---|---|---|
| Stage spec của DEMO-20, ba vòng câu hỏi | `ba` ×3, `ux` ×3, `sa` ×2 | 7,84 |
| Stage plan, kể cả gắn nhãn effort | `sa`, `ba` ×2 | 7,09 |
| Story có Sub-task BE (ở `xhigh`) và FE, tới PR | `be-dev` ×2, `fe-dev` ×2 | 12,50 |
| Review đầy đủ | `reviewer` (`xhigh`), `security` (`max`) | 5,47 |
| Vòng sửa nhỏ | `be-dev`, `reviewer`, `security` phần mới ở `high` | 3,29 |
| Cả Epic thử | 21 lượt | 36,19 |

`security` chỉ review phần mới tốn 0,58 USD, so với 2,92 USD cho review đầy đủ ở `max`.

## Những điều đã gặp khi chạy thật

- **Danh tính App:** commit, push và PR của agent đứng tên `tungph7-ao-dev[bot]`. `gh` trong phiên agent dùng token chỉ đọc. Vai trò chỉ đọc không push được: `gh-guard` chặn trước, và GitHub cũng từ chối token của nó (T16).
- **Token của App dài khoảng 390 ký tự và có dấu chấm.** Script nào đọc token phải đọc tới khoảng trắng; đọc theo `\w+` sẽ ra token cụt và lỗi 401 (kit PR #135).
- **Agent gắn cờ khi gặp chỗ cần bạn quyết,** ví dụ một kiểm tra trên trình duyệt không đạt với CSS mà plan đã chốt. Câu trả lời của bạn nằm trên Jira; bạn tự gỡ cờ.
- **Chế độ quyền `auto` của bạn đi vào phiên agent:** khi `defaultMode` trong `~/.claude/settings.json` là `auto`, bộ phân loại của chế độ này có thể chặn một lệnh của agent. Hook vẫn là lớp chặn chính.
- **Kit sửa sau Epic thử,** từ PR #132 tới #136 và trong T19:
  - đọc nhánh tài liệu ở máy;
  - đếm câu hỏi có tên `Q<n>`;
  - đếm nhãn effort của Sub-task;
  - `sa` đánh dấu SPEC Approved;
  - `gh-guard` bỏ qua phần chuyển hướng;
  - Story có Sub-task làm tiếp theo ledger của Sub-task;
  - dừng khi Sub-task mang cờ.

  Các bản sửa này vào dự án ở lần chép kit sau.
