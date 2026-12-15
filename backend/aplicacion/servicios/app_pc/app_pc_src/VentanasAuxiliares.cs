// ==============================================================================
// MAPA DEL ARCHIVO: backend/app_pc_src/VentanasAuxiliares.cs
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Implementa las ventanas nativas WinForms de Inicio de Sesión (una sola vez)
//   y de Actualización Requerida cuando la versión del ejecutable no sea
//   compatible con la plataforma web.
//
// ¿Con qué otros archivos se conecta?
//   - Consume `NucleoApi` desde: `./NucleoApi.cs`.
//   - Invocado por: `./Program.cs`.
// ==============================================================================

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Text;
using System.Windows.Forms;

namespace ContigoNotificacionesPC
{
    public class VentanaLogin : Form
    {
        public bool LoginExitoso { get; private set; }
        private readonly TextBox txtUsuario;
        private readonly TextBox txtClave;
        private readonly TextBox txtServidor;
        private readonly Label lblError;
        private readonly Button btnEntrar;

        /// <summary>Construye la ventana de inicio de sesión único para activar el servicio.</summary>
        public VentanaLogin()
        {
            Text = "Contigo Notificaciones PC";
            Size = new Size(430, 435);
            StartPosition = FormStartPosition.CenterScreen;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            BackColor = Color.White;
            TopMost = true;
            Font = new Font("Segoe UI", 9.5f);

            var cab = new Panel { Dock = DockStyle.Top, Height = 104, BackColor = Color.FromArgb(40, 45, 140) };
            cab.Controls.Add(new Label
            {
                Text = "CONTIGO CALL CENTER · APP PC v" + NucleoApi.VersionApp,
                ForeColor = Color.FromArgb(199, 210, 254),
                Font = new Font("Segoe UI", 8f, FontStyle.Bold),
                Location = new Point(20, 14),
                AutoSize = true
            });
            cab.Controls.Add(new Label
            {
                Text = "Activar Notificaciones en PC",
                ForeColor = Color.White,
                Font = new Font("Segoe UI", 14f, FontStyle.Bold),
                Location = new Point(20, 36),
                AutoSize = true
            });
            cab.Controls.Add(new Label
            {
                Text = "Inicia sesión una vez. Quedará siempre activa en segundo plano.",
                ForeColor = Color.FromArgb(224, 231, 255),
                Location = new Point(20, 68),
                AutoSize = true
            });
            Controls.Add(cab);

            Controls.Add(new Label { Text = "Correo corporativo, usuario o cédula", Font = new Font("Segoe UI", 9f, FontStyle.Bold), Location = new Point(22, 120), AutoSize = true });
            txtUsuario = new TextBox { Location = new Point(22, 142), Size = new Size(370, 28) };
            Controls.Add(txtUsuario);

            Controls.Add(new Label { Text = "Contraseña", Font = new Font("Segoe UI", 9f, FontStyle.Bold), Location = new Point(22, 180), AutoSize = true });
            txtClave = new TextBox { Location = new Point(22, 202), Size = new Size(370, 28), UseSystemPasswordChar = true };
            Controls.Add(txtClave);

            Controls.Add(new Label { Text = "URL del servidor web", ForeColor = Color.FromArgb(100, 116, 139), Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), Location = new Point(22, 240), AutoSize = true });
            txtServidor = new TextBox { Location = new Point(22, 260), Size = new Size(370, 26), Text = NucleoApi.ServerUrl };
            Controls.Add(txtServidor);

            lblError = new Label { ForeColor = Color.FromArgb(185, 28, 28), Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), Location = new Point(22, 294), Size = new Size(370, 32) };
            Controls.Add(lblError);

