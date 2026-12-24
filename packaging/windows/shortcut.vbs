Set shell = CreateObject("WScript.Shell")
base = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
Set link = shell.CreateShortcut(shell.SpecialFolders("Desktop") & "\Gongyan AI.lnk")
link.TargetPath = base & "\Start.cmd"
link.WorkingDirectory = base
link.Save
