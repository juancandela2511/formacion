// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/app_pc/guardian_vbs_hta.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Genera el bloque JavaScript que instala y ejecuta un guardián silencioso en
//   segundo plano (`guardian_notificaciones.vbs` vía `wscript.exe`, sin ventana
//   ni punto en pantalla). Aunque el usuario cierre la ventana `.hta`, el
//   guardián sigue consultando cada 5 segundos y vuelve a abrir la alerta en
//   pantalla hasta que el usuario pulse "Confirmar Leído".
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `backend/aplicacion/servicios/app_pc/logica_cliente_hta.js`.
// ==============================================================================

/**
 * Construye el código VBScript del guardián silencioso de notificaciones.
 * Usa `Win32_Process` para garantizar instancia única y `MSXML2.XMLHTTP`
 * para detectar anuncios pendientes o versiones incompatibles.
 */
function construirContenidoGuardianVbs(versionAppPc) {
  const ver = String(versionAppPc || '1.0.0').replace(/"/g, '')
  return [
    'On Error Resume Next',
    'Dim fso, shell, wmi, appDir, sessionPath, serverPath, htaPath, appVer',
    'Set fso = CreateObject("Scripting.FileSystemObject")',
    'Set shell = CreateObject("WScript.Shell")',
    'Set wmi = GetObject("winmgmts:root\\cimv2")',
    `appVer = "${ver}"`,
    'Dim localApp',
    'localApp = shell.ExpandEnvironmentStrings("%LOCALAPPDATA%")',
    'If localApp = "" Or localApp = "%LOCALAPPDATA%" Then localApp = shell.ExpandEnvironmentStrings("%APPDATA%")',
    'appDir = localApp & "\\ContigoNotificaciones"',
    'sessionPath = appDir & "\\sesion.json"',
    'serverPath = appDir & "\\servidor.txt"',
    'htaPath = appDir & "\\Contigo_Notificaciones_PC.hta"',
    '',
    'Function ContarProcesos(nombreExe, filtroCmd)',
    '  Dim procs, p, c',
    '  c = 0',
    '  Set procs = wmi.ExecQuery("SELECT CommandLine FROM Win32_Process WHERE Name = \'" & nombreExe & "\'")',
    '  For Each p In procs',
    '    If InStr(1, CStr(p.CommandLine & ""), filtroCmd, 1) > 0 Then c = c + 1',
    '  Next',
    '  ContarProcesos = c',
    'End Function',
    '',
    'If ContarProcesos("wscript.exe", "guardian_notificaciones.vbs") > 1 Then WScript.Quit',
    '',
    'Function LeerTexto(ruta)',
    '  LeerTexto = ""',
    '  If Not fso.FileExists(ruta) Then Exit Function',
    '  Dim ts',
    '  Err.Clear',
    '  Set ts = fso.OpenTextFile(ruta, 1, False, -1)',
    '  If Err.Number = 0 Then',
    '    If Not ts.AtEndOfStream Then LeerTexto = ts.ReadAll',
    '    ts.Close',
    '    Exit Function',
    '  End If',
    '  Err.Clear',
    '  Set ts = fso.OpenTextFile(ruta, 1, False, 0)',
    '  If Err.Number = 0 Then',
    '    If Not ts.AtEndOfStream Then LeerTexto = ts.ReadAll',
    '    ts.Close',
    '  End If',
    'End Function',
    '',
    'Function ExtraerUsuarioId(jsonTxt)',
    '  Dim re, m',
    '  Set re = New RegExp',
    '  re.Pattern = """id""\\s*:\\s*(\\d+)"',
    '  re.IgnoreCase = True',
    '  Set m = re.Execute(jsonTxt)',
    '  If m.Count > 0 Then ExtraerUsuarioId = m(0).SubMatches(0) Else ExtraerUsuarioId = ""',
    'End Function',
    '',
    'Function ExtraerIdentificador(jsonTxt)',
    '  Dim re, m',
    '  Set re = New RegExp',
    '  re.Pattern = """identificador_acceso""\\s*:\\s*""([^""]+)"""',
    '  re.IgnoreCase = True',
    '  Set m = re.Execute(jsonTxt)',
    '  If m.Count > 0 Then ExtraerIdentificador = m(0).SubMatches(0) Else ExtraerIdentificador = ""',
    'End Function',
    '',
    'Function HayPendientesOIncompatible(srv, uid, ident)',
    '  HayPendientesOIncompatible = False',
    '  Dim xhr, url, resp, srvClean',
    '  srvClean = Replace(srv, "http://localhost:", "http://127.0.0.1:", 1, -1, 1)',
    '  Err.Clear',
    '  Set xhr = CreateObject("MSXML2.ServerXMLHTTP.6.0")',
    '  If Err.Number <> 0 Then',
    '    Err.Clear',
    '    Set xhr = CreateObject("MSXML2.XMLHTTP")',
    '  End If',
    '  url = srvClean & "/api/coordinador/notificaciones-pendientes?usuario_id=" & uid & "&identificador=" & ident & "&version_app=" & appVer & "&_t=" & Replace(CStr(Timer), ",", ".")',
    '  Err.Clear',
    '  xhr.Open "GET", url, False',
    '  xhr.SetRequestHeader "Accept", "application/json"',
    '  xhr.SetRequestHeader "X-App-PC-Version", appVer',
    '  xhr.Send',
    '  If Err.Number = 0 And xhr.Status >= 200 And xhr.Status < 300 Then',
    '    resp = CStr(xhr.ResponseText & "")',
    '    If InStr(1, resp, """clave"":", 1) > 0 Or InStr(1, resp, """compatible"":false", 1) > 0 Then',
    '      HayPendientesOIncompatible = True',
    '    End If',
    '  End If',
    'End Function',
    '',
    'Do',
    '  If fso.FileExists(htaPath) And fso.FileExists(sessionPath) Then',
    '    Dim sesRaw, srvRaw, uid, ident',
    '    sesRaw = LeerTexto(sessionPath)',
    '    srvRaw = Trim(Replace(Replace(LeerTexto(serverPath), vbCr, ""), vbLf, ""))',
    '    uid = ExtraerUsuarioId(sesRaw)',
    '    ident = ExtraerIdentificador(sesRaw)',
    '    If (uid <> "" Or ident <> "") And Left(LCase(srvRaw), 4) = "http" Then',
    '      If Right(srvRaw, 1) = "/" Then srvRaw = Left(srvRaw, Len(srvRaw) - 1)',
    '      If ContarProcesos("mshta.exe", "Contigo_Notificaciones_PC.hta") = 0 Then',
    '        If HayPendientesOIncompatible(srvRaw, uid, ident) Then',
    '          Dim fFlag',
    '          Set fFlag = fso.CreateTextFile(appDir & "\\modo_alerta.flag", True, False)',
    '          fFlag.Write "1"',
    '          fFlag.Close',
    '          shell.Run "mshta.exe """ & htaPath & """", 1, False',
    '        End If',
    '      End If',
    '    End If',
    '  End If',
    '  WScript.Sleep 3000',
    'Loop',
  ].join('\r\n')
}

/**
 * Devuelve el bloque JS incrustado en el `.hta` encargado de escribir,
 * registrar en `HKCU\...\Run` y arrancar silenciosamente el guardián VBS.
 */
export function generarBloqueGuardianVbsHta(versionAppPc = '1.0.0') {
  const codigoVbsJson = JSON.stringify(construirContenidoGuardianVbs(versionAppPc))
  return `
    var CODIGO_GUARDIAN_VBS = ${codigoVbsJson};
    var guardianPath = "";

    function guardarTextoAscii(ruta, contenido) {
      if (!fso || !ruta) return;
      try {
        var f = fso.CreateTextFile(ruta, true, false);
        f.Write(String(contenido || ""));
        f.Close();
      } catch (e) {}
    }

    function instalarYArrancarGuardianVbs() {
      if (!fso || !shell || !appDir) return;
      try {
        guardianPath = appDir + "\\\\guardian_notificaciones.vbs";
        try {
          var wmi = GetObject("winmgmts:root\\\\cimv2");
          var procs = new Enumerator(wmi.ExecQuery("SELECT ProcessId, CommandLine FROM Win32_Process WHERE Name = 'wscript.exe'"));
          for (; !procs.atEnd(); procs.moveNext()) {
            var p = procs.item();
            if (p && p.CommandLine && String(p.CommandLine).toLowerCase().indexOf("guardian_notificaciones.vbs") >= 0) {
              try { p.Terminate(); } catch (eTerm) {}
            }
          }
        } catch (eWmi) {}
        guardarTextoAscii(guardianPath, CODIGO_GUARDIAN_VBS);
        try {
          shell.RegWrite(
            "HKCU\\\\Software\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Run\\\\ContigoNotificaciones",
            'wscript.exe "' + guardianPath + '"',
            "REG_SZ"
          );
        } catch (eReg) {}
        try {
          shell.Run('wscript.exe "' + guardianPath + '"', 0, false);
        } catch (eRun) {}
      } catch (eG) {}
    }
  `
}

export default { generarBloqueGuardianVbsHta }
