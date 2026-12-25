// Build a per-user installer with the bundled Windows Node.js runtime.
package main

import (
	"archive/zip"
	"bytes"
	_ "embed"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"
)

//go:embed payload.zip
var payload []byte

var messageBox = syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW")

func message(text string, style uintptr) uintptr {
	title, _ := syscall.UTF16PtrFromString("共研 AI v1.1.1")
	content, _ := syscall.UTF16PtrFromString(text)
	result, _, _ := messageBox.Call(0, uintptr(unsafe.Pointer(content)), uintptr(unsafe.Pointer(title)), style)
	return result
}

func installFile(file *zip.File, directory string) error {
	name := filepath.FromSlash(file.Name)
	if !filepath.IsLocal(name) {
		return fmt.Errorf("无效的安装路径 %q", file.Name)
	}
	if file.FileInfo().IsDir() {
		return nil
	}
	path := filepath.Join(directory, name)
	if err := os.MkdirAll(filepath.Dir(path), 0755); err != nil {
		return err
	}
	input, err := file.Open()
	if err != nil {
		return err
	}
	defer input.Close()
	output, err := os.CreateTemp(filepath.Dir(path), ".gongyan-install-*")
	if err != nil {
		return err
	}
	defer os.Remove(output.Name())
	_, copyErr := io.Copy(output, input)
	closeErr := output.Close()
	if copyErr != nil {
		return copyErr
	}
	if closeErr != nil {
		return closeErr
	}
	return os.Rename(output.Name(), path)
}

func install(directory string) error {
	archive, err := zip.NewReader(bytes.NewReader(payload), int64(len(payload)))
	if err != nil {
		return err
	}
	// Replace the runtime first, so a running Gongyan process blocks the
	// update before any other application files are changed.
	for _, file := range archive.File {
		if file.Name == "node.exe" {
			if err := installFile(file, directory); err != nil {
				return err
			}
			break
		}
	}
	for _, file := range archive.File {
		if file.Name != "node.exe" {
			if err := installFile(file, directory); err != nil {
				return err
			}
		}
	}
	node := exec.Command(filepath.Join(directory, "node.exe"), "--version")
	node.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	if output, err := node.CombinedOutput(); err != nil {
		return fmt.Errorf("无法运行随附的 Node.js：%w\n%s", err, output)
	}
	return nil
}

func main() {
	local := os.Getenv("LOCALAPPDATA")
	if !filepath.IsAbs(local) {
		message("无法找到当前账户的本地应用目录。", 16)
		return
	}
	dir := filepath.Join(local, "GongyanAI")
	if message("将安装到当前用户目录，并创建桌面快捷方式。\n"+dir+"\n已有会议数据将保留。\n\n是否安装？", 36) != 6 {
		return
	}
	if err := install(dir); err != nil {
		message("安装未完成。请先关闭正在运行的共研 AI，再重试。\n"+err.Error(), 16)
		return
	}

	shortcut := exec.Command(filepath.Join(os.Getenv("SystemRoot"), "System32", "wscript.exe"), "//B", filepath.Join(dir, "shortcut.vbs"))
	prompt := "安装完成。以后可双击桌面上的 Gongyan AI。\n现在打开吗？"
	if err := shortcut.Run(); err != nil {
		prompt = "文件已安装。桌面快捷方式创建失败。以后可在此目录双击 Start.cmd。\n" + dir + "\n\n现在打开吗？"
	}
	if message(prompt, 36) != 6 {
		return
	}

	// Start the bundled runtime directly. cmd.exe and its code page are
	// irrelevant to both this launch and the desktop shortcut.
	node := filepath.Join(dir, "node.exe")
	program, err := syscall.UTF16PtrFromString(node)
	if err != nil {
		message(err.Error(), 16)
		return
	}
	// The executable is absolute. launcher.mjs is relative to the
	// installed application directory, which is explicitly passed below.
	command, _ := syscall.UTF16PtrFromString(syscall.EscapeArg(node) + " launcher.mjs")
	workingDirectory, _ := syscall.UTF16PtrFromString(dir)
	const createNewConsole = 0x00000010
	startup := syscall.StartupInfo{Cb: uint32(unsafe.Sizeof(syscall.StartupInfo{}))}
	var process syscall.ProcessInformation
	err = syscall.CreateProcess(program, command, nil, nil, false, createNewConsole, nil, workingDirectory, &startup, &process)
	if err != nil {
		message("打开失败。可在安装目录双击 Start.cmd 查看启动错误。\n"+err.Error(), 16)
		return
	}
	syscall.CloseHandle(process.Thread)
	syscall.CloseHandle(process.Process)
}
