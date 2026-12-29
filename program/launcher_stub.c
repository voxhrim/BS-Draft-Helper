/*
 * Нативный запускатор портативной сборки BS Draft Helper.
 * Ищет рядом с собой runtime\pythonw.exe и program\launcher.py и запускает
 * лаунчер без окна консоли. Собирается кросс-компилятором:
 *   zig cc -target x86_64-windows-gnu -O2 -municode -Wl,--subsystem,windows \
 *       -o "BS Draft Helper.exe" program/launcher_stub.c
 */
#define UNICODE
#define _UNICODE
#include <windows.h>
#include <wchar.h>

static void join_path(wchar_t *out, size_t n, const wchar_t *dir, const wchar_t *rel) {
    _snwprintf(out, n, L"%ls\\%ls", dir, rel);
}

int WINAPI wWinMain(HINSTANCE inst, HINSTANCE prev, PWSTR cmd, int show) {
    wchar_t exe[MAX_PATH], dir[MAX_PATH], py[MAX_PATH], script[MAX_PATH], cmdline[MAX_PATH * 3];
    DWORD len = GetModuleFileNameW(NULL, exe, MAX_PATH);
    if (!len || len >= MAX_PATH) {
        MessageBoxW(NULL, L"Не удалось определить папку программы.", L"BS Draft Helper", MB_ICONERROR);
        return 1;
    }
    wcscpy(dir, exe);
    wchar_t *slash = wcsrchr(dir, L'\\');
    if (slash) *slash = 0;

    join_path(py, MAX_PATH, dir, L"runtime\\pythonw.exe");
    join_path(script, MAX_PATH, dir, L"program\\launcher.py");
    if (GetFileAttributesW(py) == INVALID_FILE_ATTRIBUTES) {
        MessageBoxW(NULL,
            L"Не найден встроенный Python (runtime\\pythonw.exe).\n"
            L"Распакуйте архив BS-Draft-Helper-portable полностью и запускайте exe из его корня.",
            L"BS Draft Helper", MB_ICONERROR);
        return 1;
    }
    if (GetFileAttributesW(script) == INVALID_FILE_ATTRIBUTES) {
        MessageBoxW(NULL, L"Не найден program\\launcher.py. Архив распакован не полностью.",
            L"BS Draft Helper", MB_ICONERROR);
        return 1;
    }

    _snwprintf(cmdline, MAX_PATH * 3, L"\"%ls\" -u \"%ls\"", py, script);
    STARTUPINFOW si;
    PROCESS_INFORMATION pi;
    ZeroMemory(&si, sizeof(si));
    si.cb = sizeof(si);
    ZeroMemory(&pi, sizeof(pi));
    if (!CreateProcessW(py, cmdline, NULL, NULL, FALSE, 0, NULL, dir, &si, &pi)) {
        MessageBoxW(NULL, L"Не удалось запустить лаунчер BS Draft Helper.", L"BS Draft Helper", MB_ICONERROR);
        return 1;
    }
    CloseHandle(pi.hThread);
    CloseHandle(pi.hProcess);
    return 0;
}
