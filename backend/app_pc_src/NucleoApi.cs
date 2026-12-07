// ==============================================================================
// MAPA DEL ARCHIVO: backend/app_pc_src/NucleoApi.cs
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Núcleo de configuración local, autoinstalación en %LOCALAPPDATA%, registro
//   de inicio automático en Windows y cliente HTTP JSON (sin PowerShell ni HTA)
//   para el ejecutable nativo `Contigo_Notificaciones_PC.exe`.
//
// ¿Con qué otros archivos se conecta?
//   - Compilado junto con: `VentanasAuxiliares.cs` y `Program.cs`.
// ==============================================================================

using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Text;
using System.Web.Script.Serialization;
using Microsoft.Win32;

namespace ContigoNotificacionesPC
{
    public static class NucleoApi
    {
        public const string VersionApp = "1.0.0";
        public const string UrlDefecto = "http://192.168.220.77:8091";

        public static string AppDir;
        public static string SessionPath;
        public static string ServerPath;
        public static string ExeInstaladoPath;
        public static string ServerUrl = UrlDefecto;
        public static Dictionary<string, object> SesionUsuario;
        public static string TokenActual = "";

        private static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 8388608 };

        /// <summary>Inicializa carpeta local, copia el .exe, registra autoarranque y carga sesión.</summary>
        public static void Inicializar()
        {
            string baseDir = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            AppDir = Path.Combine(baseDir, "ContigoNotificaciones");
            if (!Directory.Exists(AppDir)) Directory.CreateDirectory(AppDir);

            SessionPath = Path.Combine(AppDir, "sesion.json");
            ServerPath = Path.Combine(AppDir, "servidor.txt");
            ExeInstaladoPath = Path.Combine(AppDir, "Contigo_Notificaciones_PC.exe");

            try
            {
                string actual = System.Reflection.Assembly.GetExecutingAssembly().Location;
                if (!string.Equals(actual, ExeInstaladoPath, StringComparison.OrdinalIgnoreCase))
                {
                    File.Copy(actual, ExeInstaladoPath, true);
                }
                using (RegistryKey key = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run", true))
                {
                    if (key != null) key.SetValue("ContigoNotificaciones", "\"" + ExeInstaladoPath + "\"");
                }
            }
            catch { }

            if (File.Exists(ServerPath))
            {
                try
                {
                    string srv = File.ReadAllText(ServerPath, Encoding.UTF8).Trim();
                    if (srv.StartsWith("http", StringComparison.OrdinalIgnoreCase)) ServerUrl = NormalizarUrl(srv);
                }
                catch { }
            }
            else
            {
                try { File.WriteAllText(ServerPath, ServerUrl, Encoding.UTF8); } catch { }
            }

            if (File.Exists(SessionPath))
            {
                try
                {
                    var obj = Json.DeserializeObject(File.ReadAllText(SessionPath, Encoding.UTF8)) as Dictionary<string, object>;
                    if (obj != null && obj.ContainsKey("usuario") && obj["usuario"] is Dictionary<string, object>)
                    {
                        SesionUsuario = (Dictionary<string, object>)obj["usuario"];
                        TokenActual = obj.ContainsKey("token") ? Convert.ToString(obj["token"]) : "";
                    }
                    else if (obj != null && obj.ContainsKey("id"))
                    {
                        SesionUsuario = obj;
                    }
                }
                catch { }
            }
        }

        /// <summary>Guarda usuario y token JWT en disco para futuras sesiones.</summary>
        public static void GuardarSesion(Dictionary<string, object> usuario, string token)
        {
            SesionUsuario = usuario;
            TokenActual = token ?? "";
            var payload = new Dictionary<string, object> { { "usuario", usuario }, { "token", TokenActual } };
            File.WriteAllText(SessionPath, Json.Serialize(payload), Encoding.UTF8);
        }

        /// <summary>Borra la sesión guardada para permitir cambiar de cuenta o servidor.</summary>
        public static void LimpiarSesion()
        {
            SesionUsuario = null;
            TokenActual = "";
            try { if (File.Exists(SessionPath)) File.Delete(SessionPath); } catch { }
        }

        /// <summary>Normaliza localhost a 127.0.0.1 para evitar bloqueos IPv6 en Windows 11.</summary>
        public static string NormalizarUrl(string url)
        {
            string u = (url ?? UrlDefecto).Trim().TrimEnd('/');
            if (u.StartsWith("http://localhost:", StringComparison.OrdinalIgnoreCase))
            {
                return "http://127.0.0.1:" + u.Substring("http://localhost:".Length);
            }
            return u;
        }

        /// <summary>Ejecuta una petición HTTP GET/POST JSON con timeout y cabeceras de versión.</summary>
        public static Dictionary<string, object> PeticionJson(string metodo, string ruta, object cuerpo, out string error)
        {
            error = "";
            try
            {
                string baseUrl = NormalizarUrl(ServerUrl);
                string sep = ruta.Contains("?") ? "&" : "?";
                string url = metodo == "GET" ? baseUrl + ruta + sep + "_t=" + DateTime.UtcNow.Ticks : baseUrl + ruta;
                var req = (HttpWebRequest)WebRequest.Create(url);
                req.Method = metodo;
                req.Timeout = 10000;
                req.Accept = "application/json";
                req.Headers["X-App-PC-Version"] = VersionApp;
                if (!string.IsNullOrEmpty(TokenActual)) req.Headers["Authorization"] = "Bearer " + TokenActual;

                if (metodo == "POST" && cuerpo != null)
                {
                    byte[] bytes = Encoding.UTF8.GetBytes(Json.Serialize(cuerpo));
                    req.ContentType = "application/json; charset=utf-8";
                    req.ContentLength = bytes.Length;
                    using (Stream s = req.GetRequestStream()) s.Write(bytes, 0, bytes.Length);
                }

                using (var resp = (HttpWebResponse)req.GetResponse())
                using (var sr = new StreamReader(resp.GetResponseStream(), Encoding.UTF8))
                {
                    return Json.DeserializeObject(sr.ReadToEnd()) as Dictionary<string, object>;
                }
            }
            catch (WebException wex)
            {
                try
                {
                    if (wex.Response != null)
                    {
                        using (var sr = new StreamReader(wex.Response.GetResponseStream(), Encoding.UTF8))
                        {
                            var errObj = Json.DeserializeObject(sr.ReadToEnd()) as Dictionary<string, object>;
                            if (errObj != null && errObj.ContainsKey("detail")) { error = Convert.ToString(errObj["detail"]); return null; }
                        }
                    }
                }
                catch { }
                error = "No se pudo conectar con " + ServerUrl;
                return null;
            }
            catch (Exception ex)
            {
                error = ex.Message;
                return null;
            }
        }

        public static string LeerStr(Dictionary<string, object> d, string clave, string defecto = "")
        {
            return (d != null && d.ContainsKey(clave) && d[clave] != null) ? Convert.ToString(d[clave]) : defecto;
        }
    }
}
