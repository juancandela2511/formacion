// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/app_pc/ps_winforms_alerta.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Genera la Parte 3 del cliente nativo Windows (PowerShell + .NET WinForms):
//   - Ventana de anuncio nativa `TopMost = $true`, sin bordes, sin minimizar ni
//     cerrar (`FormClosing` bloqueado hasta pulsar "Confirmar Leído"), siempre
//     superpuesta sobre TODAS las pestañas y aplicaciones de Windows.
//   - Bucle silencioso en segundo plano (`ApplicationContext` + `Timer` 5s) sin
//     ninguna ventana visible cuando no hay anuncios pendientes.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `backend/aplicacion/servicios/generador_app_pc.js`.
// ==============================================================================

/**
 * Construye la tarjeta nativa TopMost de notificaciones y el bucle silencioso.
 */
export function generarBloqueWinFormsAlerta() {
  return `
function Show-SiguienteNotificacion {
  if ($null -ne $script:NotifActiva) { return }
  if (-not $script:ColaNotif -or $script:ColaNotif.Count -eq 0) { return }

  $n = $script:ColaNotif[0]
  $script:NotifActiva = $n
  $script:BloqueadoCierre = $true
  $tema = Get-TemaCategoria $n.categoria_notificacion

  $f = New-Object System.Windows.Forms.Form
  $f.Text = 'Contigo Notificaciones PC'
  $f.Size = New-Object System.Drawing.Size(430, 420)
  $f.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::None
  $f.ShowInTaskbar = $false
  $f.ControlBox = $false
  $f.TopMost = $true
  $f.StartPosition = 'Manual'
  $area = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
  $f.Location = New-Object System.Drawing.Point(([Math]::Max(12, $area.Right - 448)), ($area.Top + 18))
  $f.BackColor = $tema.Primario
  $f.Padding = New-Object System.Windows.Forms.Padding(2)
  $f.Font = New-Object System.Drawing.Font('Segoe UI', 9.5)

  # Bloquear Alt+F4 y cualquier intento de cierre hasta confirmar lectura
  $f.Add_FormClosing({
    param($s, $e)
    if ($script:BloqueadoCierre) { $e.Cancel = $true }
  })

  $inner = New-Object System.Windows.Forms.Panel
  $inner.Dock = 'Fill'; $inner.BackColor = [System.Drawing.Color]::White
  $f.Controls.Add($inner)

  $cab = New-Object System.Windows.Forms.Panel
  $cab.Dock = 'Top'; $cab.Height = 104; $cab.BackColor = $tema.Primario
  $inner.Controls.Add($cab)

  $lblCat = New-Object System.Windows.Forms.Label
  $lblCat.Text = $tema.Etiqueta
  $lblCat.ForeColor = [System.Drawing.Color]::White
  $lblCat.BackColor = $tema.Hover
  $lblCat.Font = New-Object System.Drawing.Font('Segoe UI', 7.5, [System.Drawing.FontStyle]::Bold)
  $lblCat.Padding = New-Object System.Windows.Forms.Padding(6, 2, 6, 2)
  $lblCat.Location = New-Object System.Drawing.Point(18, 14); $lblCat.AutoSize = $true
  $cab.Controls.Add($lblCat)

  if ($script:ColaNotif.Count -gt 1) {
    $lblCola = New-Object System.Windows.Forms.Label
    $lblCola.Text = "1 de $($script:ColaNotif.Count)"
    $lblCola.ForeColor = [System.Drawing.Color]::White
    $lblCola.BackColor = [System.Drawing.Color]::FromArgb(30, 41, 59)
    $lblCola.Font = New-Object System.Drawing.Font('Segoe UI', 7.5, [System.Drawing.FontStyle]::Bold)
    $lblCola.Padding = New-Object System.Windows.Forms.Padding(6, 2, 6, 2)
    $lblCola.Location = New-Object System.Drawing.Point(348, 14); $lblCola.AutoSize = $true
    $cab.Controls.Add($lblCola)
  }

  $lblTit = New-Object System.Windows.Forms.Label
  $lblTit.Text = if ($n.titulo) { [string]$n.titulo } else { 'Aviso importante' }
  $lblTit.ForeColor = [System.Drawing.Color]::White
  $lblTit.Font = New-Object System.Drawing.Font('Segoe UI', 13, [System.Drawing.FontStyle]::Bold)
  $lblTit.Location = New-Object System.Drawing.Point(18, 40); $lblTit.Size = New-Object System.Drawing.Size(390, 28)
  $cab.Controls.Add($lblTit)

  $autor = if ($n.creado_por) { [string]$n.creado_por } else { 'Formador' }
  $lblAut = New-Object System.Windows.Forms.Label
  $lblAut.Text = "Enviado por: $autor"
  $lblAut.ForeColor = [System.Drawing.Color]::FromArgb(226, 232, 240)
  $lblAut.Font = New-Object System.Drawing.Font('Segoe UI', 8.5)
  $lblAut.Location = New-Object System.Drawing.Point(18, 72); $lblAut.AutoSize = $true
  $cab.Controls.Add($lblAut)

  $lblMeta = New-Object System.Windows.Forms.Label
  $areaTxt = if ($n.audiencia_area) { "Área: $($n.audiencia_area)" } else { 'Comunicado oficial' }
  $lblMeta.Text = "$(Formatear-FechaNotif $n.fecha)   |   $areaTxt"
  $lblMeta.ForeColor = [System.Drawing.Color]::FromArgb(100, 116, 139)
  $lblMeta.Font = New-Object System.Drawing.Font('Segoe UI', 8.5, [System.Drawing.FontStyle]::Bold)
  $lblMeta.Location = New-Object System.Drawing.Point(18, 116); $lblMeta.AutoSize = $true
  $inner.Controls.Add($lblMeta)

  $acento = New-Object System.Windows.Forms.Panel
  $acento.BackColor = $tema.Primario
  $acento.Location = New-Object System.Drawing.Point(18, 140); $acento.Size = New-Object System.Drawing.Size(4, 178)
  $inner.Controls.Add($acento)

  $txtCuerpo = New-Object System.Windows.Forms.TextBox
  $txtCuerpo.Multiline = $true; $txtCuerpo.ReadOnly = $true; $txtCuerpo.ScrollBars = 'Vertical'
  $txtCuerpo.BorderStyle = 'FixedSingle'; $txtCuerpo.BackColor = $tema.FondoBox
  $txtCuerpo.ForeColor = [System.Drawing.Color]::FromArgb(30, 41, 59)
  $txtCuerpo.Font = New-Object System.Drawing.Font('Segoe UI', 10)
  $txtCuerpo.Text = if ($n.texto) { [string]$n.texto } else { 'Tienes una nueva notificación disponible.' }
  $txtCuerpo.Location = New-Object System.Drawing.Point(22, 140); $txtCuerpo.Size = New-Object System.Drawing.Size(386, 178)
  $inner.Controls.Add($txtCuerpo)

  $pie = New-Object System.Windows.Forms.Panel
  $pie.Dock = 'Bottom'; $pie.Height = 82; $pie.BackColor = [System.Drawing.Color]::FromArgb(248, 250, 252)
  $inner.Controls.Add($pie)

  $lblAviso = New-Object System.Windows.Forms.Label
  $lblAviso.Text = 'Confirma la lectura para registrar tu trazabilidad y cerrar este anuncio.'
  $lblAviso.ForeColor = [System.Drawing.Color]::FromArgb(100, 116, 139)
  $lblAviso.Font = New-Object System.Drawing.Font('Segoe UI', 8)
  $lblAviso.TextAlign = 'MiddleCenter'
  $lblAviso.Location = New-Object System.Drawing.Point(10, 8); $lblAviso.Size = New-Object System.Drawing.Size(406, 18)
  $pie.Controls.Add($lblAviso)

  $btnOk = New-Object System.Windows.Forms.Button
  $btnOk.Text = '✓  Confirmar Leído'
  $btnOk.BackColor = $tema.Primario; $btnOk.ForeColor = [System.Drawing.Color]::White
  $btnOk.FlatStyle = 'Flat'; $btnOk.FlatAppearance.BorderSize = 0
  $btnOk.Font = New-Object System.Drawing.Font('Segoe UI', 10, [System.Drawing.FontStyle]::Bold)
  $btnOk.Location = New-Object System.Drawing.Point(18, 30); $btnOk.Size = New-Object System.Drawing.Size(390, 40)
  $btnOk.Cursor = [System.Windows.Forms.Cursors]::Hand
  $pie.Controls.Add($btnOk)

  $btnOk.Add_Click({
    $btnOk.Enabled = $false; $btnOk.Text = 'Registrando confirmación...'
    $f.Refresh()
    $claveEnc = [System.Uri]::EscapeDataString([string]$script:NotifActiva.clave)
    $payload = @{
      usuario_id = $script:SesionActual.id
      identificador_acceso = $script:SesionActual.identificador_acceso
      nombre_completo = $script:SesionActual.nombre_completo
      rol = $script:SesionActual.rol
      origen_confirmacion = 'app_pc'
    }
    $res = Invoke-ApiJson 'POST' "/api/coordinador/notificaciones/$claveEnc/confirmar-lectura" $payload
    if (-not $res.ok) {
      $btnOk.Enabled = $true; $btnOk.Text = 'Reintentar Confirmar Leído'
      return
    }
    $script:BloqueadoCierre = $false
    $f.Close(); $f.Dispose()
    $script:VentanaNotif = $null
    $script:NotifActiva = $null
    if ($script:ColaNotif.Count -gt 1) {
      $script:ColaNotif = @($script:ColaNotif | Select-Object -Skip 1)
    } else {
      $script:ColaNotif = @()
    }
    Show-SiguienteNotificacion
  })

  $script:VentanaNotif = $f
  $f.Show()
  $f.TopMost = $true
  $f.BringToFront()
}

function Consultar-NotificacionesPendientes {
  if ($null -eq $script:SesionActual -or $null -ne $script:NotifActiva) { return }
  $uid = [System.Uri]::EscapeDataString([string]$script:SesionActual.id)
  $ident = [System.Uri]::EscapeDataString([string]$script:SesionActual.identificador_acceso)
  $ver = [System.Uri]::EscapeDataString($script:APP_VERSION)
  $res = Invoke-ApiJson 'GET' "/api/coordinador/notificaciones-pendientes?usuario_id=$uid&identificador=$ident&version_app=$ver"
  if (-not $res.ok -or $null -eq $res.data) { return }
  if ($res.data.compatibilidad -and $res.data.compatibilidad.compatible -eq $false) {
    Show-VentanaActualizacion $res.data.compatibilidad
    return
  }
  $lista = @($res.data.notificaciones)
  if ($lista.Count -gt 0) {
    $script:ColaNotif = $lista
    Show-SiguienteNotificacion
  }
}

# Arranque principal: sesión única y bucle silencioso en segundo plano
Cargar-ConfiguracionLocal
if ($null -eq $script:SesionActual) {
  $ok = Show-VentanaLogin
  if (-not $ok) { exit 0 }
}

$script:TimerPoll = New-Object System.Windows.Forms.Timer
$script:TimerPoll.Interval = 4000
$script:TimerPoll.Add_Tick({ Consultar-NotificacionesPendientes })
$script:TimerPoll.Start()
Consultar-NotificacionesPendientes

# Bucle de eventos silencioso sin ventana visible
$ctx = New-Object System.Windows.Forms.ApplicationContext
[System.Windows.Forms.Application]::Run($ctx)
`
}

export default { generarBloqueWinFormsAlerta }
