// ==============================================================================
// MAPA DEL ARCHIVO: backend/app_pc_src/VentanaNotificacion.cs
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Tarjeta nativa Windows WinForms (`TopMost = true`, sin bordes, sin barra de
//   tareas, sin botón de cerrar ni minimizar) que permanece superpuesta sobre
//   TODAS las pestañas y ventanas hasta que el usuario pulse "Confirmar Leído".
//
// ¿Con qué otros archivos se conecta?
//   - Usa: `./NucleoApi.cs`.
//   - Invocado por: `./Program.cs`.
// ==============================================================================

using System;
using System.Collections.Generic;
using System.Drawing;
using System.Windows.Forms;

namespace ContigoNotificacionesPC
{
    public class VentanaNotificacion : Form
    {
        private readonly Dictionary<string, object> notif;
        private readonly Button btnConfirmar;
        private bool bloqueado = true;

        /// <summary>Construye la tarjeta de anuncio fija siempre encima (`TopMost = true`).</summary>
        public VentanaNotificacion(Dictionary<string, object> n, int totalCola, Action alConfirmar)
        {
            notif = n;
            string cat = NucleoApi.LeerStr(n, "categoria_notificacion", "publicacion").ToLower();
            Color primario = cat == "incidencia" ? Color.FromArgb(190, 18, 60)
                : cat == "contenido_actualizado" ? Color.FromArgb(4, 120, 87)
                : Color.FromArgb(40, 45, 140);
            Color oscuro = cat == "incidencia" ? Color.FromArgb(159, 18, 57)
                : cat == "contenido_actualizado" ? Color.FromArgb(6, 95, 70)
                : Color.FromArgb(30, 34, 112);
            Color fondoBox = cat == "incidencia" ? Color.FromArgb(255, 241, 242)
                : cat == "contenido_actualizado" ? Color.FromArgb(240, 253, 250)
                : Color.FromArgb(248, 250, 252);
            string etq = cat == "incidencia" ? "INCIDENCIA OPERATIVA"
                : cat == "contenido_actualizado" ? "NUEVO CONTENIDO / ACTUALIZADO"
                : "NUEVA PUBLICACIÓN";

            Text = "Contigo Notificaciones PC";
            Size = new Size(430, 425);
            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            ControlBox = false;
            TopMost = true;
            StartPosition = FormStartPosition.Manual;
            Rectangle area = Screen.PrimaryScreen.WorkingArea;
            Location = new Point(Math.Max(12, area.Right - 448), area.Top + 18);
            BackColor = primario;
            Padding = new Padding(2);
            Font = new Font("Segoe UI", 9.5f);

            var inner = new Panel { Dock = DockStyle.Fill, BackColor = Color.White };
            Controls.Add(inner);

            var cab = new Panel { Dock = DockStyle.Top, Height = 106, BackColor = primario };
            cab.Controls.Add(new Label
            {
                Text = etq,
                ForeColor = Color.White,
                BackColor = oscuro,
                Font = new Font("Segoe UI", 7.5f, FontStyle.Bold),
                Padding = new Padding(6, 2, 6, 2),
                Location = new Point(18, 14),
                AutoSize = true
            });
            if (totalCola > 1)
            {
                cab.Controls.Add(new Label
                {
                    Text = "1 de " + totalCola,
                    ForeColor = Color.White,
                    BackColor = Color.FromArgb(30, 41, 59),
                    Font = new Font("Segoe UI", 7.5f, FontStyle.Bold),
                    Padding = new Padding(6, 2, 6, 2),
                    Location = new Point(346, 14),
                    AutoSize = true
                });
            }
            cab.Controls.Add(new Label
            {
                Text = NucleoApi.LeerStr(n, "titulo", "Aviso importante"),
                ForeColor = Color.White,
                Font = new Font("Segoe UI", 13f, FontStyle.Bold),
                Location = new Point(18, 40),
                Size = new Size(390, 28)
            });
            cab.Controls.Add(new Label
            {
                Text = "Enviado por: " + NucleoApi.LeerStr(n, "creado_por", "Formador"),
                ForeColor = Color.FromArgb(226, 232, 240),
                Font = new Font("Segoe UI", 8.5f),
                Location = new Point(18, 72),
                AutoSize = true
            });
            inner.Controls.Add(cab);

            string fechaStr = FormatearFecha(NucleoApi.LeerStr(n, "fecha", ""));
            string areaStr = NucleoApi.LeerStr(n, "audiencia_area", "");
            inner.Controls.Add(new Label
            {
                Text = fechaStr + "   |   " + (string.IsNullOrEmpty(areaStr) ? "Comunicado oficial" : "Área: " + areaStr),
                ForeColor = Color.FromArgb(100, 116, 139),
                Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
                Location = new Point(18, 118),
                AutoSize = true
            });

            inner.Controls.Add(new Panel { BackColor = primario, Location = new Point(18, 142), Size = new Size(4, 178) });
            inner.Controls.Add(new TextBox
            {
                Multiline = true,
                ReadOnly = true,
                ScrollBars = ScrollBars.Vertical,
                BorderStyle = BorderStyle.FixedSingle,
                BackColor = fondoBox,
                ForeColor = Color.FromArgb(30, 41, 59),
                Font = new Font("Segoe UI", 10f),
                Text = NucleoApi.LeerStr(n, "texto", "Tienes una nueva notificación disponible."),
                Location = new Point(22, 142),
                Size = new Size(386, 178)
            });

            var pie = new Panel { Dock = DockStyle.Bottom, Height = 82, BackColor = Color.FromArgb(248, 250, 252) };
            pie.Controls.Add(new Label
            {
                Text = "Confirma la lectura para registrar tu trazabilidad y cerrar este anuncio.",
                ForeColor = Color.FromArgb(100, 116, 139),
                Font = new Font("Segoe UI", 8f),
                TextAlign = ContentAlignment.MiddleCenter,
                Location = new Point(10, 8),
                Size = new Size(406, 18)
            });

            btnConfirmar = new Button
            {
                Text = "✓  Confirmar Leído",
                BackColor = primario,
                ForeColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 10f, FontStyle.Bold),
                Location = new Point(18, 30),
                Size = new Size(390, 40),
                Cursor = Cursors.Hand
            };
            btnConfirmar.FlatAppearance.BorderSize = 0;
            btnConfirmar.Click += (s, e) => ConfirmarLectura(alConfirmar);
            pie.Controls.Add(btnConfirmar);
            inner.Controls.Add(pie);
        }

        /// <summary>Impide cerrar con Alt+F4 o sistema hasta confirmar lectura.</summary>
        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (bloqueado) e.Cancel = true;
            base.OnFormClosing(e);
        }

        private void ConfirmarLectura(Action alConfirmar)
        {
            btnConfirmar.Enabled = false;
            btnConfirmar.Text = "Registrando confirmación...";
            Refresh();
            string clave = Uri.EscapeDataString(NucleoApi.LeerStr(notif, "clave", ""));
            var payload = new Dictionary<string, object>
            {
                { "usuario_id", NucleoApi.SesionUsuario["id"] },
                { "identificador_acceso", NucleoApi.LeerStr(NucleoApi.SesionUsuario, "identificador_acceso", "") },
                { "nombre_completo", NucleoApi.LeerStr(NucleoApi.SesionUsuario, "nombre_completo", "") },
                { "rol", NucleoApi.LeerStr(NucleoApi.SesionUsuario, "rol", "aprendiz") },
                { "origen_confirmacion", "app_pc" }
            };
            string err;
            var res = NucleoApi.PeticionJson("POST", "/api/coordinador/notificaciones/" + clave + "/confirmar-lectura", payload, out err);
            if (res == null)
            {
                btnConfirmar.Enabled = true;
                btnConfirmar.Text = "Reintentar Confirmar Leído";
                return;
            }
            bloqueado = false;
            Close();
            if (alConfirmar != null) alConfirmar();
        }

        private static string FormatearFecha(string iso)
        {
            DateTime dt;
            return DateTime.TryParse(iso, out dt) ? dt.ToLocalTime().ToString("dd/MM · HH:mm") : "Recién publicado";
        }
    }
}
