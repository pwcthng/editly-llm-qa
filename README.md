# editly-llm-qa

Pipeline AI-assisted QA dùng LLM để sinh test case, sinh test script, chạy [Editly](https://github.com/mifi/editly),
xác minh media đầu ra và phân tích lỗi.

Project ứng dụng LLM trong tự động hóa được việc kiểm thử phần mềm  và xem nó tốt đến đâu so với các test  
baseline đã được chuẩn bị trước (nhóm A `tests/baseline/`).

Editly là hệ thống được kiểm thử (SUT), nằm trong submodule `editly/`

```text
requirements/REQ-*.md ──LLM──▶ testcases/<M>.json ──review──▶ review.json
                                     │
                                     ▼ build-specs (xác định)
                               specs/<TC>.json5 ──LLM──▶ tests/generated/<run>/<TC>.test.ts
                                     │                              │
tests/baseline (nhóm A) ─────────────┴──────── test ────────────────┘
                                     │  runner (Editly CLI, timeout, cache)
                                     ▼  validators (EXIT, META, FRAME, AUDIO)
                          exec/<suite>-<ref>/{summary,assertions,runs,logs}
                                     │
                                     ▼ analyze: evidence ──LLM──▶ FailureAnalysis + bugs/<TC>.md
                                     ▼ metrics ──▶ runs/summary.csv
```

LLM được áp dụng  ở 3 công việc: `gen-cases`, `gen-scripts`, `analyze`. Mọi output LLM đi qua Zod schema, có vòng sửa  
tối đa 2 lần và mọi lần gọi được ghi vào `runs/<run>/llm.jsonl`.

## Cài đặt

```bash
git clone --recurse-submodules <repo-url> editly-llm-qa
cd editly-llm-qa
cp .env.example .env            # chỉnh LLM_PROVIDER, LLM_BASE_URL, LLM_MODEL
docker compose build qc
docker compose run --rm qc smoke   # render 1 spec bằng Editly và validate
```

### Chạy Ollama trên máy host

Không nên chạy Ollama trong Docker vì sẽ không sử dụng được tài nguyên từ gpu của máy cho việc chạy LLM, Docker chỉ dùng cpu nên mô hình chạy sẽ rất chậm. 

```bash
brew install ollama             # Linux: curl -fsSL https://ollama.com/install.sh | sh
OLLAMA_HOST=0.0.0.0:11434 OLLAMA_FLASH_ATTENTION=1 OLLAMA_NUM_PARALLEL=3 OLLAMA_KEEP_ALIVE=2h ollama serve &
ollama pull qwen2.5-coder:7b
curl -s localhost:11434/api/version
ollama ps                       # cột PROCESSOR là 100% GPU khi model đang chạy
```

Trong file`.env` nên giữ `LLM_BASE_URL=http://localhost:11434` . Trong container `qc` địa chỉ này tự đổi thành
`host.docker.internal`. `OLLAMA_HOST=0.0.0.0` là bắt buộc để container gọi được vào Ollama trên host.
`OLLAMA_NUM_PARALLEL` nên khớp số luồng của `scripts/analyze-parallel.sh`.

Submodule đang trỏ tới `mifi/editly`. Để dùng bản fork chứa các branch mutation:

```bash
git submodule set-url editly <fork-url>
bash scripts/create-mutations.sh --push origin   # tạo lại mut-* từ mutations/*.patch và push lên fork
```

## Quy trình một lần chạy

Mọi lệnh chạy qua `docker compose run --rm qc <command>`:

```bash
docker compose run --rm qc gen-cases   --req requirements/REQ-TIMELINE.md requirements/REQ-OUTPUT.md requirements/REQ-AUDIO.md --run r01
docker compose run --rm qc review      --run r01        # tương tác: v / m / r, hoặc --set TC-M1-01=valid TC-M1-02=rejected:lý do
docker compose run --rm qc build-specs --run r01        
docker compose run --rm qc gen-scripts --run r01

docker compose run --rm qc test --suite baseline  --run r01 --editly-ref main
docker compose run --rm qc test --suite generated --run r01 --editly-ref main

docker compose run --rm qc bash scripts/switch-mutation.sh mut-06
docker compose run --rm qc test --suite baseline  --run r01 --editly-ref mut-06
docker compose run --rm qc test --suite generated --run r01 --editly-ref mut-06
docker compose run --rm qc bash scripts/switch-mutation.sh main

docker compose run --rm qc test --suite generated --run r01 --editly-ref main --fault missing_ffmpeg

docker compose run --rm qc analyze --run r01
docker compose run --rm qc metrics
docker compose run --rm qc report  --format html
```

Thực nghiệm chỉ chạy một lần (`r01`): temperature 0 nên đầu ra LLM là xác định. Có thể thay đổi temperature hoặc thay đổi các mô hình khác nhau để tối ưu kết quả. Khi chạy nhiều run`metrics` vẫn in thêm dòng `mean`/`std` 

`test` kiểm tra branch hiện tại của submodule khớp `--editly-ref` (`main` khớp `master`, `mut-06` khớp
`mut-06-clip-order`).

## Cấu trúc output

```text
runs/
├── .cache/<hash>/            # output render theo hash(spec, commit Editly, fault); xóa khi switch-mutation
├── <run>/
│   ├── llm.jsonl             # LlmLogEntry mỗi lần gọi LLM
│   ├── testcases/<M>.json    # TestCaseFile
│   ├── review.json           # Gán nhãn valid / minor_fix / rejected cho test case
│   ├── specs/<TC>.json5      # Editly spec (đường dẫn fixture tương đối với gốc repo)
│   ├── scripts/              # <TC>.orig.ts (bản LLM sinh), index.json, first-run.json
│   └── exec/<suite>-<ref>[-<fault>]/
│       ├── summary.json      # trạng thái từng test: passed / failed / error / skipped
│       ├── vitest.json
│       ├── runs/<TC>.json    # RunResult
│       ├── logs/<TC>.log     # stdout, stderr của Editly
│       ├── assertions/<TC>.json
│       ├── evidence/<TC>.json
│       ├── analysis/<TC>.json
│       └── bugs/<TC>.md
├── summary.csv
└── report/                   # report --format csv|html
```

## Metrics


| Metric                         | Định nghĩa                                                                                                        |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Test Case Validity             | (valid + minor\_fix) / số test case đã review                                                                     |
| Requirement Coverage           | số REQ được ít nhất 1 test case không bị rejected phủ / số REQ của các module đã sinh                             |
| Executable Test Rate           | script chạy được ở lần chạy đầu trên `main` (không lỗi import, cú pháp, runtime) / tổng script                    |
| Manual Fix Rate                | script trong `tests/generated` khác bản `.orig.ts` / tổng script                                                  |
| Mutation Detection Rate (A, B) | mutation có ít nhất 1 test pass trên `main` nhưng fail trên mutation / số mutation đã chạy                        |
| False Positive Rate (A, B)     | test fail assertion trên `main` / số test chạy được trên `main`                                                   |
| Classification Accuracy        | FailureAnalysis đúng category trong `data/ground-truth.json` / số failure đã phân tích (chỉ exec có ground truth) |
| Resource Usage                 | số lần gọi LLM, token, latency, thời gian render không tính cache                                                 |


Test có trạng thái `error` (lỗi ngoài `QcAssertionError`) bị tính là không chạy được, không tính vào false positive.

## Mutation và lỗi cài


| Ground truth                                                          | Cách tạo                                      | Category             |
| --------------------------------------------------------------------- | --------------------------------------------- | -------------------- |
| `mut-01-duration`, `mut-02-fps`, `mut-03-resize`, `mut-06-clip-order` | branch submodule                              | rendering\_defect    |
| `mut-04-layer-order`                                                  | branch submodule                              | rendering\_defect    |
| `mut-05-volume`                                                       | branch submodule                              | audio\_defect        |
| `--fault missing_fixture`                                             | runner trỏ fixture sang thư mục không tồn tại | media\_input\_error  |
| `--fault wrong_assertion`                                             | `expectDuration` kỳ vọng thêm 1 giây          | test\_script\_defect |
| `--fault missing_ffmpeg`                                              | runner đặt `ffmpegPath` không tồn tại         | environment\_error   |


## Phát triển trên host

```bash
pnpm install
pnpm fixtures          # bash scripts/gen-fixtures.sh (cần ffmpeg)
pnpm test:unit         # schemas, builder, LLM client, metrics, validators trên fixtures
pnpm lint && pnpm typecheck
pnpm cli <command>     # chạy CLI bằng tsx
```

Render Editly trên host cần build được `canvas` và `gl`; nên dùng Docker cho mọi lệnh `test`.

##  Note

- Harness luôn đặt `defaults.transition = null` (mặc định Editly là `random` 0.5 s) để thời lượng xác định.
- Khi trộn từ 2 luồng audio trở lên Editly dùng `amix`, mức âm từng luồng giảm; test audio nên kiểm tra
audible, silent, tần số thay vì dB tuyệt đối. `outputVolume` chỉ có tác dụng trong nhánh trộn này.
- `resizeMode` mặc định của video là `contain-blur`. Dùng `contain` khi cần kiểm tra viền đen.