            btnEntrar = new Button
            {
                Text = "Iniciar Sesión y Activar en Segundo Plano",
                BackColor = Color.FromArgb(40, 45, 140),
                ForeColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
                Location = new Point(22, 334),
                Size = new Size(370, 42),
                Cursor = Cursors.Hand
            };
            btnEntrar.FlatAppearance.BorderSize = 0;
            btnEntrar.Click += (s, e) => IntentarLogin();
            Controls.Add(btnEntrar);
            AcceptButton = btnEntrar;
        }

        private void IntentarLogin()
        {
            string u = txtUsuario.Text.Trim();
            string c = txtClave.Text;
            if (string.IsNullOrEmpty(u) || string.IsNullOrEmpty(c))
            {
                lblError.Text = "Ingresa tu usuario/cédula y contraseña.";
                return;
            }
            string srv = txtServidor.Text.Trim();
            if (srv.StartsWith("http", StringComparison.OrdinalIgnoreCase))
            {
                NucleoApi.ServerUrl = NucleoApi.NormalizarUrl(srv);
                try { File.WriteAllText(NucleoApi.ServerPath, NucleoApi.ServerUrl, Encoding.UTF8); } catch { }
            }

            btnEntrar.Enabled = false;
            btnEntrar.Text = "Verificando credenciales...";
            lblError.Text = "";
            Refresh();

            string err;
            var res = NucleoApi.PeticionJson("POST", "/api/autenticacion/iniciar-sesion", new Dictionary<string, object> { { "identificador", u }, { "clave", c } }, out err);
            btnEntrar.Enabled = true;
            btnEntrar.Text = "Iniciar Sesión y Activar en Segundo Plano";

            if (res == null || !res.ContainsKey("usuario") || !(res["usuario"] is Dictionary<string, object>))
            {
                lblError.Text = !string.IsNullOrEmpty(err) ? err : "Credenciales incorrectas.";
                return;
            }
            string tok = NucleoApi.LeerStr(res, "token", NucleoApi.LeerStr(res, "token_simulado", ""));
            NucleoApi.GuardarSesion((Dictionary<string, object>)res["usuario"], tok);
            LoginExitoso = true;
            Close();
        }
    }

    public class VentanaActualizacion : Form
    {
        /// <summary>Muestra la guía paso a paso cuando la versión no es compatible con la web.</summary>
        public VentanaActualizacion(Dictionary<string, object> info)
        {
            Text = "Actualización Requerida - Contigo Notificaciones PC";
            Size = new Size(460, 420);
            StartPosition = FormStartPosition.CenterScreen;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            BackColor = Color.White;
            TopMost = true;
            Font = new Font("Segoe UI", 9.5f);

            string vWeb = NucleoApi.LeerStr(info, "version_web", "nueva");
            var cab = new Panel { Dock = DockStyle.Top, Height = 96, BackColor = Color.FromArgb(180, 83, 9) };
            cab.Controls.Add(new Label { Text = "ACTUALIZACIÓN REQUERIDA (App v" + NucleoApi.VersionApp + " -> Web v" + vWeb + ")", ForeColor = Color.FromArgb(254, 243, 199), Font = new Font("Segoe UI", 8f, FontStyle.Bold), Location = new Point(18, 14), AutoSize = true });
            cab.Controls.Add(new Label { Text = "Versión incompatible con la App Web", ForeColor = Color.White, Font = new Font("Segoe UI", 13f, FontStyle.Bold), Location = new Point(18, 38), AutoSize = true });
            Controls.Add(cab);

            var sb = new StringBuilder();
            sb.AppendLine(NucleoApi.LeerStr(info, "mensaje", "Actualiza la App PC para seguir recibiendo anuncios."));
            sb.AppendLine();
            if (info != null && info.ContainsKey("pasos_actualizacion") && info["pasos_actualizacion"] is object[])
            {
                foreach (var p in (object[])info["pasos_actualizacion"]) sb.AppendLine(Convert.ToString(p));
            }

            Controls.Add(new TextBox
            {
                Multiline = true,
                ReadOnly = true,
                BorderStyle = BorderStyle.FixedSingle,
                BackColor = Color.FromArgb(255, 251, 235),
                ForeColor = Color.FromArgb(120, 53, 15),
                Text = sb.ToString(),
                Location = new Point(18, 112),
                Size = new Size(408, 196)
            });

            string urlDesc = NucleoApi.LeerStr(info, "url_descarga", NucleoApi.ServerUrl + "/api/coordinador/descargar-app-pc");
            var btn = new Button
            {
                Text = "Descargar nueva versión ahora",
                BackColor = Color.FromArgb(180, 83, 9),
                ForeColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
                Location = new Point(18, 322),
                Size = new Size(408, 42),
                Cursor = Cursors.Hand
            };
            btn.FlatAppearance.BorderSize = 0;
            btn.Click += (s, e) => { try { Process.Start(urlDesc); } catch { } };
            Controls.Add(btn);
        }
    }
}
