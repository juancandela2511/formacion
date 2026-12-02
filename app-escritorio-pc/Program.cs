// ============================================================================
// CONTIGO CALL CENTER - APP NATIVA DE NOTIFICACIONES PARA WINDOWS (C# .NET 4.8)
// Compatible 100% con el compilador nativo csc.exe (C# 5.0) de Windows 10/11
// ============================================================================

using System;
using System.Collections;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Media;
using System.Net;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

namespace ContigoNotificacionesPC
{
    public class SesionUsuario
    {
        public int id { get; set; }
        public string identificador_acceso { get; set; }
        public string nombre_completo { get; set; }
        public string rol { get; set; }
    }

    public class NotificacionItem
    {
        public string clave { get; set; }
        public string categoria_notificacion { get; set; }
        public string titulo { get; set; }
        public string texto { get; set; }
        public string creado_por { get; set; }
        public string fecha { get; set; }
    }

    static class ConfigApp
    {
        public const string UrlServidorPorDefecto = "http://localhost:8000";

        public static string CarpetaApp
        {
            get
            {
                string baseDir = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
                string dir = Path.Combine(baseDir, "ContigoNotificaciones");
                if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
                return dir;
            }
        }

        public static string RutaSesion
        {
            get { return Path.Combine(CarpetaApp, "sesion.json"); }
        }

        public static string RutaServidor
        {
            get { return Path.Combine(CarpetaApp, "servidor.txt"); }
        }

        public static string RutaExeInstalado
        {
            get { return Path.Combine(CarpetaApp, "Contigo_Notificaciones_PC.exe"); }
        }

        public static string ObtenerUrlServidor()
        {
            try
            {
                if (File.Exists(RutaServidor))
                {
                    string u = File.ReadAllText(RutaServidor, Encoding.UTF8).Trim().TrimEnd('/');
                    if (!string.IsNullOrWhiteSpace(u)) return u;
                }
            }
            catch { }
            return UrlServidorPorDefecto.TrimEnd('/');
        }

        public static void GuardarUrlServidor(string url)
        {
            try
            {
                string limpia = (url ?? UrlServidorPorDefecto).Trim().TrimEnd('/');
                if (!string.IsNullOrWhiteSpace(limpia))
                {
                    File.WriteAllText(RutaServidor, limpia, Encoding.UTF8);
                }
            }
            catch { }
        }

        public static SesionUsuario CargarSesion()
        {
            try
            {
                if (!File.Exists(RutaSesion)) return null;
                string raw = File.ReadAllText(RutaSesion, Encoding.UTF8);
                var ser = new JavaScriptSerializer();
                var s = ser.Deserialize<SesionUsuario>(raw);
                if (s != null && s.id > 0 && !string.IsNullOrWhiteSpace(s.identificador_acceso))
                    return s;
            }
            catch { }
            return null;
        }

        public static void GuardarSesion(SesionUsuario sesion)
        {
            var ser = new JavaScriptSerializer();
            File.WriteAllText(RutaSesion, ser.Serialize(sesion), Encoding.UTF8);
        }

        public static void BorrarSesion()
        {
            try { if (File.Exists(RutaSesion)) File.Delete(RutaSesion); } catch { }
        }

        public static void InstalarAutoarranqueYAccesoDirecto()
        {
            try
            {
                string actual = Assembly.GetExecutingAssembly().Location;
                string destino = RutaExeInstalado;

                if (!string.IsNullOrEmpty(actual) &&
                    !string.Equals(actual, destino, StringComparison.OrdinalIgnoreCase))
                {
                    try { File.Copy(actual, destino, true); } catch { destino = actual; }
                }
                else
                {
                    destino = actual;
                }

                // 1. Arranque automatico silencioso al encender Windows (sin pedir Admin)
                using (RegistryKey rk = Registry.CurrentUser.OpenSubKey(
                    @"Software\Microsoft\Windows\CurrentVersion\Run", true))
                {
                    if (rk != null)
                    {
                        rk.SetValue("ContigoNotificacionesPC", "\"" + destino + "\" --silencioso");
                    }
                }

                // 2. Acceso directo en Menu Inicio para buscar "Contigo" en la barra de tareas
                try
                {
                    string programs = Environment.GetFolderPath(Environment.SpecialFolder.Programs);
                    string lnkPath = Path.Combine(programs, "Contigo Notificaciones PC.lnk");
                    Type wshType = Type.GetTypeFromProgID("WScript.Shell");
                    if (wshType != null)
                    {
                        dynamic wsh = Activator.CreateInstance(wshType);
                        dynamic shortcut = wsh.CreateShortcut(lnkPath);
                        shortcut.TargetPath = destino;
                        shortcut.WorkingDirectory = CarpetaApp;
                        shortcut.Description = "Alertas de Publicaciones, Contenido e Incidencias - Contigo Call Center";
                        shortcut.Save();
                    }
                }
                catch { }
            }
            catch { }
        }
    }

