# VSCode 설정 가이드

## 🔧 Go Wasm 개발 환경 설정 완료

이 프로젝트는 Go WebAssembly 개발을 위한 VSCode 설정이 포함되어 있습니다.

## 📦 필수 확장 프로그램

1. **Go** (golang.go)
   - VSCode의 Extensions 마켓플레이스에서 설치
   - 또는 명령 팔레트 (Ctrl/Cmd+Shift+P)에서 "Extensions: Install Extensions"

## ⚙️ 적용된 설정

`.vscode/settings.json`에 다음 설정이 적용되었습니다:

```json
{
    "go.toolsEnvVars": {
        "GOOS": "js",
        "GOARCH": "wasm"
    },
    "gopls": {
        "build.env": {
            "GOOS": "js",
            "GOARCH": "wasm"
        }
    }
}
```

이 설정으로 `syscall/js` 패키지를 VSCode가 인식합니다.

## 🔄 설정 적용 방법

### 방법 1: VSCode 재시작
1. VSCode를 완전히 종료
2. VSCode 재실행
3. `wasm/main.go` 파일 열기

### 방법 2: Go 언어 서버 재시작
1. 명령 팔레트 열기: `Ctrl+Shift+P` (Windows/Linux) 또는 `Cmd+Shift+P` (Mac)
2. "Go: Restart Language Server" 입력 및 실행
3. 몇 초 기다리기

### 방법 3: 개발자 창에서 확인
1. `Ctrl+Shift+P` / `Cmd+Shift+P`
2. "Developer: Reload Window" 실행

## ✅ 설정 확인

설정이 올바르게 적용되었는지 확인:

1. `wasm/main.go` 파일을 엽니다
2. `syscall/js` import에 빨간 줄이 사라졌는지 확인
3. `js.Value`, `js.FuncOf` 등에 자동완성이 작동하는지 확인

## 🐛 문제 해결

### syscall/js 오류가 계속 나타나는 경우

1. **Go 언어 서버 재시작**
   ```
   Ctrl+Shift+P > Go: Restart Language Server
   ```

2. **gopls 캐시 초기화**
   ```bash
   go clean -modcache
   go mod tidy
   ```

3. **워크스페이스 설정 확인**
   - `.vscode/settings.json` 파일이 프로젝트 루트에 있는지 확인
   - 파일 내용이 올바른지 확인

4. **Go 확장 프로그램 업데이트**
   - VSCode Extensions에서 Go 확장을 최신 버전으로 업데이트

## 📝 참고사항

- `syscall/js`는 `GOOS=js GOARCH=wasm` 환경에서만 사용 가능합니다
- 일반 Go 코드를 작성할 때는 이 설정이 방해가 될 수 있습니다
- 필요시 워크스페이스별로 설정을 분리할 수 있습니다

## 🚀 빌드 방법

설정과 관계없이 빌드는 항상 다음과 같이 수행합니다:

```bash
cd wasm
./build.sh
```

또는 수동으로:

```bash
GOOS=js GOARCH=wasm go build -o ../frontend/public/main.wasm main.go
```
