# remote-cc

Claude Code용 경량 원격 MCP 서버. SSH를 통해 원격 머신의 파일시스템과 셸에 접근합니다.

## 개요

```
PC1 (Claude Code)                    PC2 (remote-cc)
┌────────────────┐    SSH 터널      ┌────────────────┐
│ AI 추론 (API키)│◄──────────────►│ 도구 실행만     │
│ MCP Client     │   stdin/stdout  │ MCP Server      │
└────────────────┘                  │ API키 불필요    │
                                    └────────────────┘
```

PC1의 Claude Code가 AI 추론을 수행하고, 도구 호출만 SSH를 통해 PC2로 전달합니다. PC2에는 Anthropic API 키나 Claude Code 설치가 필요 없습니다.

## 설치

```bash
# PC2에서
git clone <repo-url> remote-cc
cd remote-cc
pnpm install
pnpm run build
```

## 사용법

### PC1에서 Claude Code에 등록

```bash
claude mcp add remote-pc2 -- ssh user@pc2 /path/to/remote-cc/bin/remote-cc
```

> SSH 공개키 인증을 설정하면 패스워드 입력 없이 자동 연결됩니다.
> ```bash
> ssh-keygen -t ed25519
> ssh-copy-id user@pc2
> ```

등록 후 Claude Code에서 원격 도구를 자연스럽게 사용할 수 있습니다.

### 직접 실행 (테스트용)

```bash
node dist/index.js            # cwd = 현재 디렉토리
node dist/index.js /project   # cwd = /project
```

## 도구

| 도구 | 설명 |
|------|------|
| **Read** | 파일 읽기. 줄 번호 표시, offset/limit 지원. 2MB 제한 |
| **Write** | 파일 쓰기. 부모 디렉토리 자동 생성 |
| **Edit** | 파일 편집. old_string → new_string 교체 |
| **Bash** | 셸 명령 실행. 작업 디렉토리(cd) 유지 |
| **Glob** | 파일 패턴 검색. 최대 100개 결과 |
| **Grep** | 파일 내용 검색. ripgrep 우선, Node.js 폴백 |

## 아키텍처

- **프로토콜**: [MCP (Model Context Protocol)](https://modelcontextprotocol.io/) stdio transport
- **네트워크**: SSH가 인증 + 암호화 + 전송을 모두 담당
- **상태**: 작업 디렉토리(cwd)만 서버 메모리에 유지. 셸 상태(환경 변수 등)는 명령 간 리셋
- **동시 접속**: 각 SSH 연결마다 독립 프로세스 생성. 자연스러운 세션 격리

### cwd 추적

`cd` 명령 실행 시 temp file 패턴으로 작업 디렉토리를 안전하게 추적합니다. 명령 성공/실패와 무관하게 cwd가 정확히 캡처되며, stdout에 제어 정보가 누출되지 않습니다.

## 요구사항

- **PC2**: Node.js 18+
- **PC1**: Claude Code (MCP 클라이언트 지원 버전)
- **선택**: ripgrep (`rg`) - Grep 도구 성능 향상 (없으면 Node.js 폴백)

## 제한사항 (v0.1)

- 텍스트 파일만 지원 (바이너리/이미지 미지원)
- HTTP/WebSocket 서버 모드 없음 (stdio만)
- 자체 인증/토큰 시스템 없음 (SSH에 위임)
- 파일시스템 샌드박스/경로 제한 없음

## 라이선스

MIT