    static class ClienteHttpOnline
    {
        private static readonly JavaScriptSerializer Json = new JavaScriptSerializer();

        static ClienteHttpOnline()
        {
            ServicePointManager.SecurityProtocol =
                SecurityProtocolType.Tls12 | SecurityProtocolType.Tls11 | SecurityProtocolType.Tls;
        }

        public static SesionUsuario IniciarSesion(string urlBase, string identificador, string clave, out string error)
        {
            error = null;
            try
            {
                var payload = new Dictionary<string, object>
                {
                    { "identificador", identificador },
                    { "clave", clave }
                };
                string resp = PostJson(urlBase + "/api/autenticacion/iniciar-sesion", payload, out error);
                if (resp == null) return null;

                var root = Json.Deserialize<Dictionary<string, object>>(resp);
                if (root != null && root.ContainsKey("usuario"))
                {
                    var u = root["usuario"] as Dictionary<string, object>;
                    if (u != null)
                    {
                        return new SesionUsuario
                        {
                            id = Convert.ToInt32(u["id"]),
                            identificador_acceso = Convert.ToString(u["identificador_acceso"]),
                            nombre_completo = Convert.ToString(u["nombre_completo"]),
                            rol = Convert.ToString(u["rol"])
                        };
                    }
                }
                error = "Respuesta inesperada del servidor.";
                return null;
            }
            catch (Exception ex)
            {
                error = ex.Message;
                return null;
            }
        }

        public static List<NotificacionItem> ObtenerPendientes(string urlBase, SesionUsuario sesion)
        {
            var resultado = new List<NotificacionItem>();
            if (sesion == null) return resultado;

            try
            {
                string url = string.Format(
                    "{0}/api/coordinador/notificaciones-pendientes?usuario_id={1}&identificador={2}",
                    urlBase,
                    sesion.id,
                    Uri.EscapeDataString(sesion.identificador_acceso ?? ""));

                using (var wc = new WebClient())
                {
                    wc.Encoding = Encoding.UTF8;
                    wc.Headers[HttpRequestHeader.Accept] = "application/json";
                    string raw = wc.DownloadString(url);
                    var root = Json.Deserialize<Dictionary<string, object>>(raw);
                    if (root != null && root.ContainsKey("notificaciones"))
                    {
                        var lista = root["notificaciones"] as ArrayList;
                        if (lista != null)
                        {
                            foreach (var obj in lista)
                            {
                                var d = obj as Dictionary<string, object>;
                                if (d != null)
                                {
                                    resultado.Add(new NotificacionItem
                                    {
                                        clave = d.ContainsKey("clave") ? Convert.ToString(d["clave"]) : "",
                                        categoria_notificacion = d.ContainsKey("categoria_notificacion") ? Convert.ToString(d["categoria_notificacion"]) : "publicacion",
                                        titulo = d.ContainsKey("titulo") ? Convert.ToString(d["titulo"]) : "Aviso importante",
                                        texto = d.ContainsKey("texto") ? Convert.ToString(d["texto"]) : "",
                                        creado_por = d.ContainsKey("creado_por") ? Convert.ToString(d["creado_por"]) : "Formador",
                                        fecha = d.ContainsKey("fecha") ? Convert.ToString(d["fecha"]) : ""
                                    });
                                }
                            }
                        }
                    }
                }
            }
            catch { }
            return resultado;
        }

