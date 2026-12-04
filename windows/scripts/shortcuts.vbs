' Creates the desktop and Start menu icons for all users.
Option Explicit
Dim shell, fso, root, place, link
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
For Each place In Array("AllUsersDesktop", "AllUsersPrograms")
    Set link = shell.CreateShortcut(shell.SpecialFolders(place) & "\Spare Parts System.lnk")
    link.TargetPath = shell.ExpandEnvironmentStrings("%SystemRoot%\System32\wscript.exe")
    link.Arguments = """" & root & "\scripts\start.vbs"""
    link.WorkingDirectory = root
    link.IconLocation = root & "\assets\app.ico"
    link.Save
Next
