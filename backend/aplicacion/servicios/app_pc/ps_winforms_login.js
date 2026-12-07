// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/app_pc/ps_winforms_login.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Genera la Parte 2 del cliente nativo Windows (PowerShell + .NET WinForms):
//   - Ventana de inicio de sesión único (solo se muestra si no hay sesión).
//   - Ventana de guía de actualización paso a paso cuando la versión instalada
//     no es compatible con la aplicación web.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `backend/aplicacion/servicios/generador_app_pc.js`.
// ==============================================================================

/**
 * Construye las vistas WinForms de Inicio de Sesión y Actualización Requerida.
 */
export function generarBloqueWinFormsLogin() {
  return `
function Show-VentanaLogin {
  $f = New-Object System.Windows.Forms.Form
  $f.Text = 'Contigo Notificaciones PC'
  $f.Size = New-Object System.Drawing.Size(430, 430)
  $f.StartPosition = 'CenterScreen'
  $f.FormBorderStyle = 'FixedDialog'
  $f.MaximizeBox = $false
  $f.BackColor = [System.Drawing.Color]::White
  $f.TopMost = $true
  $f.Font = New-Object System.Drawing.Font('Segoe UI', 9.5)

  $cab = New-Object System.Windows.Forms.Panel
  $cab.Dock = 'Top'; $cab.Height = 105
  $cab.BackColor = [System.Drawing.Color]::FromArgb(40, 45, 140)
  $f.Controls.Add($cab)

  $lblTag = New-Object System.Windows.Forms.Label
  $lblTag.Text = "CONTIGO CALL CENTER · APP PC v$($script:APP_VERSION)"
  $lblTag.ForeColor = [System.Drawing.Color]::FromArgb(199, 210, 254)
  $lblTag.Font = New-Object System.Drawing.Font('Segoe UI', 8, [System.Drawing.FontStyle]::Bold)
  $lblTag.Location = New-Object System.Drawing.Point(20, 14); $lblTag.AutoSize = $true
  $cab.Controls.Add($lblTag)

  $lblTit = New-Object System.Windows.Forms.Label
  $lblTit.Text = 'Activar Notificaciones en PC'
  $lblTit.ForeColor = [System.Drawing.Color]::White
  $lblTit.Font = New-Object System.Drawing.Font('Segoe UI', 14, [System.Drawing.FontStyle]::Bold)
  $lblTit.Location = New-Object System.Drawing.Point(20, 36); $lblTit.AutoSize = $true
  $cab.Controls.Add($lblTit)

  $lblSub = New-Object System.Windows.Forms.Label
  $lblSub.Text = 'Inicia sesión una vez. Quedará siempre activa en segundo plano.'
  $lblSub.ForeColor = [System.Drawing.Color]::FromArgb(224, 231, 255)
  $lblSub.Location = New-Object System.Drawing.Point(20, 68); $lblSub.AutoSize = $true
  $cab.Controls.Add($lblSub)

  $lblU = New-Object System.Windows.Forms.Label
  $lblU.Text = 'Correo corporativo, usuario o cédula'
  $lblU.Font = New-Object System.Drawing.Font('Segoe UI', 9, [System.Drawing.FontStyle]::Bold)
  $lblU.Location = New-Object System.Drawing.Point(22, 122); $lblU.AutoSize = $true
  $f.Controls.Add($lblU)

  $txtU = New-Object System.Windows.Forms.TextBox
  $txtU.Location = New-Object System.Drawing.Point(22, 144); $txtU.Size = New-Object System.Drawing.Size(370, 28)
  $f.Controls.Add($txtU)

  $lblC = New-Object System.Windows.Forms.Label
  $lblC.Text = 'Contraseña'
  $lblC.Font = New-Object System.Drawing.Font('Segoe UI', 9, [System.Drawing.FontStyle]::Bold)
  $lblC.Location = New-Object System.Drawing.Point(22, 182); $lblC.AutoSize = $true
  $f.Controls.Add($lblC)

  $txtC = New-Object System.Windows.Forms.TextBox
  $txtC.UseSystemPasswordChar = $true
  $txtC.Location = New-Object System.Drawing.Point(22, 204); $txtC.Size = New-Object System.Drawing.Size(370, 28)
  $f.Controls.Add($txtC)

  $lblS = New-Object System.Windows.Forms.Label
  $lblS.Text = 'Servidor web'
  $lblS.Font = New-Object System.Drawing.Font('Segoe UI', 8.5, [System.Drawing.FontStyle]::Bold)
  $lblS.ForeColor = [System.Drawing.Color]::FromArgb(100, 116, 139)
  $lblS.Location = New-Object System.Drawing.Point(22, 242); $lblS.AutoSize = $true
  $f.Controls.Add($lblS)

  $txtS = New-Object System.Windows.Forms.TextBox
  $txtS.Text = $script:ServerUrl
  $txtS.Location = New-Object System.Drawing.Point(22, 262); $txtS.Size = New-Object System.Drawing.Size(370, 26)
  $f.Controls.Add($txtS)

  $lblErr = New-Object System.Windows.Forms.Label
  $lblErr.ForeColor = [System.Drawing.Color]::FromArgb(185, 28, 28)
  $lblErr.Font = New-Object System.Drawing.Font('Segoe UI', 8.5, [System.Drawing.FontStyle]::Bold)
  $lblErr.Location = New-Object System.Drawing.Point(22, 296); $lblErr.Size = New-Object System.Drawing.Size(370, 32)
  $f.Controls.Add($lblErr)

  $btn = New-Object System.Windows.Forms.Button
  $btn.Text = 'Iniciar Sesión y Activar en Segundo Plano'
  $btn.BackColor = [System.Drawing.Color]::FromArgb(40, 45, 140)
  $btn.ForeColor = [System.Drawing.Color]::White
  $btn.FlatStyle = 'Flat'; $btn.FlatAppearance.BorderSize = 0
  $btn.Font = New-Object System.Drawing.Font('Segoe UI', 9.5, [System.Drawing.FontStyle]::Bold)
  $btn.Location = New-Object System.Drawing.Point(22, 334); $btn.Size = New-Object System.Drawing.Size(370, 40)
  $btn.Cursor = [System.Windows.Forms.Cursors]::Hand
  $f.Controls.Add($btn)
  $f.AcceptButton = $btn

  $script:loginOk = $false
  $btn.Add_Click({
    $u = $txtU.Text.Trim(); $c = $txtC.Text
    if ([string]::IsNullOrWhiteSpace($u) -or [string]::IsNullOrWhiteSpace($c)) {
      $lblErr.Text = 'Ingresa tu usuario/cédula y contraseña.'
      return
    }
    if ($txtS.Text.Trim() -match '^https?://') {
      $script:ServerUrl = Normalizar-UrlServidor $txtS.Text.Trim()
      Set-Content -Path $script:ServerPath -Value $script:ServerUrl -Encoding UTF8
    }
    $btn.Enabled = $false; $btn.Text = 'Verificando credenciales...'; $lblErr.Text = ''
    $f.Refresh()
    $res = Invoke-ApiJson 'POST' '/api/autenticacion/iniciar-sesion' @{ identificador = $u; clave = $c }
    $btn.Enabled = $true; $btn.Text = 'Iniciar Sesión y Activar en Segundo Plano'
    if (-not $res.ok -or -not $res.data.usuario) {
      $lblErr.Text = if ($res.error) { $res.error } else { 'Credenciales incorrectas.' }
      return
    }
    $tok = if ($res.data.token) { $res.data.token } else { $res.data.token_simulado }
    Guardar-SesionLocal $res.data.usuario $tok
    $script:loginOk = $true
    $f.Close()
  })

  [void]$f.ShowDialog()
  return $script:loginOk
}

function Show-VentanaActualizacion($info) {
  if ($null -ne $script:VentanaUpdate -and -not $script:VentanaUpdate.IsDisposed) { return }
  $f = New-Object System.Windows.Forms.Form
  $f.Text = 'Actualización Requerida - Contigo Notificaciones PC'
  $f.Size = New-Object System.Drawing.Size(460, 420)
  $f.StartPosition = 'CenterScreen'; $f.FormBorderStyle = 'FixedDialog'; $f.MaximizeBox = $false
  $f.BackColor = [System.Drawing.Color]::White; $f.TopMost = $true
  $f.Font = New-Object System.Drawing.Font('Segoe UI', 9.5)

  $cab = New-Object System.Windows.Forms.Panel
  $cab.Dock = 'Top'; $cab.Height = 96; $cab.BackColor = [System.Drawing.Color]::FromArgb(180, 83, 9)
  $f.Controls.Add($cab)

  $lblT = New-Object System.Windows.Forms.Label
  $lblT.Text = "ACTUALIZACIÓN REQUERIDA (App v$($script:APP_VERSION) -> Web v$($info.version_web))"
  $lblT.ForeColor = [System.Drawing.Color]::FromArgb(254, 243, 199)
  $lblT.Font = New-Object System.Drawing.Font('Segoe UI', 8, [System.Drawing.FontStyle]::Bold)
  $lblT.Location = New-Object System.Drawing.Point(18, 14); $lblT.AutoSize = $true
  $cab.Controls.Add($lblT)

  $lblH = New-Object System.Windows.Forms.Label
  $lblH.Text = 'Versión incompatible con la App Web'
  $lblH.ForeColor = [System.Drawing.Color]::White
  $lblH.Font = New-Object System.Drawing.Font('Segoe UI', 13, [System.Drawing.FontStyle]::Bold)
  $lblH.Location = New-Object System.Drawing.Point(18, 36); $lblH.AutoSize = $true
  $cab.Controls.Add($lblH)

  $pasosTxt = if ($info.pasos_actualizacion) { ($info.pasos_actualizacion -join "\`r\`n\`r\`n") } else { 'Descarga e instala la nueva versión desde la plataforma web.' }
  $box = New-Object System.Windows.Forms.TextBox
  $box.Multiline = $true; $box.ReadOnly = $true; $box.BorderStyle = 'FixedSingle'
  $box.BackColor = [System.Drawing.Color]::FromArgb(255, 251, 235)
  $box.ForeColor = [System.Drawing.Color]::FromArgb(120, 53, 15)
  $box.Text = "$($info.mensaje)\`r\`n\`r\`n$pasosTxt"
  $box.Location = New-Object System.Drawing.Point(18, 112); $box.Size = New-Object System.Drawing.Size(408, 196)
  $f.Controls.Add($box)

  $urlDesc = if ($info.url_descarga) { [string]$info.url_descarga } else { "$($script:ServerUrl)/api/coordinador/descargar-app-pc" }
  $btnD = New-Object System.Windows.Forms.Button
  $btnD.Text = 'Descargar nueva versión ahora'
  $btnD.BackColor = [System.Drawing.Color]::FromArgb(180, 83, 9); $btnD.ForeColor = [System.Drawing.Color]::White
  $btnD.FlatStyle = 'Flat'; $btnD.FlatAppearance.BorderSize = 0
  $btnD.Font = New-Object System.Drawing.Font('Segoe UI', 9.5, [System.Drawing.FontStyle]::Bold)
  $btnD.Location = New-Object System.Drawing.Point(18, 322); $btnD.Size = New-Object System.Drawing.Size(408, 40)
  $btnD.Add_Click({ Start-Process $urlDesc })
  $f.Controls.Add($btnD)

  $script:VentanaUpdate = $f
  $f.Show()
}
`
}

export default { generarBloqueWinFormsLogin }
