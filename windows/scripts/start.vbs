' One-click launcher: starts whatever is stopped, waits until the app answers, then opens it.
Option Explicit

Const URL = "http://127.0.0.1:8800/"
Const TITLE = "Spare Parts System"

Dim shell, fso, root, wmi
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
Set wmi = GetObject("winmgmts:\\.\root\cimv2")

EnsureRunning "SparePartsDB"
EnsureRunning "SparePartsWeb"

If Not WaitForApp(30) Then
    ' Services say they are running but the app does not answer: restart the web server once.
    shell.Run "cmd /c net stop SparePartsWeb & net start SparePartsWeb", 0, True
    If Not WaitForApp(60) Then
        MsgBox "The system did not start." & vbCrLf & vbCrLf & _
            "Restart the computer and try again. If it still fails, send the files in " & _
            root & "\logs to your support person.", vbCritical, TITLE
        WScript.Quit 1
    End If
End If

' One backup per day, in the background.
shell.Run """" & root & "\runtime\php\php.exe"" -c """ & root & "\conf\php.ini"" """ & _
    root & "\scripts\backup.php"" --daily", 0, False

OpenBrowser

Function ServiceState(name)
    Dim service
    ServiceState = "Missing"
    For Each service In wmi.ExecQuery("SELECT State FROM Win32_Service WHERE Name='" & name & "'")
        ServiceState = service.State
    Next
End Function

Sub EnsureRunning(name)
    Dim i
    If ServiceState(name) = "Missing" Then
        MsgBox "The system is not installed correctly (" & name & " is missing)." & vbCrLf & _
            "Run " & root & "\install.bat again.", vbCritical, TITLE
        WScript.Quit 1
    End If
    For i = 1 To 60
        Select Case ServiceState(name)
            Case "Running"
                Exit Sub
            Case "Stopped"
                shell.Run "net start " & name, 0, True
        End Select
        WScript.Sleep 1000
    Next
End Sub

Function WaitForApp(seconds)
    Dim i
    For i = 1 To seconds
        If AppAnswers() Then
            WaitForApp = True
            Exit Function
        End If
        WScript.Sleep 1000
    Next
    WaitForApp = False
End Function

Function AppAnswers()
    Dim http
    AppAnswers = False
    On Error Resume Next
    Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
    http.setTimeouts 2000, 2000, 5000, 30000
    http.Open "GET", URL, False
    http.Send
    If Err.Number = 0 Then AppAnswers = (http.Status < 500)
    Err.Clear
End Function

Sub OpenBrowser()
    Dim path
    For Each path In Array( _
        "%ProgramFiles%\Google\Chrome\Application\chrome.exe", _
        "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe", _
        "%LocalAppData%\Google\Chrome\Application\chrome.exe")
        path = shell.ExpandEnvironmentStrings(path)
        If fso.FileExists(path) Then
            shell.Run """" & path & """ --app=" & URL & " --start-maximized", 1, False
            Exit Sub
        End If
    Next
    For Each path In Array( _
        "%ProgramFiles%\Mozilla Firefox\firefox.exe", _
        "%ProgramFiles(x86)%\Mozilla Firefox\firefox.exe")
        path = shell.ExpandEnvironmentStrings(path)
        If fso.FileExists(path) Then
            shell.Run """" & path & """ -new-window " & URL, 1, False
            Exit Sub
        End If
    Next
    MsgBox "Please install Firefox from the folder " & root & "\prerequisites, then open the system again." & _
        vbCrLf & "Internet Explorer cannot show this system.", vbExclamation, TITLE
End Sub
