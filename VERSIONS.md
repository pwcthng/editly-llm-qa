# Versions

Môi trường chuẩn để tái lập kết quả là Docker image `editly-llm-qa:local` (`docker/Dockerfile`).
Cập nhật file này mỗi khi đổi phiên bản bất kỳ thành phần nào.

| Thành phần                | Phiên bản                                                                                 | Nguồn                                                                     |
| ------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Editly                    | `dc46674052eacd15ef6e0f563a58eb378b3804ad` (0.15.0-rc.1, 2025-02-20)                      | submodule `editly/`, nhánh `master`                                       |
| Editly native deps        | canvas 2.11.2, gl 8.1.6                                                                   | `editly/package.json` (npm install trong image)                           |
| Base image                | `node:22-bookworm` (Debian 12.15)                                                         | `docker/Dockerfile`                                                       |
| Node.js (Docker)          | 22.23.5                                                                                   | `node -v` trong container                                                 |
| pnpm                      | 12.6.0                                                                                    | `npm install -g pnpm@12.6.0`                                              |
| FFmpeg / FFprobe (Docker) | 5.1.9-0+deb12u1                                                                           | apt `ffmpeg` (Debian bookworm)                                            |
| Font                      | DejaVu Sans 2.37-6                                                                        | apt `fonts-dejavu-core`, copy vào `fixtures/fonts/` bởi `gen-fixtures.sh` |
| TypeScript                | 5.9.3                                                                                     | `package.json`                                                            |
| Vitest                    | 3.2.7                                                                                     | `package.json`                                                            |
| Zod                       | 3.25.76 (+ zod-to-json-schema 3.25.2)                                                     | `package.json`                                                            |
| Sharp                     | 0.35.5                                                                                    | `package.json`                                                            |
| LLM provider              | Ollama 0.40.19 chạy native trên macOS (Apple M4)                                          | `brew install ollama`                                                     |
| LLM model                 | `qwen2.5-coder:7b` (Ollama ID `dae161e27b0e`, 7.6B, Q4\_K\_M, 4.7 GB)                     | `.env`                                                                    |
| LLM params                | temperature 0, seed 42, `num_ctx` 16384, `max_tokens` 8192, structured output JSON schema | `.env`, `src/llm/ollama.ts`                                               |
| Ollama server             | `OLLAMA_HOST=0.0.0.0:11434 OLLAMA_FLASH_ATTENTION=1 OLLAMA_NUM_PARALLEL=3 ollama serve`   | `docs/RUN-LOG.md`                                                         |

## Mutation branches (submodule `editly/`)

Tạo lại từ `mutations/*.patch` bằng `bash scripts/create-mutations.sh`, mỗi branch là một commit trên
commit Editly ở trên.

| Branch | File:dòng | Lỗi giả lập |
| --- | --- | --- |
| `mut-01-duration` | `src/parseConfig.ts:150` | thời lượng layer video bỏ qua `cutFrom` |
| `mut-02-fps` | `src/index.ts:172` | fps mặc định cố định 25 thay vì fps video đầu tiên |
| `mut-03-resize` | `src/sources/video.ts:56` | đảo phép so sánh tỉ lệ trong `contain` |
| `mut-04-layer-order` | `src/frameSource.ts:28` | vẽ layer theo thứ tự ngược |
| `mut-05-volume` | `src/audio.ts:254` | `outputVolume: 0` bị bỏ qua do kiểm tra truthiness |
| `mut-06-clip-order` | `src/parseConfig.ts:122` | xử lý clip theo thứ tự ngược |