        public static bool ConfirmarLectura(string urlBase, string clave, SesionUsuario sesion, out string error)
        {
            var payload = new Dictionary<string, object>
            {
                { "usuario_id", sesion.id },
                { "identificador_acceso", sesion.identificador_acceso ?? "" },
                { "nombre_completo", sesion.nombre_completo ?? "" },
                { "rol", sesion.rol ?? "aprendiz" },
                { "origen_confirmacion", "app_pc" }
            };
            string url = urlBase + "/api/coordinador/notificaciones/" + Uri.EscapeDataString(clave) + "/confirmar-lectura";
            string resp = PostJson(url, payload, out error);
            return resp != null;
        }

        private static string PostJson(string url, object body, out string error)
        {
            error = null;
            try
            {
                using (var wc = new WebClient())
                {
                    wc.Encoding = Encoding.UTF8;
                    wc.Headers[HttpRequestHeader.ContentType] = "application/json; charset=utf-8";
                    wc.Headers[HttpRequestHeader.Accept] = "application/json";
                    return wc.UploadString(url, "POST", Json.Serialize(body));
                }
            }
            catch (WebException wex)
            {
                if (wex.Response != null)
                {
                    try
                    {
                        using (var sr = new StreamReader(wex.Response.GetResponseStream(), Encoding.UTF8))
                        {
                            string txt = sr.ReadToEnd();
                            var obj = Json.Deserialize<Dictionary<string, object>>(txt);
                            if (obj != null && obj.ContainsKey("detail"))
                            {
                                error = Convert.ToString(obj["detail"]);
                                return null;
                            }
                        }
                    }
                    catch { }
                }
                error = "No se pudo conectar con el servidor de Formacion Contigo.";
                return null;
            }
            catch (Exception ex)
            {
                error = ex.Message;
                return null;
            }
        }
    }

    public class VentanaLogin : Form
    {
        private readonly TextBox txtUsuario;
        private readonly TextBox txtClave;
        private readonly Label lblError;
        private readonly Button btnEntrar;

        public SesionUsuario SesionAutenticada { get; private set; }

        public VentanaLogin()
        {
            Text = "Contigo Notificaciones PC - Iniciar Sesion";
            Size = new Size(420, 355);
            StartPosition = FormStartPosition.CenterScreen;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            BackColor = Color.White;
            Font = new Font("Segoe UI", 9.5f);

            var header = new Panel { Dock = DockStyle.Top, Height = 92, BackColor = Color.FromArgb(40, 45, 140), Padding = new Padding(20, 14, 20, 10) };
            header.Controls.Add(new Label
            {
                Text = "CONTIGO CALL CENTER · APP PC",
                ForeColor = Color.FromArgb(147, 197, 253),
                Font = new Font("Segoe UI", 8f, FontStyle.Bold),
                AutoSize = true,
                Location = new Point(20, 14)
            });
            header.Controls.Add(new Label
            {
                Text = "Activar Notificaciones en Escritorio",
                ForeColor = Color.White,
                Font = new Font("Segoe UI", 13f, FontStyle.Bold),
                AutoSize = true,
                Location = new Point(20, 32)
            });
            header.Controls.Add(new Label
            {
                Text = "Inicia sesion una sola vez. Seguira activa aunque cierres la ventana.",
                ForeColor = Color.FromArgb(224, 231, 255),
                Font = new Font("Segoe UI", 8.5f),
                AutoSize = true,
                Location = new Point(20, 62)
            });
            Controls.Add(header);

            int y = 112;
            Controls.Add(new Label { Text = "Correo corporativo, usuario o cedula", Location = new Point(24, y), AutoSize = true, Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), ForeColor = Color.FromArgb(71, 85, 105) });
            y += 20;
            txtUsuario = new TextBox { Location = new Point(24, y), Width = 354 };
            Controls.Add(txtUsuario);

            y += 38;
            Controls.Add(new Label { Text = "Contrasena", Location = new Point(24, y), AutoSize = true, Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), ForeColor = Color.FromArgb(71, 85, 105) });
            y += 20;
            txtClave = new TextBox { Location = new Point(24, y), Width = 354, UseSystemPasswordChar = true };
            Controls.Add(txtClave);

