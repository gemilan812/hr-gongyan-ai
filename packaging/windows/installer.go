// Build a per-user installer with the bundled Windows Node.js runtime.
package main

import (
 "archive/zip"
 "bytes"
 _ "embed"
 "io"
 "os"
 "os/exec"
 "path/filepath"
 "syscall"
 "unsafe"
 "regexp"
)

//go:embed payload.zip
var payload []byte
func message(s string,style uintptr)uintptr{
 t,_:=syscall.UTF16PtrFromString("共研 AI v1.1")
 x,_:=syscall.UTF16PtrFromString(s)
 r,_,_:=syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0,uintptr(unsafe.Pointer(x)),uintptr(unsafe.Pointer(t)),style)
 return r
}
func fail(err error){if err!=nil{message("安装未完成。请先关闭正在运行的共研 AI，再重试。\n"+err.Error(),16);os.Exit(1)}}
func main(){
 dir:=filepath.Join(os.Getenv("LOCALAPPDATA"),"GongyanAI")
 if message("将安装到当前用户目录，并创建桌面快捷方式。\n"+dir+"\n已有会议数据将保留。\n\n是否安装？",36)!=6{return}
 z,err:=zip.NewReader(bytes.NewReader(payload),int64(len(payload)));fail(err)
 for _,f:=range z.File{
  if f.FileInfo().IsDir(){continue}
  if !filepath.IsLocal(f.Name){os.Exit(1)}
  path:=filepath.Join(dir,filepath.FromSlash(f.Name))
  fail(os.MkdirAll(filepath.Dir(path),0755))
  in,err:=f.Open();fail(err)
  file,err:=os.Create(path);fail(err)
  _,err=io.Copy(file,in);file.Close();in.Close();fail(err)
 }
 // Invoke a static, bundled script with a path argument. No policy or privilege changes.
 desktop:=os.Getenv("USERPROFILE")
 if !regexp.MustCompile("(?i)^[A-Z]:").MatchString(desktop){desktop=dir}
 cmd:=exec.Command("wscript.exe","//B",filepath.Join(dir,"shortcut.vbs"))
 if err:=cmd.Run();err!=nil{message("文件已安装。请在此目录双击 Start.cmd\n"+dir,64);return}
 if message("安装完成。以后可双击桌面上的 Gongyan AI。\n现在打开吗？",36)==6{
   proc:=exec.Command("cmd.exe","/c","Start.cmd");proc.Dir=dir;fail(proc.Start())
 }
}
