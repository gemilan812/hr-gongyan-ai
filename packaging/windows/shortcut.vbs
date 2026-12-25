Set shell = CreateObject("WScript.Shell")
base = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
Set link = shell.CreateShortcut(shell.SpecialFolders("Desktop") & "\Gongyan AI.lnk")
link.TargetPath = base & "\node.exe"
link.Arguments = Chr(34) & base & "\launcher.mjs" & Chr(34)
link.WorkingDirectory = base
link.Description = "Gongyan AI"
link.Save