            y += 34;
            lblError = new Label { Location = new Point(24, y), Size = new Size(354, 30), ForeColor = Color.FromArgb(185, 28, 28), Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), Visible = false };
            Controls.Add(lblError);

            y += 34;
            btnEntrar = new Button
            {
                Text = "Iniciar Sesion y Activar en PC",
                Location = new Point(24, y),
                Size = new Size(354, 38),
                BackColor = Color.FromArgb(40, 45, 140),
                ForeColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 10f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            btnEntrar.FlatAppearance.BorderSize = 0;
            btnEntrar.Click += (s, e) => EjecutarLogin();
            Controls.Add(btnEntrar);

            AcceptButton = btnEntrar;
        }

        private void EjecutarLogin()
        {
            string srv = ConfigApp.ObtenerUrlServidor();
            string u = txtUsuario.Text.Trim();
            string c = txtClave.Text;

            if (string.IsNullOrWhiteSpace(u) || string.IsNullOrWhiteSpace(c))
            {
                lblError.Text = "Completa usuario/cedula y contrasena.";
                lblError.Visible = true;
                return;
            }

            btnEntrar.Enabled = false;
            btnEntrar.Text = "Conectando...";
            lblError.Visible = false;
            Application.DoEvents();

            string err;
            var sesion = ClienteHttpOnline.IniciarSesion(srv, u, c, out err);
            if (sesion != null)
            {
                ConfigApp.GuardarSesion(sesion);
                SesionAutenticada = sesion;
                DialogResult = DialogResult.OK;
                Close();
            }
            else
            {
                lblError.Text = err ?? "Credenciales invalidas.";
                lblError.Visible = true;
                btnEntrar.Enabled = true;
                btnEntrar.Text = "Iniciar Sesion y Activar en PC";
            }
        }
    }

    public class VentanaNotificacionFija : Form
    {
        private bool confirmado = false;
        private readonly Button btnConfirmar;
        private readonly NotificacionItem item;
        private readonly SesionUsuario sesion;

        public VentanaNotificacionFija(NotificacionItem notif, SesionUsuario usuario)
        {
            item = notif;
            sesion = usuario;

            string cat = (notif.categoria_notificacion ?? "publicacion").ToLowerInvariant();
            Color colorPrincipal = Color.FromArgb(40, 45, 140);
            Color colorBadgeBg = Color.FromArgb(219, 234, 254);
            Color colorBadgeFg = Color.FromArgb(30, 58, 138);
            string etiqueta = "PUBLICACION NUEVA";

            if (cat == "incidencia")
            {
                colorPrincipal = Color.FromArgb(190, 18, 60);
                colorBadgeBg = Color.FromArgb(255, 228, 230);
                colorBadgeFg = Color.FromArgb(159, 18, 57);
                etiqueta = "INCIDENCIA OPERATIVA";
            }
            else if (cat == "contenido_actualizado")
            {
                colorPrincipal = Color.FromArgb(4, 120, 87);
                colorBadgeBg = Color.FromArgb(209, 250, 229);
                colorBadgeFg = Color.FromArgb(6, 95, 70);
                etiqueta = "NUEVO CONTENIDO / ACTUALIZADO";
            }

            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.Manual;
            TopMost = true;
            ShowInTaskbar = true;
            Size = new Size(405, 345);
            BackColor = Color.White;
            Font = new Font("Segoe UI", 9.5f);

            Rectangle area = Screen.PrimaryScreen.WorkingArea;
            Location = new Point(Math.Max(12, area.Right - Width - 16), area.Top + 16);

            Paint += (s, e) =>
            {
                using (var pen = new Pen(colorPrincipal, 3))
                {
                    e.Graphics.DrawRectangle(pen, 1, 1, Width - 3, Height - 3);
                }
            };

            var header = new Panel { Dock = DockStyle.Top, Height = 104, BackColor = colorPrincipal, Padding = new Padding(16, 12, 16, 10) };
            var lblBadge = new Label
            {
                Text = "  " + etiqueta + "  ",
                BackColor = colorBadgeBg,
                ForeColor = colorBadgeFg,
                Font = new Font("Segoe UI", 7.8f, FontStyle.Bold),
                AutoSize = true,
                Location = new Point(16, 12),
                Padding = new Padding(4, 2, 4, 2)
            };
            header.Controls.Add(lblBadge);

            header.Controls.Add(new Label
            {
                Text = string.IsNullOrWhiteSpace(notif.titulo) ? "Comunicado importante" : notif.titulo,
                ForeColor = Color.White,
                Font = new Font("Segoe UI", 11.5f, FontStyle.Bold),
                Location = new Point(16, 38),
                Size = new Size(370, 42)
            });

            header.Controls.Add(new Label
            {
                Text = "Enviado por: " + (string.IsNullOrWhiteSpace(notif.creado_por) ? "Formador" : notif.creado_por),
                ForeColor = Color.FromArgb(226, 232, 240),
                Font = new Font("Segoe UI", 8.2f),
                AutoSize = true,
                Location = new Point(16, 82)
            });

            var cuerpo = new TextBox
            {
                Multiline = true,
                ReadOnly = true,
                BorderStyle = BorderStyle.None,
                ScrollBars = ScrollBars.Vertical,
                BackColor = Color.White,
                ForeColor = Color.FromArgb(30, 41, 59),
                Font = new Font("Segoe UI", 9.8f),
                Location = new Point(18, 118),
                Size = new Size(368, 138),
                Text = string.IsNullOrWhiteSpace(notif.texto)
                    ? "Tienes un nuevo aviso publicado en Formacion Contigo."
                    : notif.texto.Replace("\n", Environment.NewLine)
            };

            var footer = new Panel { Dock = DockStyle.Bottom, Height = 76, BackColor = Color.FromArgb(248, 250, 252) };
            footer.Controls.Add(new Label
            {
                Text = "Esta ventana permanecera fija hasta que confirmes que la leiste.",
                ForeColor = Color.FromArgb(100, 116, 139),
                Font = new Font("Segoe UI", 8f),
                AutoSize = true,
                Location = new Point(18, 8)
            });

            btnConfirmar = new Button
            {
                Text = "Confirmar Leido",
                Location = new Point(18, 28),
                Size = new Size(368, 36),
                BackColor = colorPrincipal,
                ForeColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 10f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            btnConfirmar.FlatAppearance.BorderSize = 0;
            btnConfirmar.Click += (s, e) => Confirmar();
            footer.Controls.Add(btnConfirmar);

            Controls.Add(cuerpo);
            Controls.Add(header);
            Controls.Add(footer);

            FormClosing += (s, e) =>
            {
                if (!confirmado) e.Cancel = true;
            };

            Shown += (s, e) =>
            {
                try { SystemSounds.Asterisk.Play(); } catch { }
                Activate();
            };
        }

        private void Confirmar()
        {
            btnConfirmar.Enabled = false;
            btnConfirmar.Text = "Confirmando en servidor...";
            Application.DoEvents();

            string err;
            bool ok = ClienteHttpOnline.ConfirmarLectura(ConfigApp.ObtenerUrlServidor(), item.clave, sesion, out err);
            if (ok)
            {
                confirmado = true;
                Close();
            }
            else
            {
                btnConfirmar.Enabled = true;
                btnConfirmar.Text = "Reintentar Confirmar Leido";
            }
        }
    }

    public class ContextoAgenteBandeja : ApplicationContext
    {
        private readonly NotifyIcon iconoBandeja;
        private readonly System.Windows.Forms.Timer timerEscucha;
        private SesionUsuario sesionActual;
        private bool mostrandoAlerta = false;

        public ContextoAgenteBandeja(bool arranqueSilencioso)
        {
            ConfigApp.InstalarAutoarranqueYAccesoDirecto();
            sesionActual = ConfigApp.CargarSesion();

            var menu = new ContextMenuStrip();
            menu.Items.Add("Ver estado de conexion", null, (s, e) => MostrarEstado());
            menu.Items.Add("Cambiar cuenta / servidor", null, (s, e) => CambiarCuenta());
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("Salir (detener alertas)", null, (s, e) => SalirDefinitivo());

            iconoBandeja = new NotifyIcon
            {
                Icon = CrearIconoContigo(),
                Text = "Contigo Notificaciones PC (Activo)",
                ContextMenuStrip = menu,
                Visible = true
            };
            iconoBandeja.DoubleClick += (s, e) => MostrarEstado();

            if (sesionActual == null)
            {
                if (!PedirLogin())
                {
                    SalirDefinitivo();
                    return;
                }
            }
            else if (!arranqueSilencioso)
            {
                iconoBandeja.ShowBalloonTip(
                    3500,
                    "Contigo Notificaciones PC activo",
                    "Sesion activa: " + sesionActual.nombre_completo + ". Las alertas apareceran automaticamente.",
                    ToolTipIcon.Info);
            }

            timerEscucha = new System.Windows.Forms.Timer { Interval = 6000 };
            timerEscucha.Tick += (s, e) => ConsultarNuevasNotificaciones();
            timerEscucha.Start();

            ConsultarNuevasNotificaciones();
        }

        private bool PedirLogin()
        {
            using (var dlg = new VentanaLogin())
            {
                if (dlg.ShowDialog() == DialogResult.OK && dlg.SesionAutenticada != null)
                {
                    sesionActual = dlg.SesionAutenticada;
                    iconoBandeja.ShowBalloonTip(
                        4000,
                        "Notificaciones PC activadas",
                        "Conectado como " + sesionActual.nombre_completo + ". Aunque cierres todo, las alertas llegaran automaticamente.",
                        ToolTipIcon.Info);
                    return true;
                }
            }
            return false;
        }

        private void MostrarEstado()
        {
            string nombre = sesionActual != null ? sesionActual.nombre_completo : "Sin sesion";
            MessageBox.Show(
                "Sesion activa: " + nombre + "\nServidor: " + ConfigApp.ObtenerUrlServidor() +
                "\n\nLa aplicacion permanece activa en segundo plano junto al reloj de Windows para abrir automaticamente las notificaciones nuevas.",
                "Contigo Notificaciones PC",
                MessageBoxButtons.OK,
                MessageBoxIcon.Information);
        }

        private void CambiarCuenta()
        {
            ConfigApp.BorrarSesion();
            sesionActual = null;
            PedirLogin();
        }

        private void ConsultarNuevasNotificaciones()
        {
            if (mostrandoAlerta || sesionActual == null) return;
            mostrandoAlerta = true;
            try
            {
                var lista = ClienteHttpOnline.ObtenerPendientes(ConfigApp.ObtenerUrlServidor(), sesionActual);
                foreach (var notif in lista)
                {
                    if (string.IsNullOrWhiteSpace(notif.clave)) continue;
                    using (var popup = new VentanaNotificacionFija(notif, sesionActual))
                    {
                        popup.ShowDialog();
                    }
                }
            }
            finally
            {
                mostrandoAlerta = false;
            }
        }

        private void SalirDefinitivo()
        {
            try { if (timerEscucha != null) timerEscucha.Stop(); } catch { }
            try { iconoBandeja.Visible = false; iconoBandeja.Dispose(); } catch { }
            ExitThread();
        }

        private static Icon CrearIconoContigo()
        {
            using (var bmp = new Bitmap(32, 32))
            using (var g = Graphics.FromImage(bmp))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                using (var br = new SolidBrush(Color.FromArgb(40, 45, 140)))
                    g.FillEllipse(br, 1, 1, 30, 30);
                using (var brDot = new SolidBrush(Color.FromArgb(52, 211, 153)))
                    g.FillEllipse(brDot, 20, 4, 9, 9);
                using (var f = new Font("Segoe UI", 13f, FontStyle.Bold))
                using (var brTxt = new SolidBrush(Color.White))
                    g.DrawString("C", f, brTxt, 7, 5);
                return Icon.FromHandle(bmp.GetHicon());
            }
        }
    }

    static class Program
    {
        [STAThread]
        static void Main(string[] args)
        {
            bool creadoNuevo;
            using (var mutex = new Mutex(true, "Local\\ContigoNotificacionesPC_ExeV1", out creadoNuevo))
            {
                if (!creadoNuevo)
                {
                    MessageBox.Show(
                        "Contigo Notificaciones PC ya esta ejecutandose en segundo plano (revisa el icono azul 'C' junto al reloj de Windows).",
                        "Contigo Notificaciones PC",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Information);
                    return;
                }

                bool silencioso = Array.Exists(args, delegate(string a)
                {
                    return string.Equals(a, "--silencioso", StringComparison.OrdinalIgnoreCase);
                });
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new ContextoAgenteBandeja(silencioso));
            }
        }
    }
}
