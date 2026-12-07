// ==============================================================================
// MAPA DEL ARCHIVO: backend/app_pc_src/Program.cs
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Punto de entrada del ejecutable nativo `Contigo_Notificaciones_PC.exe`:
//   instancia única, inicio de sesión único y bucle silencioso en segundo plano
//   que consulta anuncios cada 4 segundos y abre `VentanaNotificacion`.
//
// ¿Con qué otros archivos se conecta?
//   - Usa: `./NucleoApi.cs`, `./VentanasAuxiliares.cs` y `./VentanaNotificacion.cs`.
// ==============================================================================

using System;
using System.Collections.Generic;
using System.Threading;
using System.Windows.Forms;

namespace ContigoNotificacionesPC
{
    internal static class Program
    {
        private static readonly List<Dictionary<string, object>> Cola = new List<Dictionary<string, object>>();
        private static VentanaNotificacion ventanaActiva;
        private static VentanaActualizacion ventanaUpdate;

        [STAThread]
        private static void Main()
        {
            bool creada;
            using (var mutex = new Mutex(true, "Local\\ContigoNotificacionesPC_Exe_v1", out creada))
            {
                if (!creada) return;
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                NucleoApi.Inicializar();

                if (NucleoApi.SesionUsuario == null)
                {
                    using (var login = new VentanaLogin())
                    {
                        login.ShowDialog();
                        if (!login.LoginExitoso) return;
                    }
                }

                var timer = new System.Windows.Forms.Timer { Interval = 4000 };
                timer.Tick += (s, e) => ConsultarPendientes();
                timer.Start();
                ConsultarPendientes();
                Application.Run(new ApplicationContext());
            }
        }

        /// <summary>Consulta al backend anuncios pendientes y compatibilidad de versión.</summary>
        private static void ConsultarPendientes()
        {
            if (NucleoApi.SesionUsuario == null || ventanaActiva != null) return;
            string uid = Uri.EscapeDataString(NucleoApi.LeerStr(NucleoApi.SesionUsuario, "id", ""));
            string ident = Uri.EscapeDataString(NucleoApi.LeerStr(NucleoApi.SesionUsuario, "identificador_acceso", ""));
            string err;
            var data = NucleoApi.PeticionJson(
                "GET",
                "/api/coordinador/notificaciones-pendientes?usuario_id=" + uid + "&identificador=" + ident + "&version_app=" + NucleoApi.VersionApp,
                null,
                out err);
            if (data == null) return;

            if (data.ContainsKey("compatibilidad") && data["compatibilidad"] is Dictionary<string, object>)
            {
                var comp = (Dictionary<string, object>)data["compatibilidad"];
                if (comp.ContainsKey("compatible") && Convert.ToBoolean(comp["compatible"]) == false)
                {
                    if (ventanaUpdate == null || ventanaUpdate.IsDisposed)
                    {
                        ventanaUpdate = new VentanaActualizacion(comp);
                        ventanaUpdate.Show();
                    }
                    return;
                }
            }

            if (data.ContainsKey("notificaciones") && data["notificaciones"] is object[])
            {
                Cola.Clear();
                foreach (var item in (object[])data["notificaciones"])
                {
                    if (item is Dictionary<string, object>) Cola.Add((Dictionary<string, object>)item);
                }
                MostrarSiguiente();
            }
        }

        /// <summary>Muestra la siguiente notificación pendiente siempre encima de todas las ventanas.</summary>
        private static void MostrarSiguiente()
        {
            if (ventanaActiva != null || Cola.Count == 0) return;
            var actual = Cola[0];
            ventanaActiva = new VentanaNotificacion(actual, Cola.Count, () =>
            {
                ventanaActiva = null;
                if (Cola.Count > 0) Cola.RemoveAt(0);
                MostrarSiguiente();
            });
            ventanaActiva.Show();
            ventanaActiva.TopMost = true;
            ventanaActiva.BringToFront();
        }
    }
}
